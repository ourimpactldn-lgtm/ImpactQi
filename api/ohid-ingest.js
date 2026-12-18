/* global Buffer, process */
import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const MAX_ITEMS_PER_BATCH = 1000;

export class OhidValidationError extends Error {}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function optionalText(value, field, max = 2000) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new OhidValidationError(`${field} must be text.`);
  const result = value.trim();
  if (result.length > max) throw new OhidValidationError(`${field} exceeds ${max} characters.`);
  return result || null;
}

function optionalNumber(value, field) {
  if (value === undefined || value === null || value === "") return null;
  const result = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(result)) throw new OhidValidationError(`${field} must be a finite number.`);
  return result;
}

function optionalInteger(value, field) {
  const result = optionalNumber(value, field);
  if (result === null) return null;
  if (!Number.isSafeInteger(result)) throw new OhidValidationError(`${field} must be an integer.`);
  return result;
}

function jsonObject(value, field) {
  if (value === undefined || value === null) return {};
  if (!isObject(value)) throw new OhidValidationError(`${field} must be a JSON object.`);
  return value;
}

function requiredText(value, field, max = 2000) {
  const result = optionalText(value, field, max);
  if (!result) throw new OhidValidationError(`${field} is required.`);
  return result;
}

function validateArray(value, field) {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new OhidValidationError(`${field} must be an array.`);
  if (value.length > MAX_ITEMS_PER_BATCH) {
    throw new OhidValidationError(`${field} may contain at most ${MAX_ITEMS_PER_BATCH} records per request.`);
  }
  return value;
}

export function validateOhidPayload(body) {
  if (!isObject(body)) throw new OhidValidationError("Request body must be a JSON object.");

  const indicators = validateArray(body.indicators, "indicators").map((row, index) => {
    if (!isObject(row)) throw new OhidValidationError(`indicators[${index}] must be an object.`);
    return {
      ohid_indicator_id: optionalInteger(row.ohid_indicator_id ?? row.Id, "ohid_indicator_id"),
      indicator_name: requiredText(row.indicator_name ?? row.IndicatorName ?? row.Name, "indicator_name", 1000),
      indicator_definition: optionalText(row.indicator_definition ?? row.Definition, "indicator_definition", 10000),
      indicator_rationale: optionalText(row.indicator_rationale ?? row.Rationale, "indicator_rationale", 10000),
      profile_id: optionalInteger(row.profile_id ?? row.ProfileId, "profile_id"),
      profile_name: optionalText(row.profile_name ?? row.ProfileName, "profile_name", 1000),
      domain_id: optionalInteger(row.domain_id ?? row.DomainId, "domain_id"),
      domain_name: optionalText(row.domain_name ?? row.DomainName, "domain_name", 1000),
      indicator_polarity: optionalText(row.indicator_polarity ?? row.Polarity, "indicator_polarity", 100),
      unit_label: optionalText(row.unit_label ?? row.Unit, "unit_label", 255),
      numerator_definition: optionalText(row.numerator_definition ?? row.Numerator, "numerator_definition", 5000),
      denominator_definition: optionalText(row.denominator_definition ?? row.Denominator, "denominator_definition", 5000),
      source_name: "OHID Fingertips",
      source_url: optionalText(row.source_url, "source_url", 2048),
      source_updated_at: optionalText(row.source_updated_at, "source_updated_at", 64),
      metadata: jsonObject(row.metadata, "indicator metadata"),
    };
  });

  for (const row of indicators) {
    if (row.ohid_indicator_id === null) throw new OhidValidationError("Every indicator needs ohid_indicator_id.");
  }

  const geographies = validateArray(body.geographies, "geographies").map((row, index) => {
    if (!isObject(row)) throw new OhidValidationError(`geographies[${index}] must be an object.`);
    return {
      area_code: requiredText(row.area_code ?? row.AreaCode, "area_code", 100),
      area_name: requiredText(row.area_name ?? row.AreaName ?? row.Name, "area_name", 500),
      area_type_id: optionalInteger(row.area_type_id ?? row.AreaTypeId, "area_type_id"),
      area_type_name: optionalText(row.area_type_name ?? row.AreaType, "area_type_name", 255),
      parent_area_code: optionalText(row.parent_area_code ?? row.ParentAreaCode, "parent_area_code", 100),
      parent_area_name: optionalText(row.parent_area_name ?? row.ParentAreaName, "parent_area_name", 500),
      country: optionalText(row.country, "country", 100) || "England",
      geography_generation: optionalText(row.geography_generation, "geography_generation", 100),
      metadata: jsonObject(row.metadata, "geography metadata"),
    };
  });

  const statistics = validateArray(body.statistics, "statistics").map((row, index) => {
    if (!isObject(row)) throw new OhidValidationError(`statistics[${index}] must be an object.`);
    const indicatorId = optionalInteger(row.ohid_indicator_id ?? row.IndicatorId, "statistics.ohid_indicator_id");
    const areaCode = requiredText(row.area_code ?? row.AreaCode, "statistics.area_code", 100);
    if (indicatorId === null) throw new OhidValidationError("Every statistic needs ohid_indicator_id.");
    return {
      ohid_indicator_id: indicatorId,
      area_code: areaCode,
      period: optionalText(row.period ?? row.Timeperiod, "period", 100),
      period_sortable: optionalInteger(row.period_sortable ?? row.TimeperiodSortable, "period_sortable"),
      sex_id: optionalInteger(row.sex_id ?? row.SexId, "sex_id"),
      sex: optionalText(row.sex ?? row.Sex, "sex", 100),
      age_id: optionalInteger(row.age_id ?? row.AgeId, "age_id"),
      age_group: optionalText(row.age_group ?? row.Age, "age_group", 100),
      category_type_id: optionalInteger(row.category_type_id ?? row.CategoryTypeId, "category_type_id"),
      category_type: optionalText(row.category_type ?? row.CategoryType, "category_type", 255),
      category_id: optionalInteger(row.category_id ?? row.CategoryId, "category_id"),
      category: optionalText(row.category ?? row.Category, "category", 500),
      value: optionalNumber(row.value ?? row.Value, "value"),
      count: optionalNumber(row.count ?? row.Count, "count"),
      denominator: optionalNumber(row.denominator ?? row.Denominator, "denominator"),
      lower_ci_95: optionalNumber(row.lower_ci_95 ?? row.LowerCI95, "lower_ci_95"),
      upper_ci_95: optionalNumber(row.upper_ci_95 ?? row.UpperCI95, "upper_ci_95"),
      lower_ci_99: optionalNumber(row.lower_ci_99 ?? row.LowerCI99, "lower_ci_99"),
      upper_ci_99: optionalNumber(row.upper_ci_99 ?? row.UpperCI99, "upper_ci_99"),
      compared_to_england: optionalText(row.compared_to_england ?? row.ComparedToEngland, "compared_to_england", 100),
      benchmark_value: optionalNumber(row.benchmark_value ?? row.Benchmark, "benchmark_value"),
      value_note: optionalText(row.value_note ?? row.ValueNote, "value_note", 1000),
      is_suppressed: row.is_suppressed === true || row.IsSuppressed === true,
      source_updated_at: optionalText(row.source_updated_at, "source_updated_at", 64),
      raw_data: jsonObject(row.raw_data ?? row, "raw_data"),
    };
  });

  if (!indicators.length && !geographies.length && !statistics.length) {
    throw new OhidValidationError("Provide at least one indicator, geography or statistic.");
  }

  const scope = optionalText(body.scope, "scope", 100) || "england";
  if (scope !== "england") throw new OhidValidationError("This ingestion endpoint is restricted to England scope.");

  return {
    indicators,
    geographies,
    statistics,
    scope,
    importType: optionalText(body.import_type, "import_type", 100) || "statistics",
    requestParameters: jsonObject(body.request_parameters, "request_parameters"),
    metadata: jsonObject(body.metadata, "metadata"),
    dryRun: body.dry_run === true,
  };
}

