
/* global Buffer, process */
import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const MONTHS = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  may: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  oct: "10",
  nov: "11",
  dec: "12",
};

export class ResearchValidationError extends Error {}

function pick(body, ...keys) {
  for (const key of keys) {
    if (body[key] !== undefined) return body[key];
  }
  return undefined;
}

function cleanOptionalString(value, maxLength, fieldName) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    throw new ResearchValidationError(`${fieldName} must be a string.`);
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (maxLength && trimmed.length > maxLength) {
    throw new ResearchValidationError(
      `${fieldName} exceeds the maximum length of ${maxLength} characters.`,
    );
  }
  return trimmed;
}

function normalizeStringList(
  value,
  fieldName,
  {
    maxItems = 100,
    separator = /[;\r\n,]+/,
    separatorHint = "comma-, semicolon-, or newline-separated string",
  } = {},
) {
  if (value === undefined || value === null || value === "") return [];

  let items;
  if (Array.isArray(value)) {
    items = value;
  } else if (typeof value === "string") {
    items = value.split(separator);
  } else {
    throw new ResearchValidationError(
      `${fieldName} must be an array of strings or a ${separatorHint}.`,
    );
  }

  const normalized = [];
  const seen = new Set();

  for (const entry of items) {
    if (typeof entry !== "string") {
      throw new ResearchValidationError(`${fieldName} entries must be strings.`);
    }

    const cleaned = entry.trim();
    if (!cleaned) continue;

    const dedupeKey = cleaned.toLowerCase();
    if (seen.has(dedupeKey)) continue;

    seen.add(dedupeKey);
    normalized.push(cleaned.slice(0, 200));

    if (normalized.length >= maxItems) break;
  }

  return normalized;
}

function optionalClassificationList(value, fieldName) {
  if (value === undefined || value === null) return null;
  return normalizeStringList(value, fieldName);
}

function optionalBoolean(value, fieldName) {
  if (value === undefined || value === null || value === "") return null;

  if (typeof value !== "boolean") {
    throw new ResearchValidationError(`${fieldName} must be true or false.`);
  }

  return value;
}

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function isValidCalendarDate(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function formatDateParts(year, month, day) {
  if (
    year < 1900 ||
    year > 2100 ||
    !isValidCalendarDate(year, month, day)
  ) {
    throw new ResearchValidationError(
      "publication_date is not a valid calendar date.",
    );
  }

  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function parsePublicationDateAndYear(rawDate, rawYear) {
  let publishedYear = null;

  if (rawYear !== undefined && rawYear !== null && rawYear !== "") {
    const parsedYear =
      typeof rawYear === "number"
        ? rawYear
        : Number(String(rawYear).trim());

    if (
      !Number.isInteger(parsedYear) ||
      parsedYear < 1900 ||
      parsedYear > 2100
    ) {
      throw new ResearchValidationError(
        "published_year must be an integer between 1900 and 2100.",
      );
    }

    publishedYear = parsedYear;
  }

  if (rawDate === undefined || rawDate === null) {
    return { publicationDate: null, publishedYear };
  }

  if (typeof rawDate !== "string") {
    throw new ResearchValidationError(
      "publication_date must be a date string (such as YYYY-MM-DD).",
    );
  }

  const trimmed = rawDate.trim();

  if (!trimmed) {
    return { publicationDate: null, publishedYear };
  }

  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/);

  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);

    return {
      publicationDate: formatDateParts(year, month, day),
      publishedYear: publishedYear ?? year,
    };
  }

  const ymMatch = trimmed.match(/^(\d{4})-(\d{2})$/);

  if (ymMatch) {
    const year = Number(ymMatch[1]);
    const month = Number(ymMatch[2]);

    return {
      publicationDate: formatDateParts(year, month, 1),
      publishedYear: publishedYear ?? year,
    };
  }

  const pubmedMatch = trimmed.match(
    /^(\d{4})\s+([A-Za-z]{3})(?:\s+(\d{1,2}))?$/,
  );

  if (pubmedMatch) {
    const year = Number(pubmedMatch[1]);
    const monthStr = MONTHS[pubmedMatch[2].toLowerCase()];

    if (!monthStr) {
      throw new ResearchValidationError(
        "publication_date contains an unrecognized month.",
      );
    }

    const day = pubmedMatch[3] ? Number(pubmedMatch[3]) : 1;

    return {
      publicationDate: formatDateParts(year, Number(monthStr), day),
      publishedYear: publishedYear ?? year,
    };
  }

  const yearOnlyMatch = trimmed.match(/^(\d{4})$/);

  if (yearOnlyMatch) {
    const year = Number(yearOnlyMatch[1]);

    if (year < 1900 || year > 2100) {
      throw new ResearchValidationError(
        "publication_date year must be between 1900 and 2100.",
      );
    }

    return {
      publicationDate: null,
      publishedYear: publishedYear ?? year,
    };
  }

  throw new ResearchValidationError(
    "publication_date must be a valid date (for example YYYY-MM-DD).",
  );
}

