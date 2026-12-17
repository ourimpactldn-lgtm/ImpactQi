import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { importFingertipsIndicator } from "../api/ohid-ingest.js";

// This restricted test is fixed to one previously tested mapping.
// Default mode is preview-only. Writing requires TWO explicit environment flags.
const INDICATOR_ID = 108;
const CHILD_AREA_TYPE_ID = 15; // England
const MAX_DATABASE_MB = 350;
const MAX_ATTEMPTS = 3;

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

async function loadEnvironmentValues() {
  const source = await readFile(resolve(process.cwd(), ".env.local"), "utf8");
  for (const [key, value] of Object.entries(parseEnvFile(source))) {
    if (!process.env[key]) process.env[key] = value;
  }
}

async function loadSupabase() {
  await loadEnvironmentValues();
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Missing Supabase URL or service-role key in .env.local.");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

async function checkStorage(supabase) {
  const { data, error } = await supabase.rpc("get_ohid_database_size_bytes");
  if (error) throw new Error("Storage safety check failed; no import was started. " + error.message);
  const bytes = Number(data);
  if (!Number.isFinite(bytes) || bytes <= 0) throw new Error("Storage safety check returned an invalid size.");
  const megabytes = bytes / (1024 * 1024);
  console.log("Database size:", megabytes.toFixed(2), "MB; stop limit:", MAX_DATABASE_MB, "MB");
  if (megabytes >= MAX_DATABASE_MB) {
    throw new Error("Database storage stop limit reached. No import was started.");
  }
  return megabytes;
}

async function main() {
  await loadEnvironmentValues();
  console.log("RESTRICTED TEST: indicator", INDICATOR_ID, "/ area type", CHILD_AREA_TYPE_ID);
  console.log("No other mapping can be selected by this script.");

  const writeEnabled = process.env.OHID_TEST_WRITE === "YES";
  const confirmation = process.env.OHID_TEST_CONFIRM === "IMPORT_108_15";

  if (!writeEnabled || !confirmation) {
    console.log("PREVIEW-ONLY MODE. No Supabase client is created and no database records are written.");
    const preview = await importFingertipsIndicator(
      INDICATOR_ID,
      CHILD_AREA_TYPE_ID,
      false,
      () => null
    );
    console.log(JSON.stringify(preview, null, 2));
    return;
  }

  const supabase = await loadSupabase();
  await checkStorage(supabase);

  const { data: mapping, error: lookupError } = await supabase
    .from("ohid_import_mappings")
    .select("id,status,attempts,lease_expires_at")
    .eq("indicator_id", INDICATOR_ID)
    .eq("child_area_type_id", CHILD_AREA_TYPE_ID)
    .maybeSingle();

  if (lookupError) throw new Error("Could not inspect the one permitted mapping: " + lookupError.message);
  if (!mapping) throw new Error("The permitted indicator 108 / England mapping does not exist.");
  if (mapping.status !== "pending") {
    throw new Error("The permitted mapping is not pending (current status: " + mapping.status + "). No automatic reset is allowed.");
  }
  if (Number(mapping.attempts) >= MAX_ATTEMPTS) {
    throw new Error("The permitted mapping has reached the retry limit. Manual review is required.");
  }

  const now = new Date().toISOString();
  const nextAttempt = Number(mapping.attempts || 0) + 1;
  const { data: claimed, error: claimError } = await supabase
    .from("ohid_import_mappings")
    .update({
      status: "running",
      attempts: nextAttempt,
      started_at: now,
      last_attempt_at: now,
      lease_expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      last_error: null,
      updated_at: now,
    })
    .eq("id", mapping.id)
    .eq("status", "pending")
    .eq("attempts", Number(mapping.attempts || 0))
    .select("id")
    .maybeSingle();

  if (claimError) throw new Error("Could not claim the restricted mapping: " + claimError.message);
  if (!claimed?.id) throw new Error("The mapping changed before it could be claimed. No import was started.");

  console.log("WRITE MODE CONFIRMED for indicator 108 / England only.");
  let heartbeatError = null;
  const heartbeat = setInterval(async () => {
    try {
      const { data, error } = await supabase.from("ohid_import_mappings")
        .update({ lease_expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(), updated_at: new Date().toISOString() })
        .eq("id", mapping.id)
        .eq("status", "running")
        .eq("attempts", nextAttempt)
        .select("id")
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data?.id) throw new Error("Restricted test mapping lease was lost.");
    } catch (error) {
      heartbeatError = error;
      console.error("LEASE RENEWAL ERROR:", error.message || error);
    }
  }, 2 * 60 * 1000);

  try {
    const result = await importFingertipsIndicator(
      INDICATOR_ID,
      CHILD_AREA_TYPE_ID,
      true,
      () => supabase
    );
    if (heartbeatError) throw heartbeatError;

    const observationCount =
      (Number(result.statistics_inserted) || 0) +
      (Number(result.statistics_updated) || 0) +
      (Number(result.statistics_skipped) || 0);

    const completedAt = new Date().toISOString();
    const { data: completed, error: completeError } = await supabase
      .from("ohid_import_mappings")
      .update({
        status: "completed",
        last_run_id: result.run_id || null,
        observation_count: observationCount,
        completed_at: completedAt,
        lease_expires_at: null,
        last_error: null,
        updated_at: completedAt,
      })
      .eq("id", mapping.id)
      .eq("status", "running")
      .eq("attempts", nextAttempt)
      .select("id")
      .maybeSingle();

    if (completeError) throw new Error("Data imported, but mapping completion failed: " + completeError.message);
    if (!completed?.id) throw new Error("Data imported, but the mapping status changed before completion was recorded.");

    await checkStorage(supabase).catch((storageError) => {
      console.error("POST-IMPORT STORAGE WARNING:", storageError.message);
    });
    console.log("RESTRICTED TEST IMPORT COMPLETED");
    console.log(JSON.stringify({
      indicator_id: INDICATOR_ID,
      child_area_type_id: CHILD_AREA_TYPE_ID,
      indicator_name: result.indicator_name,
      statistics_seen: result.statistics_seen,
      statistics_inserted: result.statistics_inserted,
      statistics_updated: result.statistics_updated,
      statistics_skipped: result.statistics_skipped,
      observation_count: observationCount,
      geographies_seen: result.geographies_seen,
      run_id: result.run_id,
    }, null, 2));
  } catch (error) {
    const message = String(error?.message || error).slice(0, 1000);
    await supabase.from("ohid_import_mappings")
      .update({
        status: "failed",
        last_error: message,
        lease_expires_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", mapping.id)
      .eq("status", "running")
      .eq("attempts", nextAttempt);
    throw error;
  } finally {
    clearInterval(heartbeat);
  }
}

main().catch((error) => {
  console.error("\nRESTRICTED TEST STOPPED:", error.message || error);
  process.exitCode = 1;
});