function secretMatches(expected, provided) {
  if (typeof expected !== "string" || !expected || typeof provided !== "string") return false;
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

function getSecret(headers = {}) {
  const auth = headers.authorization || headers.Authorization || "";
  if (typeof auth === "string" && auth.startsWith("Bearer ")) return auth.slice(7).trim();
  return headers["x-ingest-secret"] || headers["x-ohid-ingest-secret"] || "";
}

function getSupabaseClient() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

function chunks(items, size = 500) {
  const result = [];
  for (let i = 0; i < items.length; i += size) result.push(items.slice(i, i + size));
  return result;
}

async function upsertChunks(client, table, rows, onConflict) {
  for (const batch of chunks(rows)) {
    const { error } = await client.from(table).upsert(batch, { onConflict, ignoreDuplicates: false });
    if (error) throw new Error(`${table}: ${error.message || "upsert failed"}`);
  }
}

export async function fetchFingertips(url, options = {}) {
  const {
    fetchImpl = fetch,
    maxAttempts = 4,
    timeoutMs = 120000,
    baseDelayMs = 750,
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  } = options;
  const retryableStatuses = new Set([408, 429, 500, 502, 503, 504]);
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    let response;
    try {
      response = await fetchImpl(url, {
        ...(options.requestInit || {}),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      lastError = error;
      if (attempt === maxAttempts) {
        throw new Error(
          `Fingertips request failed after ${attempt} attempts: ${String(error?.message || error).slice(0, 400)}`
        );
      }
      await sleep(baseDelayMs * (2 ** (attempt - 1)) + Math.floor(Math.random() * 250));
      continue;
    }

    if (response.ok || !retryableStatuses.has(response.status)) return response;
    const status = response.status;
    const retryAfter = response.headers?.get?.("retry-after");
    if (attempt === maxAttempts) {
      const responseBody = await response.text().catch(() => "");
      const contentType = response.headers?.get?.("content-type") || "unknown";
      const requestId = response.headers?.get?.("x-request-id") ||
        response.headers?.get?.("request-id") || "not supplied";
      throw new Error(
        `Fingertips request returned HTTP ${status} after ${attempt} attempts (content-type: ${contentType}; request-id: ${requestId}).` +
        (responseBody ? ` Response: ${responseBody.slice(0, 500)}` : "")
      );
    }
    await response.body?.cancel().catch(() => {});

    let delayMs = baseDelayMs * (2 ** (attempt - 1)) + Math.floor(Math.random() * 250);
    if (retryAfter) {
      const seconds = Number(retryAfter);
      const retryDate = Date.parse(retryAfter);
      if (Number.isFinite(seconds) && seconds >= 0) delayMs = Math.min(seconds * 1000, 15000);
      else if (Number.isFinite(retryDate)) delayMs = Math.min(Math.max(0, retryDate - Date.now()), 15000);
    }
    await sleep(delayMs);
  }

  throw new Error(`Fingertips request failed: ${String(lastError?.message || "unknown error")}`);
}

async function inspectFingertipsSource() {
  const api = "https://fingertips.phe.org.uk/api/";
  const [availabilityResponse, areaTypesResponse] = await Promise.all([
    fetchFingertips(new URL("available_data", api)),
    fetchFingertips(new URL("area_types", api)),
  ]);
  if (!availabilityResponse.ok || !areaTypesResponse.ok) {
    throw new Error(`Fingertips catalogue request failed (availability: ${availabilityResponse.status}, area types: ${areaTypesResponse.status}).`);
  }
  const availability = await availabilityResponse.json();
  const areaTypesRaw = await areaTypesResponse.json();
  const areaTypes = Array.isArray(areaTypesRaw) ? areaTypesRaw : Object.values(areaTypesRaw || {});
  if (!Array.isArray(availability) || !availability.length) throw new Error("Fingertips returned no available-data mappings.");

  const sample = availability.find((item) =>
    Number.isInteger(Number(item?.IndicatorId)) && Number.isInteger(Number(item?.AreaTypeId))
  );
  if (!sample) throw new Error("No usable indicator/geography pair was returned.");

  const indicatorId = Number(sample.IndicatorId);
  const childAreaTypeId = Number(sample.AreaTypeId);
  const dataUrl = new URL("all_data/csv/by_indicator_id", api);
  dataUrl.searchParams.set("indicator_ids", String(indicatorId));
  dataUrl.searchParams.set("child_area_type_id", String(childAreaTypeId));
  dataUrl.searchParams.set("parent_area_type_id", "15");
  dataUrl.searchParams.set("include_sortable_time_periods", "yes");

  const dataResponse = await fetchFingertips(dataUrl, { requestInit: { headers: { accept: "text/csv" } } });
  if (!dataResponse.ok) throw new Error(`Fingertips sample data request failed with HTTP ${dataResponse.status}.`);
  const csv = await dataResponse.text();

  function firstCsvRecord(source) {
    const fields = [];
    let field = "";
    let quoted = false;
    for (let i = 0; i < source.length; i += 1) {
      const ch = source[i];
      if (ch === '"') {
        if (quoted && source[i + 1] === '"') { field += '"'; i += 1; }
        else quoted = !quoted;
      } else if (ch === "," && !quoted) {
        fields.push(field); field = "";
      } else if ((ch === "\n" || ch === "\r") && !quoted) {
        if (ch === "\r" && source[i + 1] === "\n") i += 1;
        fields.push(field);
        return fields;
      } else field += ch;
    }
    fields.push(field);
    return fields;
  }

  const newline = csv.indexOf("\n");
  const header = firstCsvRecord(csv);
  const firstRow = newline >= 0 ? firstCsvRecord(csv.slice(newline + 1)) : [];
  const mapping = availability.filter((item) => Number(item.IndicatorId) === indicatorId);
  const areaType = areaTypes.find((item) => Number(item.Id) === childAreaTypeId);
  return {
    ok: true,
    diagnostic_only: true,
    database_changed: false,
    catalogue: {
      available_data_mappings: availability.length,
      unique_indicators_with_data: new Set(availability.map((item) => item.IndicatorId)).size,
      area_types_returned: areaTypes.length,
    },
    sample: {
      indicator_id: indicatorId,
      available_area_type_ids: [...new Set(mapping.map((item) => Number(item.AreaTypeId)))],
      selected_area_type_id: childAreaTypeId,
      selected_area_type_name: areaType?.Name || null,
      csv_columns: header,
      first_data_row: firstRow.length ? firstRow : null,
      csv_characters: csv.length,
      csv_preview: csv.slice(0, 1500),
    },
    message: "Source connection verified. No Supabase records were written.",
  };
}


export function parseFingertipsCsv(source) {
  if (typeof source !== "string") throw new TypeError("CSV source must be text.");
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < source.length; i += 1) {
    const character = source[i];

    if (character === '"') {
      if (quoted && source[i + 1] === '"') {
        field += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && source[i + 1] === "\n") i += 1;
      row.push(field);
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }

  if (field !== "" || row.length) {
    row.push(field);
    if (row.some((value) => value !== "")) rows.push(row);
  }

  if (rows.length) rows[0][0] = rows[0][0].replace(/^\uFEFF/, "");
  return rows;
}



export async function* parseFingertipsCsvStream(stream) {
  const decoder = new TextDecoder();
  let field = "";
  let row = [];
  let quoted = false;
  let quotePending = false;
  let skipLineFeed = false;
  let firstRecord = true;

  function* consume(text) {
    for (const character of text) {
      if (skipLineFeed) {
        skipLineFeed = false;
        if (character === "\n") continue;
      }
      if (quotePending) {
        if (character === '"') {
          field += '"';
          quotePending = false;
          continue;
        }
        quoted = false;
        quotePending = false;
      }
      if (quoted) {
        if (character === '"') quotePending = true;
        else field += character;
        continue;
      }
      if (character === '"') {
        quoted = true;
        continue;
      }
      if (character === ",") {
        row.push(field);
        field = "";
        continue;
      }
      if (character === "\r" || character === "\n") {
        row.push(field);
        field = "";
        if (row.some((value) => value !== "")) {
          if (firstRecord) {
            row[0] = row[0].replace(/^\uFEFF/, "");
            firstRecord = false;
          }
          yield row;
        }
        row = [];
        if (character === "\r") skipLineFeed = true;
        continue;
      }
      field += character;
    }
  }

  for await (const chunk of stream) {
    const text = typeof chunk === "string"
      ? chunk
      : decoder.decode(chunk, { stream: true });
    yield* consume(text);
  }
  yield* consume(decoder.decode());
  if (quotePending) {
    quotePending = false;
    quoted = false;
  }
  if (quoted) throw new Error("Fingertips CSV ended inside a quoted field.");
  if (field !== "" || row.length) {
    row.push(field);
    if (row.some((value) => value !== "")) {
      if (firstRecord) row[0] = row[0].replace(/^\uFEFF/, "");
      yield row;
    }
  }
}

function csvNumber(value) {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  const parsed = Number(String(value).replace(/,/g, "").trim());
  return Number.isFinite(parsed) ? parsed : null;
}

function normaliseFingertipsLabel(value) {
  return String(value ?? "").normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("en");
}

export function buildFingertipsDimensionMap(payload, dimensionName) {
  const rows = Array.isArray(payload) ? payload : Object.values(payload || {});
  const result = new Map();
  for (const row of rows) {
    const label = String(row?.Name ?? "").trim();
    if (row?.Id === null || row?.Id === undefined || row?.Id === "") continue;
    const id = Number(row.Id);
    const key = normaliseFingertipsLabel(label);
    if (!key || !Number.isSafeInteger(id)) continue;
    if (result.has(key)) {
      const existingId = result.get(key);
      if (existingId === null) continue;
      if (existingId !== id) {
        // Fingertips can reuse a label for different dimension IDs.
        // Preserve the ambiguity as null; never choose an ID by ordering.
        result.set(key, null);
        continue;
      }
    } else {
      result.set(key, id);
    }
  }
  return result;
}

async function fetchFingertipsDimensionLookups(api) {
  const [sexResponse, ageResponse] = await Promise.all([
    fetchFingertips(new URL("sexes", api)),
    fetchFingertips(new URL("ages", api)),
  ]);
  if (!sexResponse.ok || !ageResponse.ok) {
    throw new Error("Could not retrieve official Fingertips sex and age lookups.");
  }
  const [sexPayload, agePayload] = await Promise.all([
    sexResponse.json(),
    ageResponse.json(),
  ]);
  return {
    sexByName: buildFingertipsDimensionMap(sexPayload, "sex"),
    ageByName: buildFingertipsDimensionMap(agePayload, "age"),
  };
}

function resolveFingertipsDimensionId(lookup, label) {
  const key = normaliseFingertipsLabel(label);
  return key && lookup.has(key) ? lookup.get(key) : null;
}

function optionalCsvInteger(row, columns, names, get) {
  for (const name of names) {
    if (columns[name] === undefined) continue;
    const raw = get(row, name);
    if (!raw) continue;
    const parsed = Number(raw);
    if (!Number.isSafeInteger(parsed)) {
      throw new Error(`Fingertips CSV ${name} must contain an integer ID.`);
    }
    return parsed;
  }
  return null;
}

async function assertDimensionBackfillComplete(client, indicatorIds, lookups) {
  const ids = [...new Set(Array.isArray(indicatorIds) ? indicatorIds : [indicatorIds])];
  let mappableMissing = 0;
  const examples = [];
  const pageSize = 1000;

  for (const indicatorId of ids) {
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await client
        .from("health_statistics")
        .select("id,sex,sex_id,age_group,age_id")
        .eq("indicator_id", indicatorId)
        .or("sex_id.is.null,age_id.is.null")
        .order("id", { ascending: true })
        .range(offset, offset + pageSize - 1);
      if (error) throw new Error("Could not verify existing dimension IDs before import: " + error.message);

      for (const row of data || []) {
        const missingSex = row.sex_id == null &&
          resolveFingertipsDimensionId(lookups.sexByName, row.sex) !== null;
        const missingAge = row.age_id == null &&
          resolveFingertipsDimensionId(lookups.ageByName, row.age_group) !== null;
        if (missingSex || missingAge) {
          mappableMissing += 1;
          if (examples.length < 5) {
            examples.push({
              observation_id: row.id,
              sex: row.sex,
              age_group: row.age_group,
              missing_sex_id: missingSex,
              missing_age_id: missingAge,
            });
          }
        }
      }

      if (!data || data.length < pageSize) break;
    }
  }

  if (mappableMissing) {
    throw new Error(
      `Safe import blocked: ${mappableMissing} existing observations still have missing sex/age IDs that official Fingertips lookups can resolve. Run scripts/backfill-ohid-dimension-ids.mjs in dry-run mode, review the report, then run it with --apply before importing. Examples: ${JSON.stringify(examples)}`
    );
  }
}

async function previewFingertipsIndicator(indicatorId, childAreaTypeId) {
  if (!Number.isSafeInteger(indicatorId) || indicatorId <= 0) {
    throw new OhidValidationError("indicator_id must be a positive integer.");
  }
  if (!Number.isSafeInteger(childAreaTypeId) || childAreaTypeId <= 0) {
    throw new OhidValidationError("child_area_type_id must be a positive integer.");
  }

  const api = "https://fingertips.phe.org.uk/api/";
  const [availabilityResponse, areaTypesResponse] = await Promise.all([
    fetchFingertips(new URL("available_data", api)),
    fetchFingertips(new URL("area_types", api)),
  ]);
  if (!availabilityResponse.ok || !areaTypesResponse.ok) {
    throw new Error("Could not retrieve the Fingertips indicator/geography catalogue.");
  }
  const availability = await availabilityResponse.json();
  const areaTypesRaw = await areaTypesResponse.json();
  const areaTypes = Array.isArray(areaTypesRaw) ? areaTypesRaw : Object.values(areaTypesRaw || {});
  const validMapping = availability.find((item) =>
    Number(item?.IndicatorId) === indicatorId && Number(item?.AreaTypeId) === childAreaTypeId
  );
  if (!validMapping) {
    throw new OhidValidationError("Indicator " + indicatorId + " does not have data for area type " + childAreaTypeId + ".");
  }

  const dataUrl = new URL("all_data/csv/by_indicator_id", api);
  dataUrl.searchParams.set("indicator_ids", String(indicatorId));
  dataUrl.searchParams.set("child_area_type_id", String(childAreaTypeId));
  dataUrl.searchParams.set("parent_area_type_id", "15");
  dataUrl.searchParams.set("include_sortable_time_periods", "yes");
  const dataResponse = await fetchFingertips(dataUrl, { requestInit: { headers: { accept: "text/csv" } } });
  if (!dataResponse.ok) throw new Error("Fingertips data request failed with HTTP " + dataResponse.status + ".");

  const rows = dataResponse.body && dataResponse.body[Symbol.asyncIterator]
    ? parseFingertipsCsvStream(dataResponse.body)
    : (async function* () { yield* parseFingertipsCsv(await dataResponse.text()); })();
  const iterator = rows[Symbol.asyncIterator]();
  const headerResult = await iterator.next();
  if (headerResult.done) throw new Error("Fingertips returned an empty CSV response.");
  const headers = headerResult.value.map((value) => value.trim());
  const column = Object.fromEntries(headers.map((name, index) => [name, index]));
  const requiredColumns = ["Indicator ID", "Indicator Name", "Area Code", "Area Name", "Area Type", "Time period", "Value"];
  const missing = requiredColumns.filter((name) => column[name] === undefined);
  if (missing.length) throw new Error("Fingertips CSV is missing required columns: " + missing.join(", ") + ".");

  const get = (values, name) => column[name] === undefined ? "" : (values[column[name]] || "").trim();
  const dimensionLookups = await fetchFingertipsDimensionLookups(api);
  const areaCodes = new Set();
  const periods = new Set();
  const naturalKeys = new Set();
  const dimensionLabels = { sex: new Set(), age: new Set(), category_type: new Set(), category: new Set() };
  const sample = [];
  let observationRows = 0;
  let rowsWithAreaCode = 0;
  let duplicateNaturalKeyRows = 0;
  let nullValueRows = 0;
  let suppressedRows = 0;

  for (;;) {
    const next = await iterator.next();
    if (next.done) break;
    const values = next.value;
    if (!values.some((value) => value !== "")) continue;
    observationRows += 1;
    const areaCode = get(values, "Area Code");
    if (areaCode) {
      rowsWithAreaCode += 1;
      areaCodes.add(areaCode);
    }
    const period = get(values, "Time period");
    const sortable = csvNumber(get(values, "Time period Sortable"));
    const periodSortable = Number.isSafeInteger(sortable) ? sortable : null;
    const sex = get(values, "Sex");
    const age = get(values, "Age");
    const categoryType = get(values, "Category Type");
    const category = get(values, "Category");
    if (sex) dimensionLabels.sex.add(sex);
    if (age) dimensionLabels.age.add(age);
    if (categoryType) dimensionLabels.category_type.add(categoryType);
    if (category) dimensionLabels.category.add(category);
    if (period) periods.add(period);
    const value = csvNumber(get(values, "Value"));
    const valueNote = get(values, "Value note");
    if (value === null) nullValueRows += 1;
    if (value === null && /suppress/i.test(valueNote)) suppressedRows += 1;
    if (areaCode) {
      const key = JSON.stringify([areaCode, period || null, periodSortable, sex || null, age || null, categoryType || null, category || null]);
      if (naturalKeys.has(key)) duplicateNaturalKeyRows += 1;
      else naturalKeys.add(key);
    }
    if (sample.length < 5) {
      sample.push({
        indicator_id: csvNumber(get(values, "Indicator ID")),
        indicator_name: get(values, "Indicator Name") || null,
        area_code: areaCode || null,
        area_name: get(values, "Area Name") || null,
        area_type: get(values, "Area Type") || null,
        sex: sex || null,
        age: age || null,
        category_type: categoryType || null,
        category: category || null,
        period: period || null,
        value,
        count: csvNumber(get(values, "Count")),
        denominator: csvNumber(get(values, "Denominator")),
      });
    }
  }

  const dimensionSummary = (lookup, labels) => [...labels].sort().map((label) => {
    const key = normaliseFingertipsLabel(label);
    const exists = lookup.has(key);
    const id = exists ? lookup.get(key) : null;
    return { label, status: !exists ? "unmapped" : id === null ? "ambiguous" : "mapped", id };
  });
  const areaType = areaTypes.find((item) => Number(item.Id) === childAreaTypeId);
  return {
    ok: true,
    diagnostic_only: true,
    dry_run: true,
    database_changed: false,
    indicator_id: indicatorId,
    child_area_type_id: childAreaTypeId,
    child_area_type_name: areaType?.Name || null,
    parent_area_type_id: 15,
    streaming: true,
    observation_rows: observationRows,
    statistics_seen: observationRows,
    statistics_inserted: naturalKeys.size,
    statistics_skipped: observationRows - naturalKeys.size,
    duplicate_natural_key_rows: duplicateNaturalKeyRows,
    null_value_rows: nullValueRows,
    suppressed_rows: suppressedRows,
    geographies_seen: areaCodes.size,
    rows_with_area_code: rowsWithAreaCode,
    unique_geographies: areaCodes.size,
    unique_periods: periods.size,
    dimension_labels: {
      sex: dimensionSummary(dimensionLookups.sexByName, dimensionLabels.sex),
      age: dimensionSummary(dimensionLookups.ageByName, dimensionLabels.age),
      category_type: [...dimensionLabels.category_type].sort(),
      category: [...dimensionLabels.category].sort(),
    },
    csv_columns: headers,
    sample,
    message: "Indicator-specific streaming preview complete. No Supabase records were written.",
  };
}


export async function importFingertipsIndicator(indicatorId, childAreaTypeId, confirmImport, getClient) {
  if (!Number.isSafeInteger(indicatorId) || indicatorId <= 0) {
    throw new OhidValidationError("indicator_id must be a positive integer.");
  }
  if (!Number.isSafeInteger(childAreaTypeId) || childAreaTypeId <= 0) {
    throw new OhidValidationError("child_area_type_id must be a positive integer.");
  }
  if (!confirmImport) return previewFingertipsIndicator(indicatorId, childAreaTypeId);

  const api = "https://fingertips.phe.org.uk/api/";
  const [availabilityResponse, areaTypesResponse, dimensionLookups] = await Promise.all([
    fetchFingertips(new URL("available_data", api)),
    fetchFingertips(new URL("area_types", api)),
    fetchFingertipsDimensionLookups(api),
  ]);
  if (!availabilityResponse.ok || !areaTypesResponse.ok) {
    throw new Error("Could not retrieve the Fingertips indicator/geography catalogue.");
  }
  const availability = await availabilityResponse.json();
  const areaTypesRaw = await areaTypesResponse.json();
  const areaTypes = Array.isArray(areaTypesRaw) ? areaTypesRaw : Object.values(areaTypesRaw || {});
  const validMapping = availability.find((item) =>
    Number(item?.IndicatorId) === indicatorId && Number(item?.AreaTypeId) === childAreaTypeId
  );
  if (!validMapping) {
    throw new OhidValidationError("Indicator " + indicatorId + " does not have data for area type " + childAreaTypeId + ".");
  }

  const dataUrl = new URL("all_data/csv/by_indicator_id", api);
  dataUrl.searchParams.set("indicator_ids", String(indicatorId));
  dataUrl.searchParams.set("child_area_type_id", String(childAreaTypeId));
  dataUrl.searchParams.set("parent_area_type_id", "15");
  dataUrl.searchParams.set("include_sortable_time_periods", "yes");
  const dataResponse = await fetchFingertips(dataUrl, { requestInit: { headers: { accept: "text/csv" } } });
  if (!dataResponse.ok) {
    const responseBody = await dataResponse.text().catch(() => "");
    throw new Error("Fingertips data request failed with HTTP " + dataResponse.status +
      (responseBody ? ". Response: " + responseBody.slice(0, 500) : "."));
  }

  const rows = dataResponse.body && dataResponse.body[Symbol.asyncIterator]
    ? parseFingertipsCsvStream(dataResponse.body)
    : (async function* () { yield* parseFingertipsCsv(await dataResponse.text()); })();
  const iterator = rows[Symbol.asyncIterator]();
  const headerResult = await iterator.next();
  if (headerResult.done) throw new Error("Fingertips returned an empty CSV response.");
  const headers = headerResult.value.map((value) => value.trim());
  const col = Object.fromEntries(headers.map((name, index) => [name, index]));
  const required = ["Indicator ID", "Indicator Name", "Area Code", "Area Name", "Area Type", "Time period", "Value"];
  const missing = required.filter((name) => col[name] === undefined);
  if (missing.length) throw new Error("Fingertips CSV is missing columns: " + missing.join(", ") + ".");

  const firstData = await iterator.next();
  if (firstData.done) throw new Error("Fingertips returned no statistical observations for this mapping.");
  const get = (row, name) => col[name] === undefined ? "" : (row[col[name]] ?? "").trim();
  const indicatorName = get(firstData.value, "Indicator Name") || ("OHID indicator " + indicatorId);
  const supabase = getClient();
  if (!supabase) throw new Error("Server database configuration is incomplete.");

  const counts = {
    indicators_seen: 1,
    indicators_inserted: 1,
    geographies_seen: 0,
    geographies_inserted: 0,
    statistics_seen: 0,
    statistics_inserted: 0,
    statistics_updated: 0,
    statistics_skipped: 0,
    error_count: 0,
  };
  let runId = null;
  let nullValueRows = 0;
  let suppressedRows = 0;
  const allAreaCodes = new Set();
  const indicators = [{
    ohid_indicator_id: indicatorId,
    indicator_name: indicatorName,
    source_name: "OHID Fingertips",
    source_url: "https://fingertips.phe.org.uk/",
    metadata: {
      source: "OHID Fingertips",
      selected_child_area_type_id: childAreaTypeId,
      selected_child_area_type_name: areaTypes.find((item) => Number(item.Id) === childAreaTypeId)?.Name || null,
    },
  }];

  const runInsert = await supabase.from("data_import_runs").insert({
    source_name: "OHID Fingertips",
    source_system: "ohid_fingertips",
    import_type: "indicator_statistics",
    scope: "england",
    status: "running",
    indicators_seen: 1,
    geographies_seen: 0,
    statistics_seen: 0,
    request_parameters: { indicator_id: indicatorId, child_area_type_id: childAreaTypeId, parent_area_type_id: 15 },
    metadata: { streaming: true, natural_key_upsert: true },
  }).select("id").single();
  if (runInsert.error || !runInsert.data?.id) {
    throw new Error(runInsert.error?.message || "Could not create import audit record.");
  }
  runId = runInsert.data.id;

  let indicatorUuid = null;
  const pendingRows = [];
  const flush = async () => {
    if (!pendingRows.length) return;
    const geographyMap = new Map();
    const statisticMap = new Map();

    for (const item of pendingRows) {
      geographyMap.set(item.geography.area_code, item.geography);
      const statistic = item.statistic;
      const naturalKey = JSON.stringify([
        item.geography.area_code, statistic.period, statistic.period_sortable, statistic.sex,
        statistic.age_group, statistic.category_type, statistic.category,
      ]);
      statisticMap.set(naturalKey, { ...statistic, area_code: item.geography.area_code });
    }

    const geographies = [...geographyMap.values()];
    await upsertChunks(supabase, "health_geographies", geographies, "area_code");
    const geographyIds = new Map();
    for (const batch of chunks(geographies.map((item) => item.area_code), 500)) {
      const { data, error } = await supabase.from("health_geographies")
        .select("id,area_code").in("area_code", batch);
      if (error) throw new Error("Could not resolve geographies: " + error.message);
      for (const item of data || []) geographyIds.set(item.area_code, item.id);
    }

    const statisticRows = [...statisticMap.values()].map(({ area_code, ...statistic }) => {
      const geography_id = geographyIds.get(area_code);
      if (!geography_id) throw new Error("Could not resolve geography " + area_code + ".");
      return {
        ...statistic,
        indicator_id: indicatorUuid,
        geography_id,
        import_run_id: runId,
      };
    });
    const conflict = "indicator_id,geography_id,period,period_sortable,sex_id,age_id,category_type_id,category_type,category_id,category";
    await upsertChunks(supabase, "health_statistics", statisticRows, conflict);
    counts.geographies_seen += geographies.length;
    counts.geographies_inserted += geographies.length;
    counts.statistics_inserted += statisticRows.length;
    counts.statistics_skipped += pendingRows.length - statisticRows.length;
    pendingRows.length = 0;
  };

  const processRow = async (row) => {
    counts.statistics_seen += 1;
    const areaCode = get(row, "Area Code");
    const areaName = get(row, "Area Name");
    if (!areaCode || !areaName) return;

    allAreaCodes.add(areaCode);
    const areaTypeName = get(row, "Area Type") || null;
    const matchedAreaType = areaTypes.find((item) =>
      String(item?.Name || "").trim().toLowerCase() === String(areaTypeName || "").trim().toLowerCase()
    );
    const geography = {
      area_code: areaCode,
      area_name: areaName,
      area_type_id: matchedAreaType ? Number(matchedAreaType.Id) : (areaTypeName === "England" ? 15 : childAreaTypeId),
      area_type_name: areaTypeName,
      parent_area_code: get(row, "Parent Code") || null,
      parent_area_name: get(row, "Parent Name") || null,
      country: "England",
      geography_generation: areaTypeName,
      metadata: { source: "OHID Fingertips", source_area_type: areaTypeName },
    };

    const value = csvNumber(get(row, "Value"));
    const valueNote = get(row, "Value note") || null;
    const suppressed = value === null && /suppress/i.test(valueNote || "");
    if (value === null) nullValueRows += 1;
    if (suppressed) suppressedRows += 1;
    const sortableNumber = csvNumber(get(row, "Time period Sortable"));
    const statistic = {
      period: get(row, "Time period") || null,
      period_sortable: Number.isSafeInteger(sortableNumber) ? sortableNumber : null,
      sex_id: optionalCsvInteger(row, col, ["Sex ID", "SexId"], get) ??
        resolveFingertipsDimensionId(dimensionLookups.sexByName, get(row, "Sex")),
      sex: get(row, "Sex") || null,
      age_id: optionalCsvInteger(row, col, ["Age ID", "AgeId"], get) ??
        resolveFingertipsDimensionId(dimensionLookups.ageByName, get(row, "Age")),
      age_group: get(row, "Age") || null,
      category_type_id: optionalCsvInteger(row, col, ["Category Type ID", "CategoryTypeId"], get),
      category_type: get(row, "Category Type") || null,
      category_id: optionalCsvInteger(row, col, ["Category ID", "CategoryId"], get),
      category: get(row, "Category") || null,
      value,
      count: csvNumber(get(row, "Count")),
      denominator: csvNumber(get(row, "Denominator")),
      lower_ci_95: csvNumber(get(row, "Lower CI 95.0 limit")),
      upper_ci_95: csvNumber(get(row, "Upper CI 95.0 limit")),
      lower_ci_99: csvNumber(get(row, "Lower CI 99.8 limit")),
      upper_ci_99: csvNumber(get(row, "Upper CI 99.8 limit")),
      compared_to_england: get(row, "Compared to England value or percentiles") || null,
      benchmark_value: null,
      value_note: valueNote,
      is_suppressed: suppressed,
      source_updated_at: null,
      raw_data: Object.fromEntries(headers.map((name, index) => [name, row[index] ?? ""])),
    };
    pendingRows.push({ geography, statistic });
    if (pendingRows.length >= 500) await flush();
  };

  try {
    await upsertChunks(supabase, "health_indicators", indicators, "ohid_indicator_id");
    const { data: indicatorRecord, error: indicatorLookupError } = await supabase
      .from("health_indicators")
      .select("id")
      .eq("ohid_indicator_id", indicatorId)
      .single();
    if (indicatorLookupError || !indicatorRecord?.id) {
      throw new Error("Could not resolve internal UUID for OHID indicator " + indicatorId + ": " + (indicatorLookupError?.message || "indicator not found"));
    }
    indicatorUuid = indicatorRecord.id;
    await assertDimensionBackfillComplete(supabase, indicatorUuid, dimensionLookups);
    await processRow(firstData.value);
    for (;;) {
      const next = await iterator.next();
      if (next.done) break;
      await processRow(next.value);
    }
    await flush();
    if (!counts.statistics_seen) throw new Error("Fingertips returned no statistical observations for this mapping.");

    counts.geographies_seen = allAreaCodes.size;
    counts.geographies_inserted = allAreaCodes.size;
    const { error: finishError } = await supabase.from("data_import_runs").update({
      ...counts,
      status: "succeeded",
      completed_at: new Date().toISOString(),
      metadata: {
        streaming: true,
        null_value_rows: nullValueRows,
        suppressed_rows: suppressedRows,
        statistics_upserted: counts.statistics_inserted,
        natural_key_upsert: true,
      },
    }).eq("id", runId);
    if (finishError) throw new Error("Could not complete import audit record: " + finishError.message);

    return {
      ok: true,
      dry_run: false,
      database_changed: true,
      indicator_id: indicatorId,
      indicator_name: indicatorName,
      child_area_type_id: childAreaTypeId,
      ...counts,
      null_value_rows: nullValueRows,
      suppressed_rows: suppressedRows,
      run_id: runId,
      message: "Indicator data streamed and upserted successfully.",
    };
  } catch (error) {
    counts.error_count += 1;
    await supabase.from("data_import_runs").update({
      ...counts,
      error_count: 1,
      status: "failed",
      completed_at: new Date().toISOString(),
      error_details: [{ message: String(error?.message || "Unknown error").slice(0, 1000) }],
      metadata: { streaming: true, partial_write_possible: true },
    }).eq("id", runId);
    throw error;
  }
}



export function normaliseFingertipsMappings(availability) {
  if (!Array.isArray(availability)) throw new OhidValidationError("Fingertips available_data must be an array.");
  const unique = new Map();
  for (const item of availability) {
    const indicatorId = Number(item?.IndicatorId);
    const areaTypeId = Number(item?.AreaTypeId);
    if (!Number.isSafeInteger(indicatorId) || indicatorId <= 0) continue;
    if (!Number.isSafeInteger(areaTypeId) || areaTypeId <= 0) continue;
    unique.set(`${indicatorId}:${areaTypeId}`, {
      indicator_id: indicatorId,
      child_area_type_id: areaTypeId,
      status: "pending",
    });
  }
  return [...unique.values()].sort((a, b) =>
    a.child_area_type_id - b.child_area_type_id || a.indicator_id - b.indicator_id
  );
}

async function getOhidImportProgress(supabase) {
  const statuses = ["pending", "running", "completed", "failed"];
  const counts = {};
  for (const status of statuses) {
    const { count, error } = await supabase.from("ohid_import_mappings")
      .select("id", { count: "exact", head: true }).eq("status", status);
    if (error) throw new Error(`Could not read OHID import progress: ${error.message}`);
    counts[status] = count || 0;
  }
  const { count: total, error } = await supabase.from("ohid_import_mappings")
    .select("id", { count: "exact", head: true });
  if (error) throw new Error(`Could not count OHID import mappings: ${error.message}`);
  return { total: total || 0, ...counts, remaining: (counts.pending || 0) + (counts.failed || 0) + (counts.running || 0) };
}

async function syncFingertipsCatalogue(getClient) {
  const response = await fetchFingertips("https://fingertips.phe.org.uk/api/available_data");
  if (!response.ok) throw new Error(`Fingertips available_data request failed with HTTP ${response.status}.`);
  const availability = await response.json();
  const mappings = normaliseFingertipsMappings(availability);
  if (!mappings.length) throw new Error("Fingertips returned no valid indicator/geography mappings.");
  const supabase = getClient();
  if (!supabase) throw new Error("Server database configuration is incomplete.");
  for (const batch of chunks(mappings, 500)) {
    const { error } = await supabase.from("ohid_import_mappings")
      .upsert(batch, { onConflict: "indicator_id,child_area_type_id", ignoreDuplicates: true });
    if (error) throw new Error(`Could not save OHID catalogue mappings: ${error.message}`);
  }
  const progress = await getOhidImportProgress(supabase);
  return {
    ok: true,
    database_changed: true,
    source_mappings: mappings.length,
    progress,
    message: "Catalogue synchronised. Existing completion states were preserved; no health observations were imported.",
  };
}

async function retryFailedOhidMappings(getClient) {
  const supabase = getClient();
  if (!supabase) throw new Error("Server database configuration is incomplete.");
  const { data, error } = await supabase.from("ohid_import_mappings")
    .update({ status: "pending", lease_expires_at: null, last_error: null, updated_at: new Date().toISOString() })
    .eq("status", "failed")
    .select("id");
  if (error) throw new Error(`Could not reset failed OHID mappings: ${error.message}`);
  return { ok: true, reset_for_retry: data?.length || 0, progress: await getOhidImportProgress(supabase) };
}

async function importNextOhidMapping(confirmImport, getClient) {
  const supabase = getClient();
  if (!supabase) throw new Error("Server database configuration is incomplete.");

  if (!confirmImport) {
    const { data: next, error } = await supabase.from("ohid_import_mappings")
      .select("id,indicator_id,child_area_type_id,status")
      .eq("status", "pending")
      .order("child_area_type_id", { ascending: true })
      .order("indicator_id", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(`Could not inspect next OHID mapping: ${error.message}`);
    if (!next) {
      const progress = await getOhidImportProgress(supabase);
      return { ok: true, dry_run: true, done: progress.remaining === 0, progress };
    }
    const preview = await previewFingertipsIndicator(next.indicator_id, next.child_area_type_id);
    const progress = await getOhidImportProgress(supabase);
    return {
      ...preview,
      dry_run: true,
      database_changed: false,
      done: false,
      mapping_id: next.id,
      progress,
      message: "Next pending mapping previewed. No database records were written.",
    };
  }

  const { data: claimedRows, error: claimError } = await supabase.rpc("claim_next_ohid_mapping");
  if (claimError) throw new Error(`Could not claim the next OHID mapping: ${claimError.message}`);
  const mapping = Array.isArray(claimedRows) ? claimedRows[0] : claimedRows;
  if (!mapping) {
    const progress = await getOhidImportProgress(supabase);
    return {
      ok: true,
      done: progress.remaining === 0,
      waiting: progress.remaining > 0,
      database_changed: false,
      progress,
      message: progress.remaining === 0
        ? "All OHID mappings have been completed."
        : "No mapping is currently claimable. Pending, failed, or leased mappings remain.",
    };
  }

  try {
    const result = await importFingertipsIndicator(
      Number(mapping.indicator_id),
      Number(mapping.child_area_type_id),
      true,
      getClient
    );
    const { error: updateError } = await supabase.from("ohid_import_mappings").update({
      status: "completed",
      last_run_id: result.run_id || null,
      observation_count: Number(result.statistics_inserted) || 0,
      completed_at: new Date().toISOString(),
      lease_expires_at: null,
      last_error: null,
      updated_at: new Date().toISOString(),
    }).eq("id", mapping.mapping_id);
    if (updateError) throw new Error(`Data was imported, but its progress record could not be completed: ${updateError.message}`);
    const progress = await getOhidImportProgress(supabase);
    return {
      ...result,
      done: progress.remaining === 0,
      mapping_id: mapping.mapping_id,
      progress,
      message: progress.remaining === 0
        ? "One OHID mapping imported. All mappings are now complete."
        : "One OHID mapping imported. The next invocation will claim the next incomplete mapping.",
    };
  } catch (error) {
    await supabase.from("ohid_import_mappings").update({
      status: "failed",
      last_error: String(error?.message || "Unknown import error").slice(0, 1000),
      lease_expires_at: null,
      updated_at: new Date().toISOString(),
    }).eq("id", mapping.mapping_id);
    throw error;
  }
}



async function importFingertipsCatalogueBatch(offset, limit, confirmImport, getClient) {
  if (!Number.isSafeInteger(offset) || offset < 0) throw new OhidValidationError("offset must be a non-negative integer.");
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new OhidValidationError("limit must be an integer between 1 and 100.");

  const api = "https://fingertips.phe.org.uk/api/";
  const [availabilityResponse, areaTypesResponse] = await Promise.all([
    fetchFingertips(new URL("available_data", api)), fetchFingertips(new URL("area_types", api))
  ]);
  if (!availabilityResponse.ok || !areaTypesResponse.ok) throw new Error("Could not retrieve the Fingertips catalogue and geography types.");
  const available = await availabilityResponse.json();
  const areaTypesRaw = await areaTypesResponse.json();
  const areaTypes = Array.isArray(areaTypesRaw) ? areaTypesRaw : Object.values(areaTypesRaw || {});
  if (!Array.isArray(available) || !available.length) throw new Error("Fingertips returned no available-data mappings.");

  const unique = new Map();
  for (const item of available) {
    const indicatorId = Number(item?.IndicatorId), areaTypeId = Number(item?.AreaTypeId);
    if (Number.isSafeInteger(indicatorId) && indicatorId > 0 && Number.isSafeInteger(areaTypeId) && areaTypeId > 0) {
      unique.set(String(indicatorId) + ":" + String(areaTypeId), { indicator_id: indicatorId, child_area_type_id: areaTypeId });
    }
  }
  const mappings = [...unique.values()].sort((a,b) => a.child_area_type_id-b.child_area_type_id || a.indicator_id-b.indicator_id);
  if (offset > mappings.length) throw new OhidValidationError("offset is beyond the end of the Fingertips catalogue.");
  const first = mappings[offset];
  const selected = first ? mappings.slice(offset).filter(x => x.child_area_type_id === first.child_area_type_id).slice(0,limit) : [];
  if (!selected.length) return { ok:true, dry_run:!confirmImport, database_changed:false, catalogue_mappings:mappings.length, offset, next_offset:offset, completed_in_batch:0, done:true, results:[], message:"The Fingertips catalogue has been fully processed." };

  const indicatorIds = selected.map(x => x.indicator_id);
  const childAreaTypeId = first.child_area_type_id;
  const dataUrl = new URL("all_data/csv/by_indicator_id", api);
  dataUrl.searchParams.set("indicator_ids", indicatorIds.join(","));
  dataUrl.searchParams.set("child_area_type_id", String(childAreaTypeId));
  dataUrl.searchParams.set("parent_area_type_id", "15");
  dataUrl.searchParams.set("include_sortable_time_periods", "yes");
  const dataResponse = await fetchFingertips(dataUrl, { requestInit: { headers: {accept:"text/csv"} } });
  if (!dataResponse.ok) throw new Error("Fingertips bulk CSV request failed with HTTP " + dataResponse.status + ".");
  const csv = await dataResponse.text();
  const parsed = parseFingertipsCsv(csv);
  if (parsed.length < 2) throw new Error("Fingertips returned no statistical observations for this batch.");
  const headers = parsed[0].map(x => x.trim());
  const col = Object.fromEntries(headers.map((name,index) => [name,index]));
  const required = ["Indicator ID","Indicator Name","Area Code","Area Name","Area Type","Time period","Value"];
  const missing = required.filter(name => col[name] === undefined);
  if (missing.length) throw new Error("Fingertips CSV is missing columns: " + missing.join(", ") + ".");
  const get = (row,name) => col[name] === undefined ? "" : (row[col[name]] ?? "").trim();
  const selectedIds = new Set(indicatorIds), names = new Map(), geographies = new Map(), stats = new Map();
  let sourceRows=0, nullValueRows=0, suppressedRows=0;

  for (const row of parsed.slice(1)) {
    if (!row.some(x => x !== "")) continue;
    const indicatorId = csvNumber(get(row,"Indicator ID"));
    if (!Number.isSafeInteger(indicatorId) || !selectedIds.has(indicatorId)) throw new Error("Fingertips bulk CSV contained an indicator outside the requested batch.");
    sourceRows++;
    const indicatorName=get(row,"Indicator Name");
    if (indicatorName && !names.has(indicatorId)) names.set(indicatorId,indicatorName);
    const areaCode=get(row,"Area Code"), areaName=get(row,"Area Name");
    if (!areaCode || !areaName) continue;
    const areaTypeName=get(row,"Area Type") || null;
    const matched=areaTypes.find(x => String(x?.Name || "").trim().toLowerCase() === String(areaTypeName || "").trim().toLowerCase());
    geographies.set(areaCode,{
      area_code:areaCode, area_name:areaName,
      area_type_id:matched ? Number(matched.Id) : (areaTypeName === "England" ? 15 : childAreaTypeId),
      area_type_name:areaTypeName, parent_area_code:get(row,"Parent Code") || null,
      parent_area_name:get(row,"Parent Name") || null, country:"England",
      geography_generation:areaTypeName, metadata:{source:"OHID Fingertips",source_area_type:areaTypeName}
    });
    const value=csvNumber(get(row,"Value")), valueNote=get(row,"Value note") || null;
    const suppressed=value===null && /suppress/i.test(valueNote || "");
    if(value===null) nullValueRows++;
    if(suppressed) suppressedRows++;
    const sortable=csvNumber(get(row,"Time period Sortable"));
    const statistic={
      period:get(row,"Time period") || null, period_sortable:Number.isSafeInteger(sortable)?sortable:null,
      sex_id:optionalCsvInteger(row,col,["Sex ID","SexId"],get), sex:get(row,"Sex") || null,
      age_id:optionalCsvInteger(row,col,["Age ID","AgeId"],get), age_group:get(row,"Age") || null,
      category_type_id:optionalCsvInteger(row,col,["Category Type ID","CategoryTypeId"],get),
      category_type:get(row,"Category Type") || null,
      category_id:optionalCsvInteger(row,col,["Category ID","CategoryId"],get),
      category:get(row,"Category") || null, value, count:csvNumber(get(row,"Count")),
      denominator:csvNumber(get(row,"Denominator")), lower_ci_95:csvNumber(get(row,"Lower CI 95.0 limit")),
      upper_ci_95:csvNumber(get(row,"Upper CI 95.0 limit")), lower_ci_99:csvNumber(get(row,"Lower CI 99.8 limit")),
      upper_ci_99:csvNumber(get(row,"Upper CI 99.8 limit")),
      compared_to_england:get(row,"Compared to England value or percentiles") || null,
      benchmark_value:null, value_note:valueNote, is_suppressed:suppressed, source_updated_at:null,
      raw_data:Object.fromEntries(headers.map((name,index)=>[name,row[index] ?? ""]))
    };
    const key=JSON.stringify([indicatorId,areaCode,statistic.period,statistic.period_sortable,statistic.sex,statistic.age_group,statistic.category_type,statistic.category]);
    stats.set(key,{...statistic,ohid_indicator_id:indicatorId,area_code:areaCode});
  }

  const indicators=indicatorIds.map(id=>({
    ohid_indicator_id:id, indicator_name:names.get(id) || ("OHID indicator " + id),
    source_name:"OHID Fingertips", source_url:"https://fingertips.phe.org.uk/",
    metadata:{source:"OHID Fingertips",selected_child_area_type_id:childAreaTypeId,
      selected_child_area_type_name:areaTypes.find(x=>Number(x.Id)===childAreaTypeId)?.Name || null}
  }));
  const geographyRows=[...geographies.values()], statisticRows=[...stats.values()];
  const counts={
    indicators_seen:indicators.length, indicators_inserted:indicators.length,
    geographies_seen:geographyRows.length, geographies_inserted:geographyRows.length,
    statistics_seen:sourceRows, statistics_inserted:statisticRows.length, statistics_updated:0,
    statistics_skipped:sourceRows-statisticRows.length, error_count:0
  };
  const nextOffset=offset+selected.length;
  const results=indicators.map(item=>({
    indicator_id:item.ohid_indicator_id, indicator_name:item.indicator_name,
    statistics:statisticRows.filter(row=>row.ohid_indicator_id===item.ohid_indicator_id).length
  }));
  const preview={
    ok:true,dry_run:!confirmImport,database_changed:false,catalogue_mappings:mappings.length,
    offset,next_offset:nextOffset,completed_in_batch:selected.length,done:nextOffset>=mappings.length,
    child_area_type_id:childAreaTypeId,indicator_ids:indicatorIds,csv_characters:csv.length,
    ...counts,null_value_rows:nullValueRows,suppressed_rows:suppressedRows,
    sample_rows:statisticRows.slice(0,10).map(row=>({
      indicator_id:row.ohid_indicator_id,area_code:row.area_code,period:row.period,
      sex:row.sex,age:row.age_group,value:row.value,count:row.count,denominator:row.denominator
    })),results
  };
  if (!confirmImport) return {...preview,message:"Grouped catalogue batch preview complete. No Supabase records were written."};

  const dimensionLookups = await fetchFingertipsDimensionLookups(api);
  for (const row of statisticRows) {
    if (row.sex_id === null) row.sex_id = resolveFingertipsDimensionId(dimensionLookups.sexByName, row.sex);
    if (row.age_id === null) row.age_id = resolveFingertipsDimensionId(dimensionLookups.ageByName, row.age_group);
  }

  const supabase=getClient();
  if(!supabase) throw new Error("Server database configuration is incomplete.");
  let runId=null;
  try {
    const {data:run,error:runError}=await supabase.from("data_import_runs").insert({
      source_name:"OHID Fingertips",source_system:"ohid_fingertips",import_type:"catalogue_batch",
      scope:"england",status:"running",...counts,
      request_parameters:{indicator_ids:indicatorIds,child_area_type_id:childAreaTypeId,parent_area_type_id:15,offset,limit:selected.length},
      metadata:{csv_characters:csv.length,duplicate_rows_removed:counts.statistics_skipped,bulk_request:true}
    }).select("id").single();
    if(runError || !run?.id) throw new Error(runError?.message || "Could not create import audit record.");
    runId=run.id;
    await upsertChunks(supabase,"health_indicators",indicators,"ohid_indicator_id");
    await upsertChunks(supabase,"health_geographies",geographyRows,"area_code");
    const indicatorMap=new Map(), geographyMap=new Map();
    for(const batch of chunks(indicatorIds,500)){
      const {data,error}=await supabase.from("health_indicators").select("id,ohid_indicator_id").in("ohid_indicator_id",batch);
      if(error) throw new Error("Could not resolve indicators: "+error.message);
      for(const item of data || []) indicatorMap.set(item.ohid_indicator_id,item.id);
    }
    await assertDimensionBackfillComplete(supabase, [...indicatorMap.values()], dimensionLookups);
    const areaCodes=geographyRows.map(x=>x.area_code);
    for(const batch of chunks(areaCodes,500)){
      const {data,error}=await supabase.from("health_geographies").select("id,area_code").in("area_code",batch);
      if(error) throw new Error("Could not resolve geographies: "+error.message);
      for(const item of data || []) geographyMap.set(item.area_code,item.id);
    }
    const rows=statisticRows.map(({ohid_indicator_id,area_code,...row})=>{
      const indicator_id=indicatorMap.get(ohid_indicator_id), geography_id=geographyMap.get(area_code);
      if(!indicator_id) throw new Error("Could not resolve indicator "+ohid_indicator_id+".");
      if(!geography_id) throw new Error("Could not resolve geography "+area_code+".");
      return {...row,indicator_id,geography_id,import_run_id:runId};
    });
    const conflict="indicator_id,geography_id,period,period_sortable,sex_id,age_id,category_type_id,category_type,category_id,category";
    await upsertChunks(supabase,"health_statistics",rows,conflict);
    const {error:finishError}=await supabase.from("data_import_runs").update({
      ...counts,status:"succeeded",completed_at:new Date().toISOString()
    }).eq("id",runId);
    if(finishError) throw new Error("Could not complete import audit record: "+finishError.message);
    return {...preview,dry_run:false,database_changed:true,run_id:runId,message:"Grouped catalogue batch imported successfully. Continue from next_offset until done is true."};
  } catch(error) {
    if(runId) await supabase.from("data_import_runs").update({
      ...counts,error_count:1,status:"failed",completed_at:new Date().toISOString(),
      error_details:[{message:String(error?.message || "Unknown error").slice(0,1000)}]
    }).eq("id",runId);
    throw error;
  }
}

async function handleHealthStatisticsRead(req, res, getClient) {
  const fail = (status, message) => res.status(status).json({ ok: false, error: message });
  const authorization = req.headers?.authorization || req.headers?.Authorization || "";
  if (typeof authorization !== "string" || !authorization.startsWith("Bearer ")) {
    return fail(401, "Sign in through the ImpactQi membership page to access health statistics.");
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) return fail(503, "Member authentication is not configured.");
  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(authorization.slice(7));
  if (authError || !authData.user) return fail(401, "Your member session is invalid or expired.");

  const supabase = getClient();
  if (!supabase) return fail(503, "Health statistics are temporarily unavailable.");
  const { data: profile, error: profileError } = await supabase
    .from("member_profiles")
    .select("subscription_status")
    .eq("id", authData.user.id)
    .maybeSingle();
  if (profileError) {
    console.error("Member access check failed:", profileError.message || "Unknown error");
    return fail(500, "Member access could not be verified.");
  }
  if (profile?.subscription_status !== "active") {
    return fail(403, "An active ImpactQi membership is required to access health statistics.");
  }

  const params = new URL(req.url, "https://impactqi.online").searchParams;
  const resource = params.get("resource") || "indicators";
  res.setHeader("Cache-Control", "private, no-store");
  try {
    if (resource === "indicators") {
      const { data, error } = await supabase.from("health_indicators")
        .select("ohid_indicator_id,indicator_name,profile_name,domain_name,unit_label,indicator_polarity,source_url")
        .order("indicator_name", { ascending: true });
      if (error) throw error;
      return res.status(200).json({ ok: true, indicators: data || [] });
    }

    if (resource === "geographies") {
      const search = (params.get("search") || "").trim().slice(0, 100);
      let query = supabase.from("health_geographies")
        .select("area_code,area_name,area_type_name,parent_area_name")
        .order("area_name", { ascending: true }).limit(30);
      if (search) query = query.ilike("area_name", `%${search}%`);
      const { data, error } = await query;
      if (error) throw error;
      return res.status(200).json({ ok: true, geographies: data || [] });
    }

    if (resource === "observations") {
      const indicatorId = Number(params.get("indicator_id"));
      const areaCode = (params.get("area_code") || "").trim();
      const limit = Math.min(100, Math.max(1, Number(params.get("limit")) || 50));
      const offset = Math.min(1000000, Math.max(0, Number(params.get("offset")) || 0));
      if (!Number.isSafeInteger(indicatorId) || indicatorId <= 0) return fail(400, "A valid OHID indicator_id is required.");
      if (areaCode && !/^[A-Z0-9_-]{2,30}$/i.test(areaCode)) return fail(400, "The geography area_code is invalid.");

      const { data: indicator, error: indicatorError } = await supabase.from("health_indicators")
        .select("id,ohid_indicator_id,indicator_name,unit_label,source_url")
        .eq("ohid_indicator_id", indicatorId).maybeSingle();
      if (indicatorError) throw indicatorError;
      if (!indicator) return fail(404, "Indicator not found.");

      let query = supabase.from("health_statistics")
        .select("id,period,period_sortable,sex,age_group,category_type,category,value,count,denominator,lower_ci_95,upper_ci_95,compared_to_england,value_note,is_suppressed,health_geographies!health_statistics_geography_id_fkey!inner(area_code,area_name,area_type_name)", { count: "exact" })
        .eq("indicator_id", indicator.id)
        .order("period_sortable", { ascending: false, nullsFirst: false })
        .order("period", { ascending: false })
        .range(offset, offset + limit - 1);
      if (areaCode) query = query.eq("health_geographies.area_code", areaCode);
      const { data, error, count } = await query;
      if (error) throw error;
      const observations = data || [];
      return res.status(200).json({
        ok: true, indicator, observations, total: count || 0, limit, offset,
        next_offset: offset + observations.length,
        has_more: offset + observations.length < (count || 0),
      });
    }
    return fail(400, "Unknown resource. Use indicators, geographies or observations.");
  } catch (error) {
    console.error("Health statistics read failed:", error?.message || "Unknown error");
    return fail(500, "Health statistics could not be loaded.");
  }
}

export function createOhidIngestHandler({ getClient = getSupabaseClient } = {}) {
  return async function handler(req, res) {
    if (req.method === "GET") {
      const params = new URL(req.url || "/", "https://impactqi.online").searchParams;
      if (params.get("source_check") === "true" || params.get("preview_indicator") === "true") {
        if (process.env.VERCEL_ENV !== "preview") {
          return res.status(404).json({ ok: false, error: "OHID diagnostics are available only on Preview deployments." });
        }
        try {
          if (params.get("source_check") === "true") {
            return res.status(200).json(await inspectFingertipsSource());
          }
          const indicatorId = Number(params.get("indicator_id"));
          const childAreaTypeId = Number(params.get("child_area_type_id"));
          return res.status(200).json(await previewFingertipsIndicator(indicatorId, childAreaTypeId));
        } catch (error) {
          const isValidation = error instanceof OhidValidationError;
          console.error("OHID Preview diagnostic failed:", error?.message || "Unknown error");
          return res.status(isValidation ? 400 : 502).json({
            ok: false,
            diagnostic_only: true,
            error: String(error?.message || "OHID Preview diagnostic failed.").slice(0, 1000),
          });
        }
      }
      return handleHealthStatisticsRead(req, res, getClient);
    }
    if (req.method !== "POST") {
      res.setHeader?.("Allow", "POST");
      return res.status(405).json({ ok: false, error: "Method not allowed." });
    }

    const expectedSecret = process.env.OHID_INGEST_SECRET;
    if (!secretMatches(expectedSecret, getSecret(req.headers))) {
      return res.status(401).json({ ok: false, error: "Unauthorized." });
    }

    if (req.body?.source_check === true) {
      try {
        const result = await inspectFingertipsSource();
        return res.status(200).json(result);
      } catch (error) {
        console.error("OHID source diagnostic failed:", error?.message || "Unknown error");
        return res.status(502).json({
          ok: false,
          diagnostic_only: true,
          error: String(error?.message || "Fingertips source request failed.").slice(0, 1000),
        });
      }
    }



    if (req.body?.action === "sync_catalogue") {
      try {
        return res.status(200).json(await syncFingertipsCatalogue(getClient));
      } catch (error) {
        console.error("OHID catalogue sync failed:", error?.message || "Unknown error");
        return res.status(502).json({ ok: false, error: String(error?.message || "OHID catalogue sync failed.").slice(0, 1000) });
      }
    }

    if (req.body?.action === "catalogue_progress") {
      try {
        const supabase = getClient();
        if (!supabase) throw new Error("Server database configuration is incomplete.");
        return res.status(200).json({ ok: true, progress: await getOhidImportProgress(supabase) });
      } catch (error) {
        return res.status(500).json({ ok: false, error: String(error?.message || "Could not read OHID progress.").slice(0, 1000) });
      }
    }

    if (req.body?.action === "retry_failed_mappings") {
      try {
        return res.status(200).json(await retryFailedOhidMappings(getClient));
      } catch (error) {
        return res.status(500).json({ ok: false, error: String(error?.message || "Could not reset failed mappings.").slice(0, 1000) });
      }
    }

    if (req.body?.action === "import_next_mapping") {
      try {
        const result = await importNextOhidMapping(req.body.confirm_import === true, getClient);
        return res.status(200).json(result);
      } catch (error) {
        console.error("OHID resumable import failed:", error?.message || "Unknown error");
        return res.status(502).json({ ok: false, error: String(error?.message || "OHID resumable import failed.").slice(0, 1000) });
      }
    }


    if (req.body?.action === "import_catalogue_batch") {
      try {
        const result = await importFingertipsCatalogueBatch(
          req.body.offset === undefined ? 0 : Number(req.body.offset),
          req.body.limit === undefined ? 5 : Number(req.body.limit),
          req.body.confirm_import === true,
          getClient
        );
        return res.status(result.ok ? 200 : 502).json(result);
      } catch (error) {
        if (error instanceof OhidValidationError) {
          return res.status(400).json({ ok: false, error: error.message });
        }
        console.error("OHID catalogue batch failed:", error?.message || "Unknown error");
        return res.status(502).json({
          ok: false,
          error: String(error?.message || "OHID catalogue batch failed.").slice(0, 1000),
        });
      }
    }

    if (req.body?.action === "import_indicator") {
      try {
        const result = await importFingertipsIndicator(
          Number(req.body.indicator_id),
          Number(req.body.child_area_type_id),
          req.body.confirm_import === true,
          getClient
        );
        return res.status(200).json(result);
      } catch (error) {
        if (error instanceof OhidValidationError) {
          return res.status(400).json({ ok: false, error: error.message });
        }
        console.error("OHID indicator import failed:", error?.message || "Unknown error");
        return res.status(500).json({
          ok: false,
          error: String(error?.message || "OHID indicator import failed.").slice(0, 1000),
        });
      }
    }

    if (req.body?.action === "preview_indicator") {
      try {
        const result = await previewFingertipsIndicator(
          Number(req.body.indicator_id),
          Number(req.body.child_area_type_id)
        );
        return res.status(200).json(result);
      } catch (error) {
        if (error instanceof OhidValidationError) {
          return res.status(400).json({ ok: false, diagnostic_only: true, error: error.message });
        }
        console.error("OHID indicator preview failed:", error?.message || "Unknown error");
        return res.status(502).json({
          ok: false,
          diagnostic_only: true,
          error: String(error?.message || "Fingertips indicator preview failed.").slice(0, 1000),
        });
      }
    }

    let payload;
    try {
      payload = validateOhidPayload(req.body);
    } catch (error) {
      if (error instanceof OhidValidationError) {
        return res.status(400).json({ ok: false, error: error.message });
      }
      return res.status(400).json({ ok: false, error: "Invalid request body." });
    }

    if (payload.dryRun) {
      return res.status(200).json({
        ok: true,
        dry_run: true,
        counts: {
          indicators: payload.indicators.length,
          geographies: payload.geographies.length,
          statistics: payload.statistics.length,
        },
        message: "Payload validated; no database records were changed.",
      });
    }

    const supabase = getClient();
    if (!supabase) {
      return res.status(500).json({ ok: false, error: "Server database configuration is incomplete." });
    }

    let runId = null;
    const counts = {
      indicators_seen: payload.indicators.length,
      indicators_inserted: 0,
      geographies_seen: payload.geographies.length,
      geographies_inserted: 0,
      statistics_seen: payload.statistics.length,
      statistics_inserted: 0,
      statistics_updated: 0,
      statistics_skipped: 0,
      error_count: 0,
    };

    try {
      const { data: run, error: runError } = await supabase
        .from("data_import_runs")
        .insert({
          source_name: "OHID Fingertips",
          source_system: "ohid_fingertips",
          import_type: payload.importType,
          scope: payload.scope,
          status: "running",
          request_parameters: payload.requestParameters,
          metadata: payload.metadata,
        })
        .select("id")
        .single();
      if (runError || !run?.id) throw new Error(runError?.message || "Could not create import audit record.");
      runId = run.id;

      await upsertChunks(supabase, "health_indicators", payload.indicators, "ohid_indicator_id");
      counts.indicators_inserted = payload.indicators.length;

      await upsertChunks(supabase, "health_geographies", payload.geographies, "area_code");
      counts.geographies_inserted = payload.geographies.length;

      const indicatorIds = [...new Set(payload.statistics.map((row) => row.ohid_indicator_id))];
      const areaCodes = [...new Set(payload.statistics.map((row) => row.area_code))];
      const indicatorMap = new Map();
      const geographyMap = new Map();

      for (const batch of chunks(indicatorIds)) {
        const { data, error } = await supabase
          .from("health_indicators")
          .select("id,ohid_indicator_id")
          .in("ohid_indicator_id", batch);
        if (error) throw new Error(`Could not resolve indicators: ${error.message}`);
        for (const row of data || []) indicatorMap.set(row.ohid_indicator_id, row.id);
      }

      const dimensionLookups = await fetchFingertipsDimensionLookups("https://fingertips.phe.org.uk/api/");
      await assertDimensionBackfillComplete(supabase, [...indicatorMap.values()], dimensionLookups);

      for (const batch of chunks(areaCodes)) {
        const { data, error } = await supabase
          .from("health_geographies")
          .select("id,area_code")
          .in("area_code", batch);
        if (error) throw new Error(`Could not resolve geographies: ${error.message}`);
        for (const row of data || []) geographyMap.set(row.area_code, row.id);
      }

      const statisticRows = payload.statistics.map((row) => {
        const indicator_id = indicatorMap.get(row.ohid_indicator_id);
        const geography_id = geographyMap.get(row.area_code);
        if (!indicator_id) throw new Error(`Unknown OHID indicator ID: ${row.ohid_indicator_id}`);
        if (!geography_id) throw new Error(`Unknown geography area code: ${row.area_code}`);
        const { ohid_indicator_id, area_code, ...fields } = row;
        return {
          ...fields,
          sex_id: fields.sex_id ?? resolveFingertipsDimensionId(dimensionLookups.sexByName, fields.sex),
          age_id: fields.age_id ?? resolveFingertipsDimensionId(dimensionLookups.ageByName, fields.age_group),
          indicator_id,
          geography_id,
          import_run_id: runId,
        };
      });

      const conflictColumns = "indicator_id,geography_id,period,period_sortable,sex_id,age_id,category_type_id,category_type,category_id,category";
      await upsertChunks(supabase, "health_statistics", statisticRows, conflictColumns);
      counts.statistics_inserted = statisticRows.length;

      const { error: finishError } = await supabase
        .from("data_import_runs")
        .update({ ...counts, status: "succeeded", completed_at: new Date().toISOString() })
        .eq("id", runId);
      if (finishError) throw new Error(`Could not complete import audit record: ${finishError.message}`);

      return res.status(200).json({ ok: true, run_id: runId, status: "succeeded", counts });
    } catch (error) {
      counts.error_count += 1;
      console.error("OHID ingestion failed:", error?.message || "Unknown error");
      if (runId) {
        await supabase.from("data_import_runs").update({
          ...counts,
          status: "failed",
          completed_at: new Date().toISOString(),
          error_details: [{ message: String(error?.message || "Unknown error").slice(0, 1000) }],
        }).eq("id", runId);
      }
      return res.status(500).json({
        ok: false,
        status: "failed",
        run_id: runId,
        error: "OHID data could not be saved. Check the import audit record.",
      });
    }
  };
}

export default createOhidIngestHandler();
