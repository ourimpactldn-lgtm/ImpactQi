const HEALTH_SELECT_RPC = "get_published_statistics";
const HEALTH_ACTIVE_RPC = "get_active_publication";
const HEALTH_INDICATORS_RPC = "get_published_indicators";
const HEALTH_GEOGRAPHIES_RPC = "get_published_geographies";

function unwrapOne(result) {
  return Array.isArray(result) ? result[0] || null : result || null;
}

export async function getPublishedHealthContext(client, filters = {}) {
  const activeResult = await client.rpc(HEALTH_ACTIVE_RPC);
  if (activeResult.error) throw new Error(`Could not read the active publication: ${activeResult.error.message}`);
  const publication = unwrapOne(activeResult.data);
  if (!publication?.publication_id) return { publication: null, observations: [] };
  const dataResult = await client.rpc(HEALTH_SELECT_RPC, {
    p_indicator_id: filters.indicatorId ? Number(filters.indicatorId) : null,
    p_geography_id: filters.geographyId ? Number(filters.geographyId) : null,
    p_area_type_id: filters.areaTypeId ? Number(filters.areaTypeId) : null,
    p_period: filters.period || null,
    p_limit: Math.min(Math.max(Number(filters.limit) || 100, 1), 1000),
    p_offset: Math.max(Number(filters.offset) || 0, 0),
  });
  if (dataResult.error) throw new Error(`Could not read published statistics: ${dataResult.error.message}`);
  const rawObservations = dataResult.data || [];
  let manifestByPair = new Map();
  if (rawObservations.some((row) => row.snapshot_id === undefined)) {
    const manifestResult = await client.rpc("get_publication_manifest", { p_publication_id: publication.publication_id });
    if (!manifestResult.error) {
      manifestByPair = new Map((manifestResult.data || []).map((row) => [`${row.indicator_id}:${row.area_type_id}`, row.snapshot_id ?? null]));
    }
  }
  return {
    publication,
    observations: rawObservations.map((row) => ({
      source_type: "official_health_statistic",
      publication_id: row.publication_id ?? publication.publication_id,
      snapshot_id: row.snapshot_id ?? manifestByPair.get(`${row.indicator_id}:${row.area_type_id}`) ?? null,
      indicator_id: row.indicator_id,
      geography_id: row.geography_id,
      area_type_id: row.area_type_id,
      period: row.period,
      value: row.value,
      outcome: row.outcome ?? null,
      raw_payload: row.raw_payload ?? null,
    })),
  };
}

export async function getPublishedFilterOptions(client) {
  const [indicators, geographies] = await Promise.all([
    client.rpc(HEALTH_INDICATORS_RPC),
    client.rpc(HEALTH_GEOGRAPHIES_RPC),
  ]);
  if (indicators.error) throw new Error(`Could not read published indicators: ${indicators.error.message}`);
  if (geographies.error) throw new Error(`Could not read published geographies: ${geographies.error.message}`);
  return { indicators: indicators.data || [], geographies: geographies.data || [] };
}

export async function getPublishedIndicatorIds(client) {
  const result = await client.rpc(HEALTH_INDICATORS_RPC);
  if (result.error) throw new Error(`Could not read published indicators: ${result.error.message}`);
  return new Set((result.data || []).map((row) => String(row.indicator_id)));
}

