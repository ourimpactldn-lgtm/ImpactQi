/* global process */
import { timingSafeEqual } from "node:crypto";

const API = "https://fingertips.phe.org.uk/api/";

function matchesSecret(expected, provided) {
  if (typeof expected !== "string" || !expected || typeof provided !== "string") return false;
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

function csvFirstRecord(text) {
  const fields = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      if (quoted && text[i + 1] === '"') { field += '"'; i += 1; }
      else quoted = !quoted;
    } else if (ch === "," && !quoted) {
      fields.push(field); field = "";
    } else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      fields.push(field);
      return fields;
    } else field += ch;
  }
  fields.push(field);
  return fields;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader?.("Allow", "POST");
    return res.status(405).json({ ok: false, error: "Method not allowed." });
  }

  const auth = req.headers?.authorization || "";
  const provided = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!matchesSecret(process.env.OHID_INGEST_SECRET, provided)) {
    return res.status(401).json({ ok: false, error: "Unauthorized." });
  }

  try {
    const [availabilityResponse, areaTypesResponse] = await Promise.all([
      fetch(new URL("available_data", API)),
      fetch(new URL("area_types", API)),
    ]);
    if (!availabilityResponse.ok || !areaTypesResponse.ok) {
      throw new Error(`Fingertips catalogue request failed (availability: ${availabilityResponse.status}, area types: ${areaTypesResponse.status}).`);
    }

    const availability = await availabilityResponse.json();
    const areaTypesRaw = await areaTypesResponse.json();
    const areaTypes = Array.isArray(areaTypesRaw) ? areaTypesRaw : Object.values(areaTypesRaw || {});
    if (!Array.isArray(availability) || availability.length === 0) {
      throw new Error("Fingertips returned no available-data mappings.");
    }

    const sample = availability.find((item) =>
      Number.isInteger(Number(item?.IndicatorId)) && Number.isInteger(Number(item?.AreaTypeId))
    );
    if (!sample) throw new Error("No usable indicator/geography pair was returned.");

    const indicatorId = Number(sample.IndicatorId);
    const childAreaTypeId = Number(sample.AreaTypeId);
    const dataUrl = new URL("all_data/csv/by_indicator_id", API);
    dataUrl.searchParams.set("indicator_ids", String(indicatorId));
    dataUrl.searchParams.set("child_area_type_id", String(childAreaTypeId));
    dataUrl.searchParams.set("parent_area_type_id", "15");
    dataUrl.searchParams.set("include_sortable_time_periods", "yes");

    const dataResponse = await fetch(dataUrl, { headers: { accept: "text/csv" } });
    if (!dataResponse.ok) throw new Error(`Fingertips sample data request failed with HTTP ${dataResponse.status}.`);
    const csv = await dataResponse.text();
    const header = csvFirstRecord(csv);
    const firstRow = csvFirstRecord(csv.slice(csv.indexOf("\n") + 1));
    const mapping = availability.filter((item) => Number(item.IndicatorId) === indicatorId);
    const areaType = areaTypes.find((item) => Number(item.Id) === childAreaTypeId);

    return res.status(200).json({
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
    });
  } catch (error) {
    console.error("OHID source diagnostic failed:", error?.message || "Unknown error");
    return res.status(502).json({
      ok: false,
      diagnostic_only: true,
      error: String(error?.message || "Fingertips source request failed.").slice(0, 1000),
    });
  }
}