function normalizeDoi(value) {
  const cleaned = cleanOptionalString(value, 255, "doi");

  if (!cleaned) return null;

  return (
    cleaned
      .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "")
      .replace(/^doi:\s*/i, "")
      .trim() || null
  );
}

function parseOptionalIsoTimestamp(value, fieldName) {
  const cleaned = cleanOptionalString(value, 64, fieldName);

  if (!cleaned) return null;

  const timestamp = Date.parse(cleaned);

  if (Number.isNaN(timestamp)) {
    throw new ResearchValidationError(
      `${fieldName} must be a valid ISO-8601 timestamp.`,
    );
  }

  return new Date(timestamp).toISOString();
}

function parseOptionalInteger(value, fieldName) {
  if (value === undefined || value === null || value === "") return null;

  const parsed = typeof value === "number" ? value : Number(String(value).trim());

  if (!Number.isInteger(parsed)) {
    throw new ResearchValidationError(`${fieldName} must be an integer.`);
  }

  return parsed;
}

export function validateResearchPayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ResearchValidationError("Request body must be a JSON object.");
  }

  const rawPmid = pick(body, "pmid", "PMID");
  let pmid;

  if (typeof rawPmid === "number") {
    if (!Number.isSafeInteger(rawPmid) || rawPmid < 0) {
      throw new ResearchValidationError(
        "pmid must be a string (numeric values that may lose precision are not accepted).",
      );
    }

    pmid = String(rawPmid);
  } else {
    pmid = cleanOptionalString(rawPmid, 20, "pmid");
  }

  if (!pmid || !/^[0-9]{1,20}$/.test(pmid)) {
    throw new ResearchValidationError(
      "pmid is required and must contain 1 to 20 digits.",
    );
  }

  const title = cleanOptionalString(pick(body, "title"), 500, "title");

  if (!title) {
    throw new ResearchValidationError("title is required.");
  }

  const rawSourceUrl = cleanOptionalString(
    pick(body, "source_url", "sourceUrl"),
    2048,
    "source_url",
  );

  const sourceUrl =
    rawSourceUrl || `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;

  if (!isValidHttpUrl(sourceUrl) && !sourceUrl.startsWith("/")) {
    throw new ResearchValidationError(
      "source_url must be a valid http(s) URL or relative path.",
    );
  }

  const abstract = cleanOptionalString(
    pick(body, "abstract"),
    50000,
    "abstract",
  );

  const authors = normalizeStringList(pick(body, "authors"), "authors", {
    separator: /[;\r\n]+/,
    separatorHint: "semicolon- or newline-separated string",
  });

  const journal = cleanOptionalString(
    pick(body, "journal"),
    500,
    "journal",
  );

  const { publicationDate, publishedYear } =
    parsePublicationDateAndYear(
      pick(body, "publication_date", "publicationDate"),
      pick(
        body,
        "published_year",
        "publishedYear",
        "publication_year",
        "publicationYear",
      ),
    );

  const doi = normalizeDoi(pick(body, "doi", "DOI"));

  const documentType =
    cleanOptionalString(
      pick(body, "document_type", "documentType"),
      100,
      "document_type",
    ) || "Journal Article";

  const aiSummary = cleanOptionalString(
    pick(body, "ai_summary", "aiSummary"),
    20000,
    "ai_summary",
  );

  const linkedinPost = cleanOptionalString(
    pick(body, "linkedin_post", "linkedinPost"),
    15000,
    "linkedin_post",
  );

  const linkedinPostUrl = cleanOptionalString(
    pick(body, "linkedin_post_url", "linkedinPostUrl"),
    2048,
    "linkedin_post_url",
  );

  if (linkedinPostUrl && !isValidHttpUrl(linkedinPostUrl)) {
    throw new ResearchValidationError(
      "linkedin_post_url must be a valid http(s) URL.",
    );
  }

  const linkedinPostId = cleanOptionalString(
    pick(body, "linkedin_post_id", "linkedinPostId"),
    255,
    "linkedin_post_id",
  );

  const linkedinPublishedAt = parseOptionalIsoTimestamp(
    pick(body, "linkedin_published_at", "linkedinPublishedAt"),
    "linkedin_published_at",
  );

  const initialTopics = normalizeStringList(
    pick(body, "initial_topics", "initialTopics", "topics"),
    "topics",
    { maxItems: 30 },
  );

  // AI-generated research classification fields.
  const citation = cleanOptionalString(
    pick(body, "citation"),
    2000,
    "citation",
  );

  const disciplines = optionalClassificationList(
    pick(body, "disciplines"),
    "disciplines",
  );

  const demographics = optionalClassificationList(
    pick(body, "demographics"),
    "demographics",
  );

  const publicHealthPrograms = optionalClassificationList(
    pick(body, "public_health_programs", "publicHealthPrograms"),
    "public_health_programs",
  );

  const geography = optionalClassificationList(
    pick(body, "geography"),
    "geography",
  );

  const priorityRating = parseOptionalInteger(
    pick(body, "priority_rating", "priorityRating"),
    "priority_rating",
  );

  const isKeyResearch = optionalBoolean(
    pick(body, "is_key_research", "isKeyResearch"),
    "is_key_research",
  );

  const isHighValue = optionalBoolean(
    pick(body, "is_high_value", "isHighValue"),
    "is_high_value",
  );

  const rawMetadataInput = pick(body, "raw_metadata", "rawMetadata");

  let rawMetadata = {};

  if (rawMetadataInput !== undefined && rawMetadataInput !== null) {
    if (
      typeof rawMetadataInput !== "object" ||
      Array.isArray(rawMetadataInput)
    ) {
      throw new ResearchValidationError(
        "raw_metadata must be a JSON object.",
      );
    }

    rawMetadata = rawMetadataInput;
  }

  return {
    p_pmid: pmid,
    p_title: title,
    p_source_url: sourceUrl,
    p_abstract: abstract,
    p_authors: authors,
    p_journal: journal,
    p_publication_date: publicationDate,
    p_published_year: publishedYear,
    p_doi: doi,
    p_document_type: documentType,
    p_ai_summary: aiSummary,
    p_linkedin_post: linkedinPost,
    p_linkedin_post_url: linkedinPostUrl,
    p_linkedin_post_id: linkedinPostId,
    p_linkedin_published_at: linkedinPublishedAt,
    p_initial_topics: initialTopics,
    p_citation: citation,
    p_disciplines: disciplines,
    p_demographics: demographics,
    p_public_health_programs: publicHealthPrograms,
    p_geography: geography,
    p_priority_rating: priorityRating,
    p_is_key_research: isKeyResearch,
    p_is_high_value: isHighValue,
    p_raw_metadata: rawMetadata,
  };
}


/*
 * Generic validation for NHS England and future sources.
 */
export function validateGenericResearchPayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ResearchValidationError("Request body must be a JSON object.");
  }

  const sourceType = cleanOptionalString(
    pick(body, "source_type", "sourceType"),
    50,
    "source_type",
  );

  if (!sourceType || !/^[a-z][a-z0-9_]{1,49}$/.test(sourceType)) {
    throw new ResearchValidationError(
      "source_type is required and must use lowercase letters, numbers or underscores.",
    );
  }

  if (sourceType === "pubmed") {
    throw new ResearchValidationError(
      "PubMed records must use the existing PubMed ingestion route.",
    );
  }

  const sourceRecordId = cleanOptionalString(
    pick(body, "source_record_id", "sourceRecordId", "id"),
    1000,
    "source_record_id",
  );

  if (!sourceRecordId) {
    throw new ResearchValidationError(
      "source_record_id is required for non-PubMed sources.",
    );
  }

  const title = cleanOptionalString(pick(body, "title"), 500, "title");
  if (!title) {
    throw new ResearchValidationError("title is required.");
  }

  const sourceUrl = cleanOptionalString(
    pick(body, "source_url", "sourceUrl"),
    2048,
    "source_url",
  );

  if (!sourceUrl || !isValidHttpUrl(sourceUrl)) {
    throw new ResearchValidationError(
      "source_url must be a valid http(s) URL.",
    );
  }

  const abstract = cleanOptionalString(
    pick(body, "abstract", "summary"),
    50000,
    "abstract",
  );

  const { publicationDate, publishedYear } = parsePublicationDateAndYear(
    pick(body, "publication_date", "publicationDate"),
    pick(
      body,
      "published_year",
      "publishedYear",
      "publication_year",
      "publicationYear",
    ),
  );

  const documentType =
    cleanOptionalString(
      pick(body, "document_type", "documentType", "report_type", "reportType"),
      100,
      "document_type",
    ) || "Research";

  const citation = cleanOptionalString(
    pick(body, "citation"),
    2000,
    "citation",
  );

  const authors = normalizeStringList(pick(body, "authors"), "authors", {
    separator: /[;\r\n]+/,
    separatorHint: "semicolon- or newline-separated string",
  });

  const topics = normalizeStringList(
    pick(body, "topics", "relevant_topics", "relevantTopics"),
    "topics",
    { maxItems: 100 },
  );

  const disciplines = normalizeStringList(
    pick(body, "disciplines"),
    "disciplines",
  );

  const demographics = normalizeStringList(
    pick(body, "demographics"),
    "demographics",
  );

  const publicHealthPrograms = normalizeStringList(
    pick(body, "public_health_programs", "publicHealthPrograms"),
    "public_health_programs",
  );

  const geography = normalizeStringList(
    pick(body, "geography"),
    "geography",
  );

  const priorityRating = parseOptionalInteger(
    pick(body, "priority_rating", "priorityRating"),
    "priority_rating",
  );

  if (
    priorityRating !== null &&
    (priorityRating < 1 || priorityRating > 5)
  ) {
    throw new ResearchValidationError(
      "priority_rating must be between 1 and 5.",
    );
  }

  const isKeyResearch =
    optionalBoolean(
      pick(body, "is_key_research", "isKeyResearch"),
      "is_key_research",
    ) ?? false;

  const isHighValue =
    optionalBoolean(
      pick(body, "is_high_value", "isHighValue"),
      "is_high_value",
    ) ?? false;

  const analysisInput = pick(body, "analysis");
  let analysis = {};

  if (analysisInput !== undefined && analysisInput !== null) {
    if (
      typeof analysisInput !== "object" ||
      Array.isArray(analysisInput)
    ) {
      throw new ResearchValidationError("analysis must be a JSON object.");
    }
    analysis = analysisInput;
  }

  const rawMetadataInput = pick(body, "raw_metadata", "rawMetadata");
  let rawMetadata = {};

  if (rawMetadataInput !== undefined && rawMetadataInput !== null) {
    if (
      typeof rawMetadataInput !== "object" ||
      Array.isArray(rawMetadataInput)
    ) {
      throw new ResearchValidationError(
        "raw_metadata must be a JSON object.",
      );
    }
    rawMetadata = { ...rawMetadataInput };
  }

  const doi = normalizeDoi(pick(body, "doi", "DOI"));
  const journal = cleanOptionalString(
    pick(body, "journal"),
    500,
    "journal",
  );

  if (doi) rawMetadata.doi = doi;
  if (journal) rawMetadata.journal = journal;
  if (publishedYear !== null) rawMetadata.publication_year = publishedYear;

  return {
    p_source_type: sourceType,
    p_source_record_id: sourceRecordId,
    p_title: title,
    p_source_url: sourceUrl,
    p_abstract: abstract,
    p_publication_date: publicationDate,
    p_document_type: documentType,
    p_citation: citation,
    p_authors: authors,
    p_topics: topics,
    p_disciplines: disciplines,
    p_demographics: demographics,
    p_public_health_programs: publicHealthPrograms,
    p_geography: geography,
    p_priority_rating: priorityRating,
    p_is_key_research: isKeyResearch,
    p_is_high_value: isHighValue,
    p_analysis: analysis,
    p_raw_metadata: rawMetadata,
  };
}

function constantTimeEquals(expected, provided) {
  if (
    typeof expected !== "string" ||
    typeof provided !== "string" ||
    !expected
  ) {
    return false;
  }

  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");

  if (expectedBuf.length !== providedBuf.length) return false;

  return timingSafeEqual(expectedBuf, providedBuf);
}

export function extractIngestSecret(headers = {}) {
  const authorization = headers.authorization || headers.Authorization;

  if (
    typeof authorization === "string" &&
    authorization.startsWith("Bearer ")
  ) {
    return authorization.slice(7).trim();
  }

  const customHeader =
    headers["x-ingest-secret"] ||
    headers["x-research-ingest-secret"];

  return typeof customHeader === "string" ? customHeader.trim() : "";
}

function getDefaultSupabaseClient() {
  const supabaseUrl =
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) return null;

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export function createResearchIngestHandler({
  getSupabaseClient = getDefaultSupabaseClient,
} = {}) {
  return async function handler(req, res) {
    if (req.method !== "POST") {
      return res.status(405).json({
        ok: false,
        error: "Method not allowed",
      });
    }

    const expectedSecret = process.env.RESEARCH_INGEST_SECRET;

    if (!expectedSecret) {
      return res.status(503).json({
        ok: false,
        error: "Research ingestion is not configured.",
      });
    }

    const providedSecret = extractIngestSecret(req.headers);

    if (!constantTimeEquals(expectedSecret, providedSecret)) {
      return res.status(401).json({
        ok: false,
        error: "Unauthorized",
      });
    }

    const supabase = getSupabaseClient();

    if (!supabase) {
      return res.status(503).json({
        ok: false,
        error: "Database connection is not configured.",
      });
    }

    let rawBody = req.body;

    if (typeof rawBody === "string") {
      try {
        rawBody = JSON.parse(rawBody);
      } catch {
        return res.status(400).json({
          ok: false,
          error: "Request body must be valid JSON.",
        });
      }
    }

    const sourceType =
      rawBody && typeof rawBody === "object" && !Array.isArray(rawBody)
        ? pick(rawBody, "source_type", "sourceType")
        : undefined;

    const isPubMed =
      sourceType === undefined ||
      sourceType === null ||
      sourceType === "" ||
      sourceType === "pubmed";

    let rpcParams;

    try {
      rpcParams = isPubMed
        ? validateResearchPayload(rawBody)
        : validateGenericResearchPayload(rawBody);
    } catch (error) {
      if (error instanceof ResearchValidationError) {
        return res.status(400).json({
          ok: false,
          error: error.message,
        });
      }

      return res.status(400).json({
        ok: false,
        error: "Invalid research payload.",
      });
    }

    try {
      if (isPubMed) {
        const { data, error } = await supabase.rpc(
          "upsert_pubmed_research_item",
          rpcParams,
        );

        if (error) {
          console.error(
            "Failed to upsert PubMed research item:",
            error.message || "Unknown Supabase error",
          );

          return res.status(500).json({
            ok: false,
            error: "Could not save research item.",
          });
        }

        const item = Array.isArray(data) ? data[0] : data;

        if (!item || !item.id) {
          console.error(
            "upsert_pubmed_research_item returned an unexpected empty result.",
          );

          return res.status(500).json({
            ok: false,
            error: "Research item response was incomplete.",
          });
        }

        return res.status(200).json({
          ok: true,
          message: "PubMed research item ingested.",
          item: {
            id: item.id,
            pmid: item.pmid,
            title: item.title,
            citation: item.citation,
            disciplines: item.disciplines,
            demographics: item.demographics,
            public_health_programs: item.public_health_programs,
            geography: item.geography,
            priority_rating: item.priority_rating,
            is_key_research: item.is_key_research,
            is_high_value: item.is_high_value,
            status: item.status,
            access_tier: item.access_tier,
            source_url: item.source_url,
            linkedin_post_url: item.linkedin_post_url,
            linkedin_post_id: item.linkedin_post_id,
            linkedin_published_at: item.linkedin_published_at,
            last_ingested_at: item.last_ingested_at,
            created_at: item.created_at,
            updated_at: item.updated_at,
          },
        });
      }

      const { data, error } = await supabase.rpc(
        "upsert_research_item",
        rpcParams,
      );

      if (error) {
        console.error(
          "Failed to upsert research item:",
          error.message || "Unknown Supabase error",
        );

        return res.status(500).json({
          ok: false,
          error: "Could not save research item.",
        });
      }

      const itemId = Array.isArray(data) ? data[0] : data;

      if (typeof itemId !== "string" || !itemId) {
        console.error(
          "upsert_research_item returned an unexpected result.",
        );

        return res.status(500).json({
          ok: false,
          error: "Research item response was incomplete.",
        });
      }

      return res.status(200).json({
        ok: true,
        message: "Research item ingested.",
        item: {
          id: itemId,
          source_type: rpcParams.p_source_type,
          source_record_id: rpcParams.p_source_record_id,
          title: rpcParams.p_title,
          source_url: rpcParams.p_source_url,
          publication_date: rpcParams.p_publication_date,
          publication_year: rpcParams.p_raw_metadata.publication_year ?? null,
        },
      });
    } catch (error) {
      console.error(
        "Unexpected research ingestion failure:",
        error?.message || "Unknown error",
      );

      return res.status(500).json({
        ok: false,
        error: "Internal server error.",
      });
    }
  };
}

export default createResearchIngestHandler();
