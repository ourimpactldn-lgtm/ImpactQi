import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { importFingertipsIndicator } from "../api/ohid-ingest.js";

const DEFAULTS = {
  maxMappings: 2,
  maxRuntimeMinutes: 15,
  maxDatabaseMb: 350,
  maxAttempts: 3,
  heartbeatMinutes: 2,
};

let stopRequested = false;
let stopSignal = null;

function parseEnvFile(source) {
  const values = {};
  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, "").trim();
    }
    values[match[1]] = value;
  }
  return values;
}

function positiveInteger(value, fallback, name, maximum = Number.MAX_SAFE_INTEGER) {
  if (value === undefined || value === null || value === "") return fallback;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw new Error(name + " must be a whole number between 1 and " + maximum + ".");
  }
  return parsed;
}

async function loadEnvironment() {
  let source;
  try {
    source = await readFile(resolve(process.cwd(), ".env.local"), "utf8");
  } catch {
    throw new Error("Cannot find .env.local. Run this script from the root of your ImpactQi project.");
  }

  for (const [key, value] of Object.entries(parseEnvFile(source))) {
    if (!process.env[key]) process.env[key] = value;
  }

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("Missing SUPABASE_URL (or VITE_SUPABASE_URL) or SUPABASE_SERVICE_ROLE_KEY in .env.local.");
  }

  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function readConfig() {
  return {
    maxMappings: positiveInteger(process.env.OHID_MAX_MAPPINGS_PER_RUN, DEFAULTS.maxMappings, "OHID_MAX_MAPPINGS_PER_RUN", 20),
    maxRuntimeMinutes: positiveInteger(process.env.OHID_MAX_RUNTIME_MINUTES, DEFAULTS.maxRuntimeMinutes, "OHID_MAX_RUNTIME_MINUTES", 240),
    maxDatabaseMb: positiveInteger(process.env.OHID_MAX_DATABASE_MB, DEFAULTS.maxDatabaseMb, "OHID_MAX_DATABASE_MB", 450),
    maxAttempts: positiveInteger(process.env.OHID_MAX_ATTEMPTS, DEFAULTS.maxAttempts, "OHID_MAX_ATTEMPTS", 3),
  };
}

async function updateLease(supabase, mapping) {
  const leaseExpiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const { data, error } = await supabase.from("ohid_import_mappings")
    .update({ lease_expires_at: leaseExpiresAt, updated_at: new Date().toISOString() })
    .eq("id", mapping.mapping_id)
    .eq("status", "running")
    .eq("attempts", mapping.attempts)
    .select("id")
    .maybeSingle();

  if (error) throw new Error("Could not renew mapping lease: " + error.message);
  if (!data?.id) throw new Error("Mapping lease was lost; stopping this worker to prevent a competing import.");
}

async function getProgress(supabase) {
  const result = {};
  for (const status of ["pending", "running", "completed", "failed"]) {
    const { count, error } = await supabase.from("ohid_import_mappings")
      .select("id", { count: "exact", head: true })
      .eq("status", status);
    if (error) throw new Error("Could not read " + status + " mapping count: " + error.message);
    result[status] = count || 0;
  }
  result.total = result.pending + result.running + result.completed + result.failed;
  return result;
}

async function getDatabaseSizeBytes(supabase) {
  const { data, error } = await supabase.rpc("get_ohid_database_size_bytes");
  if (error) {
    throw new Error(
      "Database-size safety check is unavailable. No mapping has been claimed. Apply the updated supabase/ohid_resumable_import.sql first. " +
      error.message
    );
  }
  const bytes = Number(data);
  if (!Number.isFinite(bytes) || bytes <= 0) {
    throw new Error("Database-size safety check returned an invalid value. No mapping has been claimed.");
  }
  return bytes;
}

async function enforceStorageLimit(supabase, config, stage) {
  const bytes = await getDatabaseSizeBytes(supabase);
  const megabytes = bytes / (1024 * 1024);
  console.log("DATABASE STORAGE (" + stage + "): " + megabytes.toFixed(2) + " MB / " + config.maxDatabaseMb + " MB stop limit");
  if (megabytes >= config.maxDatabaseMb) {
    throw new Error(
      "Storage stop limit reached (" + megabytes.toFixed(2) + " MB >= " + config.maxDatabaseMb +
      " MB). No further mapping will be claimed."
    );
  }
  return { bytes, megabytes };
}

async function markExhaustedLeasesFailed(supabase, maxAttempts) {
  const now = new Date().toISOString();
  const { data, error } = await supabase.from("ohid_import_mappings")
    .update({
      status: "failed",
      lease_expires_at: null,
      last_error: "Automatic retry limit reached; review this mapping before manually requeuing it.",
      updated_at: now,
    })
    .eq("status", "running")
    .gte("attempts", maxAttempts)
    .or("lease_expires_at.is.null,lease_expires_at.lt." + now)
    .select("id");

  if (error) throw new Error("Could not close expired mappings at the retry limit: " + error.message);
  if (data?.length) console.log("Expired mappings moved to failed at retry limit:", data.length);
}

async function markMappingFailed(supabase, mapping, error) {
  const message = String(error?.message || error).slice(0, 1000);
  const { data, error: updateError } = await supabase.from("ohid_import_mappings").update({
    status: "failed",
    last_error: message,
    lease_expires_at: null,
    updated_at: new Date().toISOString(),
  })
    .eq("id", mapping.mapping_id)
    .eq("status", "running")
    .eq("attempts", mapping.attempts)
    .select("id")
    .maybeSingle();

  if (updateError) throw new Error("Import failed and mapping status could not be updated: " + updateError.message);
  if (!data?.id) throw new Error("Import failed, but its mapping lease had already changed. Check the mapping before retrying.");
  return message;
}