export async function getResearchForIndicator(client, { indicatorId, geography, healthGeographyId, topic, population, limit = 100 } = {}, healthClient = client) {
  if (indicatorId !== undefined && indicatorId !== null && indicatorId !== "") {
    const validIndicators = await getPublishedIndicatorIds(healthClient);
    if (!validIndicators.has(String(indicatorId))) return { records: [], links: [] };
  }
  if (healthGeographyId !== undefined && healthGeographyId !== null && healthGeographyId !== "") {
    const geographyResult = await healthClient.rpc(HEALTH_GEOGRAPHIES_RPC);
    if (geographyResult.error) throw new Error(`Could not validate the published geography: ${geographyResult.error.message}`);
    if (!(geographyResult.data || []).some((row) => String(row.geography_id) === String(healthGeographyId))) return { records: [], links: [] };
  }
  let linkQuery = client.from("research_indicator_links")
    .select("research_item_id,indicator_id,health_geography_id,relationship,population,demographics,geography,intervention,public_health_programme,evidence_note,editorial_status")
    .limit(Math.min(Math.max(limit, 1), 500));
  if (indicatorId !== undefined && indicatorId !== null && indicatorId !== "") linkQuery = linkQuery.eq("indicator_id", String(indicatorId));
  if (healthGeographyId !== undefined && healthGeographyId !== null && healthGeographyId !== "") linkQuery = linkQuery.eq("health_geography_id", Number(healthGeographyId));
  if (geography) linkQuery = linkQuery.contains("geography", [geography]);
  const linkResult = await linkQuery;
  if (linkResult.error) throw new Error(`Could not read published research links: ${linkResult.error.message}`);
  const links = linkResult.data || [];
  const ids = [...new Set(links.map((link) => link.research_item_id).filter(Boolean))];
  if (!ids.length) return { records: [], links: [] };
  let researchQuery = client.from("research_items")
    .select("id,title,abstract,authors,journal,publication_date,published_year,source_url,source_type,topics,ai_summary,evidence_summary,geography,demographics")
    .in("id", ids).eq("status", "published").order("publication_date", { ascending: false, nullsFirst: false }).limit(Math.min(Math.max(limit, 1), 100));
  if (topic) researchQuery = researchQuery.contains("topics", [topic]);
  const researchResult = await researchQuery;
  if (researchResult.error) throw new Error(`Could not read published research: ${researchResult.error.message}`);
  const allowed = new Set((researchResult.data || []).map((record) => record.id));
  let visibleLinks = links.filter((link) => allowed.has(link.research_item_id));
  let visibleRecords = (researchResult.data || []).map((record) => ({ ...record, source_type: "research_evidence" }));
  if (population) {
    const matchingIds = new Set(visibleLinks.filter((link) => link.population === population || link.demographics?.includes(population)).map((link) => link.research_item_id));
    visibleRecords = visibleRecords.filter((record) => matchingIds.has(record.id) || record.demographics?.includes(population));
    visibleLinks = visibleLinks.filter((link) => matchingIds.has(link.research_item_id));
  }
  return { records: visibleRecords, links: visibleLinks };
}

export async function getPublishedIndicatorsForResearch(client, researchItemId, healthClient = client) {
  const [validIndicators, linkResult] = await Promise.all([
    getPublishedIndicatorIds(healthClient),
    client.from("research_indicator_links").select("indicator_id,relationship,editorial_status").eq("research_item_id", researchItemId),
  ]);
  if (linkResult.error) throw new Error(`Could not read research indicator links: ${linkResult.error.message}`);
  return (linkResult.data || []).filter((link) => validIndicators.has(String(link.indicator_id)));
}

export function makeUnifiedSourceSet(healthContext, researchContext) {
  return [
    ...(healthContext?.observations || []),
    ...(researchContext?.records || []).map((record) => ({ ...record, source_type: "research_evidence" })),
  ];
}

export function validateSourceCitation(reference, sources) {
  if (!reference || !Array.isArray(sources)) return false;
  if (reference.source_type === "official_health_statistic") {
    return sources.some((source) => source.source_type === reference.source_type
      && String(source.publication_id) === String(reference.publication_id)
      && (reference.snapshot_id == null || String(source.snapshot_id) === String(reference.snapshot_id))
      && (reference.indicator_id == null || String(source.indicator_id) === String(reference.indicator_id)));
  }
  if (reference.source_type === "research_evidence") {
    return sources.some((source) => source.source_type === reference.source_type
      && source.id === reference.research_item_id
      && source.source_url === reference.source_url);
  }
  return false;
}
