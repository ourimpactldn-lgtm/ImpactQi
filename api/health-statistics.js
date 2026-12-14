import { createClient } from "@supabase/supabase-js";

const MAX_PAGE_SIZE = 100;
const MAX_OFFSET = 10000;

function getClient() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function sendError(res, status, message) {
  return res.status(status).json({ ok: false, error: message });
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendError(res, 405, "Method not allowed.");
  }

  const supabase = getClient();
  if (!supabase) return sendError(res, 503, "Health statistics are temporarily unavailable.");

  const params = new URL(req.url, "https://impactqi.online").searchParams;
  const resource = params.get("resource") || "indicators";

  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");

  try {
    if (resource === "indicators") {
      const { data, error } = await supabase
        .from("health_indicators")
        .select("ohid_indicator_id,indicator_name,profile_name,domain_name,unit_label,indicator_polarity,source_url")
        .order("indicator_name", { ascending: true });
      if (error) throw error;
      return res.status(200).json({ ok: true, indicators: data || [] });
    }

    if (resource === "geographies") {
      const search = (params.get("search") || "").trim().slice(0, 100);
      let query = supabase
        .from("health_geographies")
        .select("area_code,area_name,area_type_name,parent_area_name")
        .order("area_name", { ascending: true })
        .limit(30);
      if (search) query = query.ilike("area_name", `%${search}%`);
      const { data, error } = await query;
      if (error) throw error;
      return res.status(200).json({ ok: true, geographies: data || [] });
    }

    if (resource === "observations") {
      const indicatorId = Number(params.get("indicator_id"));
      const areaCode = (params.get("area_code") || "").trim();
      const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number(params.get("limit")) || 50));
      const offset = Math.min(MAX_OFFSET, Math.max(0, Number(params.get("offset")) || 0));

      if (!Number.isSafeInteger(indicatorId) || indicatorId <= 0) {
        return sendError(res, 400, "A valid OHID indicator_id is required.");
      }
      if (areaCode && !/^[A-Z0-9_-]{2,30}$/i.test(areaCode)) {
        return sendError(res, 400, "The geography area_code is invalid.");
      }

      const { data: indicator, error: indicatorError } = await supabase
        .from("health_indicators")
        .select("id,ohid_indicator_id,indicator_name,unit_label,source_url")
        .eq("ohid_indicator_id", indicatorId)
        .maybeSingle();
      if (indicatorError) throw indicatorError;
      if (!indicator) return sendError(res, 404, "Indicator not found.");

      let query = supabase
        .from("health_statistics")
        .select(
          "id,period,period_sortable,sex,age_group,category_type,category,value,count,denominator,lower_ci_95,upper_ci_95,compared_to_england,value_note,is_suppressed,health_geographies!health_statistics_geography_id_fkey(area_code,area_name,area_type_name)",
          { count: "exact" }
        )
        .eq("indicator_id", indicator.id)
        .order("period_sortable", { ascending: false, nullsFirst: false })
        .order("period", { ascending: false })
        .range(offset, offset + limit - 1);

      if (areaCode) query = query.eq("health_geographies.area_code", areaCode);

      const { data, error, count } = await query;
      if (error) throw error;

      return res.status(200).json({
        ok: true,
        indicator,
        observations: data || [],
        total: count || 0,
        limit,
        offset,
        next_offset: offset + (data || []).length,
        has_more: offset + (data || []).length < (count || 0),
      });
    }

    return sendError(res, 400, "Unknown resource. Use indicators, geographies or observations.");
  } catch (error) {
    console.error("Health statistics read failed:", error?.message || "Unknown error");
    return sendError(res, 500, "Health statistics could not be loaded.");
  }
}
