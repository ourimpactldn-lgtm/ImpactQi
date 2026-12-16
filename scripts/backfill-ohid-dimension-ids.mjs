import { createClient } from "@supabase/supabase-js";

const API = "https://fingertips.phe.org.uk/api/";
const PAGE_SIZE = 1000;
const UPDATE_BATCH_SIZE = 500;
const APPLY = process.argv.includes("--apply");

function normaliseLabel(value) {
  return String(value ?? "").normalize("NFKC").trim().replace(/\\s+/g, " ").toLocaleLowerCase("en");
}

function buildLookup(payload, dimension) {
  const rows = Array.isArray(payload) ? payload : Object.values(payload || {});
  const lookup = new Map();
  for (const row of rows) {
    const key = normaliseLabel(row?.Name);
    if (row?.Id === null || row?.Id === undefined || row?.Id === "") continue;
    const id = Number(row.Id);
    if (!key || !Number.isSafeInteger(id)) continue;
    if (lookup.has(key) && lookup.get(key) !== id) {
      throw new Error(`Official Fingertips ${dimension} lookup has conflicting IDs for "${row.Name}".`);
    }
    lookup.set(key, id);
  }
  return lookup;
}

async function getLookup(endpoint, dimension) {
  const response = await fetch(new URL(endpoint, API));
  if (!response.ok) {
    throw new Error(`Fingertips ${dimension} lookup failed with HTTP ${response.status}.`);
  }
  return buildLookup(await response.json(), dimension);
}

function addToGroup(groups, value, rowId) {
  if (!groups.has(value)) groups.set(value, []);
  groups.get(value).push(rowId);
}

async function updateGroupedDimension(client, column, groups) {
  let updated = 0;
  for (const [dimensionId, ids] of groups) {
    for (let offset = 0; offset < ids.length; offset += UPDATE_BATCH_SIZE) {
      const batch = ids.slice(offset, offset + UPDATE_BATCH_SIZE);
      const { data, error } = await client
        .from("health_statistics")
        .update({ [column]: dimensionId })
        .in("id", batch)
        .is(column, null)
        .select("id");
      if (error) throw new Error(`Updating ${column} failed: ${error.message}`);
      updated += data?.length || 0;
    }
  }
  return updated;
}

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("Missing SUPABASE_URL and/or SUPABASE_SERVICE_ROLE_KEY in the environment.");
}

const client = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

console.log("Retrieving official Fingertips sex and age lookup tables...");
const [sexLookup, ageLookup] = await Promise.all([
  getLookup("sexes", "sex"),
  getLookup("ages", "age"),
]);

console.log("Reading existing health_statistics rows with missing sex or age IDs...");
const rows = [];
for (let offset = 0; ; offset += PAGE_SIZE) {
  const { data, error } = await client
    .from("health_statistics")
    .select("id, sex, sex_id, age_group, age_id")
    .or("sex_id.is.null,age_id.is.null")
    .order("id", { ascending: true })
    .range(offset, offset + PAGE_SIZE - 1);
  if (error) throw new Error(`Reading health_statistics failed: ${error.message}`);
  rows.push(...(data || []));
  if (!data || data.length < PAGE_SIZE) break;
}

const sexGroups = new Map();
const ageGroups = new Map();
const unmatchedSex = new Map();
const unmatchedAge = new Map();
let sexCandidates = 0;
let ageCandidates = 0;

for (const row of rows) {
  if (row.sex_id === null && row.sex) {
    const key = normaliseLabel(row.sex);
    if (sexLookup.has(key)) {
      addToGroup(sexGroups, sexLookup.get(key), row.id);
      sexCandidates += 1;
    } else {
      unmatchedSex.set(row.sex, (unmatchedSex.get(row.sex) || 0) + 1);
    }
  } else if (row.sex_id === null) {
    unmatchedSex.set("(blank)", (unmatchedSex.get("(blank)") || 0) + 1);
  }

  if (row.age_id === null && row.age_group) {
    const key = normaliseLabel(row.age_group);
    if (ageLookup.has(key)) {
      addToGroup(ageGroups, ageLookup.get(key), row.id);
      ageCandidates += 1;
    } else {
      unmatchedAge.set(row.age_group, (unmatchedAge.get(row.age_group) || 0) + 1);
    }
  } else if (row.age_id === null) {
    unmatchedAge.set("(blank)", (unmatchedAge.get("(blank)") || 0) + 1);
  }
}

const report = {
  mode: APPLY ? "APPLY" : "DRY RUN",
  rows_scanned: rows.length,
  sex_rows_with_official_match: sexCandidates,
  age_rows_with_official_match: ageCandidates,
  sex_rows_unmatched: [...unmatchedSex.values()].reduce((sum, count) => sum + count, 0),
  age_rows_unmatched: [...unmatchedAge.values()].reduce((sum, count) => sum + count, 0),
  sex_unmatched_labels: [...unmatchedSex.entries()].sort((a, b) => b[1] - a[1]).map(([label, count]) => ({ label, count })),
  age_unmatched_labels: [...unmatchedAge.entries()].sort((a, b) => b[1] - a[1]).map(([label, count]) => ({ label, count })),
  category_type_ids_changed: 0,
  category_ids_changed: 0,
};

if (APPLY) {
  console.log("Applying only exact official sex/age label matches; category IDs are untouched.");
  report.sex_rows_updated = await updateGroupedDimension(client, "sex_id", sexGroups);
  report.age_rows_updated = await updateGroupedDimension(client, "age_id", ageGroups);
} else {
  report.database_changed = false;
  report.next_step = "Review this report. Re-run with --apply only after approving the exact-match counts.";
}

console.log(JSON.stringify(report, null, 2));
