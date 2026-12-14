import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { importFingertipsIndicator } from "../api/ohid-ingest.js";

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

async function loadEnvironment() {
  const envPath = resolve(process.cwd(), ".env.local");
  let source;
  try {
    source = await readFile(envPath, "utf8");
  } catch {
    throw new Error("Cannot find .env.local. Run this script from the root of your ImpactQi project.");
  }
  const fileValues = parseEnvFile(source);
  for (const [key, value] of Object.entries(fileValues)) {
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

async function updateLease(supabase, mappingId) {
  const leaseExpiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const { error } = await supabase.from("ohid_import_mappings")
    .update({ lease_expires_at: leaseExpiresAt, updated_at: new Date().toISOString() })
    .eq("id", mappingId)
    .eq("status", "running");
  if (error) throw new Error("Could not renew mapping lease: " + error.message);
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

async function main() {
  const supabase = await loadEnvironment();
  const singleMappingTest = process.argv.includes("--once");
  console.log("Connected to Supabase. Existing health statistics will be retained.");
  if (singleMappingTest) {
    console.log("Single-mapping test mode: failed mappings will NOT be reset.");
  } else {
    console.log("Returning previously failed mappings to the pending queue...");
    const { data: resetRows, error: resetError } = await supabase.from("ohid_import_mappings")
      .update({
        status: "pending",
        lease_expires_at: null,
        last_error: null,
        updated_at: new Date().toISOString(),
      })
      .eq("status", "failed")
      .select("id");
    if (resetError) throw new Error("Could not queue failed mappings: " + resetError.message);
    console.log("Failed mappings queued:", resetRows?.length || 0);
  }

  let completedThisRun = 0;
  let failedThisRun = 0;

  while (true) {
    const { data: claimedRows, error: claimError } = await supabase.rpc("claim_next_ohid_mapping");
    if (claimError) throw new Error("Could not claim next mapping: " + claimError.message);
    const mapping = Array.isArray(claimedRows) ? claimedRows[0] : claimedRows;
    if (!mapping) break;

    const mappingId = mapping.mapping_id;
    const indicatorId = Number(mapping.indicator_id);
    const childAreaTypeId = Number(mapping.child_area_type_id);
    console.log("\nStarting indicator " + indicatorId + " / area type " + childAreaTypeId +
      " (attempt " + mapping.attempts + ")");

    let heartbeatError = null;
    await updateLease(supabase, mappingId);
    const heartbeat = setInterval(async () => {
      try {
        await updateLease(supabase, mappingId);
      } catch (error) {
        heartbeatError = error;
        console.error("LEASE RENEWAL ERROR:", error.message || error);
      }
    }, 2 * 60 * 1000);

    try {
      const result = await importFingertipsIndicator(
        indicatorId,
        childAreaTypeId,
        true,
        () => supabase
      );
      if (heartbeatError) throw heartbeatError;

      const { error: completeError } = await supabase.from("ohid_import_mappings").update({
        status: "completed",
        last_run_id: result.run_id || null,
        observation_count: Number(result.statistics_inserted) || 0,
        completed_at: new Date().toISOString(),
        lease_expires_at: null,
        last_error: null,
        updated_at: new Date().toISOString(),
      }).eq("id", mappingId);
      if (completeError) throw new Error("Imported data but could not mark mapping complete: " + completeError.message);

      completedThisRun += 1;
      console.log("COMPLETED:", indicatorId,
        "| observations upserted:", result.statistics_inserted,
        "| run:", result.run_id);
    } catch (error) {
      failedThisRun += 1;
      const message = String(error?.message || error).slice(0, 1000);
      const { error: markError } = await supabase.from("ohid_import_mappings").update({
        status: "failed",
        last_error: message,
        lease_expires_at: null,
        updated_at: new Date().toISOString(),
      }).eq("id", mappingId);
      console.error("FAILED:", indicatorId, "|", message);
      if (markError) {
        clearInterval(heartbeat);
        throw new Error("Import failed and queue status could not be updated: " + markError.message);
      }
    } finally {
      clearInterval(heartbeat);
    }

    const progress = await getProgress(supabase);
    console.log("QUEUE:", JSON.stringify(progress),
      "| completed this session:", completedThisRun,
      "| failed this session:", failedThisRun);
    if (singleMappingTest) break;
  }

  const finalProgress = await getProgress(supabase);
  console.log("\nIMPORT WORKER FINISHED");
  console.log(JSON.stringify({
    session_completed: completedThisRun,
    session_failed: failedThisRun,
    queue: finalProgress,
    existing_observations_deleted: 0,
  }, null, 2));
}

main().catch((error) => {
  console.error("\nWORKER STOPPED:", error.message || error);
  process.exitCode = 1;
});
