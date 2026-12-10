
import test from "node:test";
import assert from "node:assert/strict";

import {
  createResearchIngestHandler,
  validateResearchPayload,
  validateGenericResearchPayload,
} from "../api/research-ingest.js";

test("preserves published_year for generic records when no full publication date is supplied", () => {
  const params = validateGenericResearchPayload({
    source_type: "nhs_england",
    source_record_id: "test-record-2026",
    title: "NHS workforce research",
    source_url: "https://www.england.nhs.uk/example/",
    published_year: 2024,
    raw_metadata: { imported_from: "Power Automate", publication_year: 2020 },
  });

  assert.equal(params.p_publication_date, null);
  assert.equal(params.p_raw_metadata.publication_year, 2024);
  assert.equal(params.p_raw_metadata.imported_from, "Power Automate");
});

test("derives publication_year from a generic publication date", () => {
  const params = validateGenericResearchPayload({
    source_type: "nhs_england",
    source_record_id: "test-record-date",
    title: "NHS workforce research",
    source_url: "https://www.england.nhs.uk/example/",
    publication_date: "2023-06-15",
  });

  assert.equal(params.p_publication_date, "2023-06-15");
  assert.equal(params.p_raw_metadata.publication_year, 2023);
});

function createResponseMock() {
  return {
    statusCode: 0,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function createSupabaseMock(result = { data: null, error: null }, calls = []) {
  return {
    rpc: async (fnName, params) => {
      calls.push({ fnName, params });
      return result;
    },
  };
}

test("validates and normalizes PubMed fields, authors, DOI, dates and LinkedIn metadata", () => {
  const params = validateResearchPayload({
    pmid: "39123456",
    title: "  AI in Public Health Delivery  ",
    abstract: "An evaluation of equitable AI workflows.",
    authors: "Smith, J; Doe, A\nSmith, J",
    journal: "Lancet Digital Health",
    publication_date: "2026 Mar 15",
    doi: "https://doi.org/10.1016/S2589-7500(26)00001-X",
    ai_summary: "Plain-English summary.",
    linkedin_post: "New study highlights...",
    linkedin_post_url: "https://www.linkedin.com/feed/update/urn:li:share:123456/",
    linkedin_post_id: "urn:li:share:123456",
    linkedin_published_at: "2026-03-16T09:30:00Z",
    topics: "Public Health, AI, public health",
    raw_metadata: { mesh: ["Public Health"] },
    status: "published",
    access_tier: "free",
  });

  assert.equal(params.p_pmid, "39123456");
  assert.equal(params.p_title, "AI in Public Health Delivery");
  assert.equal(
    params.p_source_url,
    "https://pubmed.ncbi.nlm.nih.gov/39123456/",
  );
  assert.deepEqual(params.p_authors, ["Smith, J", "Doe, A"]);
  assert.equal(params.p_publication_date, "2026-03-15");
  assert.equal(params.p_published_year, 2026);
  assert.equal(params.p_doi, "10.1016/S2589-7500(26)00001-X");
  assert.equal(
    params.p_linkedin_post_url,
    "https://www.linkedin.com/feed/update/urn:li:share:123456/",
  );
  assert.equal(params.p_linkedin_post_id, "urn:li:share:123456");
  assert.equal(
    params.p_linkedin_published_at,
    "2026-03-16T09:30:00.000Z",
  );
  assert.deepEqual(params.p_initial_topics, ["Public Health", "AI"]);

  assert.equal("status" in params, false);
  assert.equal("access_tier" in params, false);
});

test("validates and passes all eight new research classification fields", () => {
  const params = validateResearchPayload({
    pmid: "39123456",
    title: "Public Health Research Classification Test",
    citation: "Smith et al. (2026). Public Health Research.",
    disciplines: ["Maternal Health", "Health Inequalities"],
    demographics: ["Women", "Low Income Families"],
    public_health_programs: ["Healthy Start", "CORE20PLUS5"],
    geography: ["London", "United Kingdom"],
    priority_rating: 5,
    is_key_research: true,
    is_high_value: false,
  });

  assert.equal(
    params.p_citation,
    "Smith et al. (2026). Public Health Research.",
  );
  assert.deepEqual(params.p_disciplines, [
    "Maternal Health",
    "Health Inequalities",
  ]);
  assert.deepEqual(params.p_demographics, [
    "Women",
    "Low Income Families",
  ]);
  assert.deepEqual(params.p_public_health_programs, [
    "Healthy Start",
    "CORE20PLUS5",
  ]);
  assert.deepEqual(params.p_geography, ["London", "United Kingdom"]);
  assert.equal(params.p_priority_rating, 5);
  assert.equal(params.p_is_key_research, true);
  assert.equal(params.p_is_high_value, false);
});

test("accepts comma-separated classification fields and removes duplicates", () => {
  const params = validateResearchPayload({
    pmid: "39123456",
    title: "Classification Formatting Test",
    disciplines: "Maternal Health; Health Inequalities; maternal health",
    demographics: "Women; Low Income Families",
    public_health_programs: "Healthy Start, CORE20PLUS5",
    geography: "London; United Kingdom",
  });

  assert.deepEqual(params.p_disciplines, [
    "Maternal Health",
    "Health Inequalities",
  ]);
  assert.deepEqual(params.p_demographics, [
    "Women",
    "Low Income Families",
  ]);
  assert.deepEqual(params.p_public_health_programs, [
    "Healthy Start",
    "CORE20PLUS5",
  ]);
  assert.deepEqual(params.p_geography, [
    "London",
    "United Kingdom",
  ]);
});

test("uses null for omitted optional classification fields", () => {
  const params = validateResearchPayload({
    pmid: "39123456",
    title: "Optional Classification Test",
  });

  assert.equal(params.p_citation, null);
  assert.equal(params.p_disciplines, null);
  assert.equal(params.p_demographics, null);
  assert.equal(params.p_public_health_programs, null);
  assert.equal(params.p_geography, null);
  assert.equal(params.p_priority_rating, null);
  assert.equal(params.p_is_key_research, null);
  assert.equal(params.p_is_high_value, null);
});

test("rejects invalid priority ratings", () => {
  assert.throws(
    () => validateResearchPayload({
      pmid: "39123456",
      title: "Invalid Rating",
      priority_rating: "high",
    }),
    /priority_rating must be an integer/i,
  );

  assert.throws(
    () => validateResearchPayload({
      pmid: "39123456",
      title: "Invalid Rating",
      priority_rating: 2.5,
    }),
    /priority_rating must be an integer/i,
  );
});

test("rejects non-boolean research classification flags", () => {
  assert.throws(
    () => validateResearchPayload({
      pmid: "39123456",
      title: "Invalid Key Research Flag",
      is_key_research: "yes",
    }),
    /is_key_research must be true or false/i,
  );

  assert.throws(
    () => validateResearchPayload({
      pmid: "39123456",
      title: "Invalid High Value Flag",
      is_high_value: 1,
    }),
    /is_high_value must be true or false/i,
  );
});

test("rejects numeric PMID values that exceed JavaScript safe integer precision", () => {
  assert.throws(
    () => validateResearchPayload({
      pmid: 9007199254740992,
      title: "Unsafe Numeric PMID",
    }),
    /lose precision/i,
  );

  assert.throws(
    () => validateResearchPayload({
      pmid: 39123456.5,
      title: "Non-integer Numeric PMID",
    }),
    /lose precision/i,
  );

  const stringPmidResult = validateResearchPayload({
    pmid: "90071992547409931234",
    title: "20-Digit String PMID",
  });

  assert.equal(stringPmidResult.p_pmid, "90071992547409931234");
});

test("preserves commas in author names while allowing comma-separated topics", () => {
  const result = validateResearchPayload({
    pmid: "39123456",
    title: "Author Formatting Test",
    authors: "Ali, Mohammed; Grant, Courtney\r\nSmith, Jane, PhD",
    topics: "Public Health, Health Equity; AI Governance",
  });

  assert.deepEqual(result.p_authors, [
    "Ali, Mohammed",
    "Grant, Courtney",
    "Smith, Jane, PhD",
  ]);

  assert.deepEqual(result.p_initial_topics, [
    "Public Health",
    "Health Equity",
    "AI Governance",
  ]);
});

test("rejects requests without a valid RESEARCH_INGEST_SECRET", async () => {
  const originalSecret = process.env.RESEARCH_INGEST_SECRET;
  process.env.RESEARCH_INGEST_SECRET = "super-secret-token";

  const handler = createResearchIngestHandler({
    getSupabaseClient: () => createSupabaseMock(),
  });

  const res = createResponseMock();

  try {
    await handler(
      {
        method: "POST",
        headers: { authorization: "Bearer wrong-token" },
        body: { pmid: "12345", title: "Test" },
      },
      res,
    );

    assert.equal(res.statusCode, 401);
    assert.equal(res.body.ok, false);
  } finally {
    if (originalSecret === undefined) {
      delete process.env.RESEARCH_INGEST_SECRET;
    } else {
      process.env.RESEARCH_INGEST_SECRET = originalSecret;
    }
  }
});

test("returns 405 for non-POST requests", async () => {
  const handler = createResearchIngestHandler({
    getSupabaseClient: () => createSupabaseMock(),
  });

  const res = createResponseMock();

  await handler({ method: "GET", headers: {} }, res);

  assert.equal(res.statusCode, 405);
  assert.equal(res.body.ok, false);
});

test("returns 400 when required PMID or invalid date is provided", async () => {
  const originalSecret = process.env.RESEARCH_INGEST_SECRET;
  process.env.RESEARCH_INGEST_SECRET = "super-secret-token";

  const handler = createResearchIngestHandler({
    getSupabaseClient: () => createSupabaseMock(),
  });

  const res = createResponseMock();

  try {
    await handler(
      {
        method: "POST",
        headers: { "x-ingest-secret": "super-secret-token" },
        body: { pmid: "abc", title: "Missing numeric PMID" },
      },
      res,
    );

    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /pmid/i);
  } finally {
    if (originalSecret === undefined) {
      delete process.env.RESEARCH_INGEST_SECRET;
    } else {
      process.env.RESEARCH_INGEST_SECRET = originalSecret;
    }
  }
});

test("calls the RPC with all new fields and returns the saved item summary", async () => {
  const originalSecret = process.env.RESEARCH_INGEST_SECRET;
  process.env.RESEARCH_INGEST_SECRET = "super-secret-token";

  const rpcCalls = [];

  const savedRow = {
    id: "uuid-1",
    pmid: "39123456",
    title: "Equitable Health AI",
    citation: "Smith et al. (2026).",
    disciplines: ["Health Inequalities"],
    demographics: ["Women"],
    public_health_programs: ["Healthy Start"],
    geography: ["London"],
    priority_rating: 5,
    is_key_research: true,
    is_high_value: false,
    status: "draft",
    access_tier: "member",
    source_url: "https://pubmed.ncbi.nlm.nih.gov/39123456/",
    linkedin_post_url: null,
    linkedin_post_id: null,
    linkedin_published_at: null,
    last_ingested_at: "2026-12-09T14:35:00.000Z",
    created_at: "2026-12-09T14:35:00.000Z",
    updated_at: "2026-12-09T14:35:00.000Z",
  };

  const handler = createResearchIngestHandler({
    getSupabaseClient: () =>
      createSupabaseMock(
        { data: savedRow, error: null },
        rpcCalls,
      ),
  });

  const res = createResponseMock();

  try {
    await handler(
      {
        method: "POST",
        headers: { authorization: "Bearer super-secret-token" },
        body: {
          pmid: "39123456",
          title: "Equitable Health AI",
          source_url: "https://pubmed.ncbi.nlm.nih.gov/39123456/",
          citation: "Smith et al. (2026).",
          disciplines: ["Health Inequalities"],
          demographics: ["Women"],
          public_health_programs: ["Healthy Start"],
          geography: ["London"],
          priority_rating: 5,
          is_key_research: true,
          is_high_value: false,
        },
      },
      res,
    );

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.item.id, "uuid-1");
    assert.equal(res.body.item.status, "draft");

    assert.equal(rpcCalls.length, 1);
    assert.equal(
      rpcCalls[0].fnName,
      "upsert_pubmed_research_item",
    );

    assert.equal(rpcCalls[0].params.p_pmid, "39123456");
    assert.equal(
      rpcCalls[0].params.p_citation,
      "Smith et al. (2026).",
    );
    assert.deepEqual(
      rpcCalls[0].params.p_disciplines,
      ["Health Inequalities"],
    );
    assert.deepEqual(
      rpcCalls[0].params.p_demographics,
      ["Women"],
    );
    assert.deepEqual(
      rpcCalls[0].params.p_public_health_programs,
      ["Healthy Start"],
    );
    assert.deepEqual(
      rpcCalls[0].params.p_geography,
      ["London"],
    );
    assert.equal(rpcCalls[0].params.p_priority_rating, 5);
    assert.equal(rpcCalls[0].params.p_is_key_research, true);
    assert.equal(rpcCalls[0].params.p_is_high_value, false);

    assert.equal(res.body.item.citation, "Smith et al. (2026).");
    assert.deepEqual(res.body.item.disciplines, ["Health Inequalities"]);
    assert.deepEqual(res.body.item.demographics, ["Women"]);
    assert.deepEqual(res.body.item.public_health_programs, ["Healthy Start"]);
    assert.deepEqual(res.body.item.geography, ["London"]);
    assert.equal(res.body.item.priority_rating, 5);
    assert.equal(res.body.item.is_key_research, true);
    assert.equal(res.body.item.is_high_value, false);
  } finally {
    if (originalSecret === undefined) {
      delete process.env.RESEARCH_INGEST_SECRET;
    } else {
      process.env.RESEARCH_INGEST_SECRET = originalSecret;
    }
  }
});