async function processMapping(supabase, mapping) {
  const indicatorId = Number(mapping.indicator_id);
  const childAreaTypeId = Number(mapping.child_area_type_id);
  console.log(
    "\nStarting indicator " + indicatorId + " / area type " + childAreaTypeId +
    " (attempt " + mapping.attempts + " of the configured maximum)"
  );

  let heartbeatError = null;
  await updateLease(supabase, mapping);
  const heartbeat = setInterval(async () => {
    try {
      await updateLease(supabase, mapping);
    } catch (error) {
      heartbeatError = error;
      console.error("LEASE RENEWAL ERROR:", error.message || error);
    }
  }, DEFAULTS.heartbeatMinutes * 60 * 1000);

  try {
    const result = await importFingertipsIndicator(
      indicatorId,
      childAreaTypeId,
      true,
      () => supabase
    );
    if (heartbeatError) throw heartbeatError;

    const observationCount =
      (Number(result.statistics_inserted) || 0) +
      (Number(result.statistics_updated) || 0) +
      (Number(result.statistics_skipped) || 0);

    const completedAt = new Date().toISOString();
    const { data, error } = await supabase.from("ohid_import_mappings").update({
      status: "completed",
      last_run_id: result.run_id || null,
      observation_count: observationCount,
      completed_at: completedAt,
      lease_expires_at: null,
      last_error: null,
      updated_at: completedAt,
    })
      .eq("id", mapping.mapping_id)
      .eq("status", "running")
      .eq("attempts", mapping.attempts)
      .select("id")
      .maybeSingle();

    if (error) throw new Error("Imported data but could not mark mapping complete: " + error.message);
    if (!data?.id) throw new Error("Data was imported, but the mapping lease changed before completion was recorded.");

    console.log("COMPLETED:", indicatorId,
      "| observations accounted for:", observationCount,
      "| inserted:", result.statistics_inserted,
      "| updated:", result.statistics_updated,
      "| skipped:", result.statistics_skipped,
      "| run:", result.run_id);
    return result;
  } catch (error) {
    const message = await markMappingFailed(supabase, mapping, error);
    console.error("FAILED:", indicatorId, "|", message);
    throw error;
  } finally {
    clearInterval(heartbeat);
  }
}

async function main() {
  const supabase = await loadEnvironment();
  const config = readConfig();
  const deadline = Date.now() + config.maxRuntimeMinutes * 60 * 1000;

  process.on("SIGINT", () => {
    stopRequested = true;
    stopSignal = "SIGINT";
    console.log("\nStop requested. The current mapping will finish before the worker exits.");
  });
  process.on("SIGTERM", () => {
    stopRequested = true;
    stopSignal = "SIGTERM";
    console.log("\nStop requested. The current mapping will finish before the worker exits.");
  });

  console.log("Connected to Supabase. Existing health statistics will be retained.");
  console.log("SAFE WORKER LIMITS:", JSON.stringify(config));
  console.log("Failed mappings will NOT be automatically reset or retried.");

  await enforceStorageLimit(supabase, config, "before starting");
  await markExhaustedLeasesFailed(supabase, config.maxAttempts);

  let completedThisRun = 0;
  let failedThisRun = 0;
  let stopReason = "queue_empty";

  while (completedThisRun + failedThisRun < config.maxMappings) {
    if (stopRequested) {
      stopReason = "signal_" + stopSignal;
      break;
    }
    if (Date.now() >= deadline) {
      stopReason = "runtime_limit";
      break;
    }

    await enforceStorageLimit(supabase, config, "before next mapping");

    const { data: claimedRows, error: claimError } = await supabase.rpc("claim_next_ohid_mapping");
    if (claimError) throw new Error("Could not claim next mapping: " + claimError.message);
    const mapping = Array.isArray(claimedRows) ? claimedRows[0] : claimedRows;
    if (!mapping) break;

    try {
      await processMapping(supabase, mapping);
      completedThisRun += 1;
    } catch (error) {
      failedThisRun += 1;
      console.error("Mapping failed; it has been left in failed status and will not be retried automatically.");
    }

    const progress = await getProgress(supabase);
    console.log("QUEUE:", JSON.stringify(progress),
      "| completed this session:", completedThisRun,
      "| failed this session:", failedThisRun);

    if (stopRequested) {
      stopReason = "signal_" + stopSignal;
      break;
    }
    if (Date.now() >= deadline) {
      stopReason = "runtime_limit";
      break;
    }
  }

  if (completedThisRun + failedThisRun >= config.maxMappings) stopReason = "mapping_limit";
  const finalProgress = await getProgress(supabase);
  const finalStorage = await enforceStorageLimit(supabase, config, "at end of run").catch((error) => ({
    warning: error.message,
  }));

  console.log("\nIMPORT WORKER STOPPED SAFELY");
  console.log(JSON.stringify({
    session_completed: completedThisRun,
    session_failed: failedThisRun,
    stop_reason: stopReason,
    limits: config,
    queue: finalProgress,
    database_storage: finalStorage,
    existing_observations_deleted: 0,
  }, null, 2));
}

main().catch((error) => {
  console.error("\nWORKER STOPPED:", error.message || error);
  process.exitCode = 1;
});
