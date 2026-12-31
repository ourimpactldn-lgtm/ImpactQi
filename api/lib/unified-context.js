/* global process */
import { createClient } from "@supabase/supabase-js";
import { ValidationError } from "./api-errors.js";
import { resolveUserAuthorization } from "./cross-project.js";
import { getPublishedHealthContext, getResearchForIndicator, makeUnifiedSourceSet } from "../../src/lib/unifiedIntelligence.js";

export function createRequestSupabaseClient(req, env = process.env, createClientImpl = createClient) {
  const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  const anonKey = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new Error("Supabase public read configuration is missing.");
  // Validate the forwarded user token the same way as the Research client.
  // An invalid header or a service-role token is rejected, never downgraded.
  const authorization = resolveUserAuthorization(req);
  return createClientImpl(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    ...(authorization ? { global: { headers: { Authorization: authorization } } } : {}),
  });
}

export function normalizeIntelligenceFilters(input = {}) {
  const numberOrNull = (value) => value === undefined || value === null || value === "" ? null : (/^\d+$/.test(String(value)) ? Number(value) : null);
  return {
    indicatorId: numberOrNull(input.indicatorId),
    geographyId: numberOrNull(input.geographyId),
    areaTypeId: numberOrNull(input.areaTypeId),
    period: typeof input.period === "string" && input.period.length <= 40 ? input.period : null,
    geography: typeof input.geography === "string" && input.geography.length <= 150 ? input.geography : null,
    topic: typeof input.topic === "string" && input.topic.length <= 150 ? input.topic : null,
    population: typeof input.population === "string" && input.population.length <= 150 ? input.population : null,
  };
}

export async function retrieveUnifiedContext(client, inputFilters = {}, healthClient = client) {
  const filters = normalizeIntelligenceFilters(inputFilters);
  if (!filters.indicatorId) throw new ValidationError("Select a published health indicator first.");
  const health = await getPublishedHealthContext(healthClient, filters);
  const research = await getResearchForIndicator(client, {
    indicatorId: filters.indicatorId,
    geography: filters.geography,
    healthGeographyId: filters.geographyId,
    topic: filters.topic,
    population: filters.population,
  }, healthClient);
  return { filters, health, research, sources: makeUnifiedSourceSet(health, research) };
}

export function sourceReferences(context) {
  return context.sources.map((source) => source.source_type === "official_health_statistic"
    ? { citation_id: `statistic:${source.publication_id}:${source.snapshot_id ?? "none"}:${source.indicator_id}:${source.geography_id}`, source_type: source.source_type, publication_id: source.publication_id, snapshot_id: source.snapshot_id, indicator_id: source.indicator_id, geography_id: source.geography_id, area_type_id: source.area_type_id, period: source.period, value: source.value, outcome: source.outcome }
    : { citation_id: `research:${source.id}`, source_type: source.source_type, research_item_id: source.id, source_url: source.source_url, title: source.title, publication_date: source.publication_date });
}

export function compactPromptSources(context, { maxStats = 25, maxResearch = 15 } = {}) {
  return {
    activePublication: context.health.publication,
    officialStatistics: context.health.observations.slice(0, maxStats),
    researchEvidence: context.research.records.slice(0, maxResearch).map((record) => ({ id: record.id, title: record.title, abstract: record.abstract, ai_summary: record.ai_summary, publication_date: record.publication_date, source_url: record.source_url })),
  };
}

export function publishedHealthClient(client, env = process.env) {
  const schema = env.OPTION_B_SCHEMA || "public";
  return schema === "public" ? client : client.schema(schema);
}
