import test from "node:test";
import assert from "node:assert/strict";
import { validateOhidPayload, createOhidIngestHandler, parseFingertipsCsv, parseFingertipsCsvStream, normaliseFingertipsMappings, buildFingertipsDimensionMap } from "../api/ohid-ingest.js";

function responseMock() {
  return {
    statusCode: 0,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; },
    setHeader() {},
  };
}

test("maps Fingertips sex and age labels to official IDs without guessing", () => {
  const sexes = buildFingertipsDimensionMap([
    { Id: 1, Name: "Male" },
    { Id: 2, Name: "Female" },
    { Id: 4, Name: "Persons" },
  ], "sex");
  const ages = buildFingertipsDimensionMap([
    { Id: 1, Name: "All ages" },
    { Id: 298, Name: "19+ yrs" },
  ], "age");

  assert.equal(sexes.get("male"), 1);
  assert.equal(sexes.get("persons"), 4);
  assert.equal(ages.get("19+ yrs"), 298);
  assert.equal(ages.has("unknown age"), false);
  const ambiguousAges = buildFingertipsDimensionMap([
    { Id: 325, Name: "36-64 yrs" },
    { Id: 163, Name: "<75 yrs" },
    { Id: 303, Name: "36-64 yrs" },
  ], "age");
  assert.equal(ambiguousAges.get("36-64 yrs"), null);
  assert.equal(ambiguousAges.get("<75 yrs"), 163);
  assert.equal(ambiguousAges.has("36-64 yrs"), true);
});

test("normalises a valid England OHID payload", () => {
  const result = validateOhidPayload({
    indicators: [{ Id: 123, Name: "Smoking prevalence", ProfileId: 2 }],
    geographies: [{ AreaCode: "E06000001", AreaName: "Hartlepool" }],
    statistics: [{
      IndicatorId: 123, AreaCode: "E06000001", Timeperiod: "2024",
      TimeperiodSortable: 2024, Value: 12.4, Count: 100,
    }],
  });
  assert.equal(result.indicators[0].ohid_indicator_id, 123);
  assert.equal(result.geographies[0].country, "England");
  assert.equal(result.statistics[0].value, 12.4);
  assert.equal(result.scope, "england");
});

test("rejects non-England scope", () => {
  assert.throws(() => validateOhidPayload({ scope: "london", indicators: [{ Id: 1, Name: "Test" }] }), /England scope/);
});

test("rejects invalid IDs and non-numeric observations", () => {
  assert.throws(() => validateOhidPayload({ indicators: [{ Id: "abc", Name: "Test" }] }), /finite number/);
  assert.throws(() => validateOhidPayload({
    indicators: [{ Id: 1, Name: "Test" }],
    geographies: [{ AreaCode: "E06000001", AreaName: "Hartlepool" }],
    statistics: [{ IndicatorId: 1, AreaCode: "E06000001", Value: "not-a-number" }],
  }), /finite number/);
});

test("dry run validates payload without creating database records", async () => {
  const originalSecret = process.env.OHID_INGEST_SECRET;
  process.env.OHID_INGEST_SECRET = "test-secret";
  let clientRequested = false;
  const handler = createOhidIngestHandler({ getClient: () => { clientRequested = true; return null; } });
  const res = responseMock();
  try {
    await handler({
      method: "POST",
      headers: { authorization: "Bearer test-secret" },
      body: { dry_run: true, indicators: [{ Id: 1, Name: "Test" }] },
    }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.dry_run, true);
    assert.equal(clientRequested, false);
  } finally {
    if (originalSecret === undefined) delete process.env.OHID_INGEST_SECRET;
    else process.env.OHID_INGEST_SECRET = originalSecret;
  }
});

test("rejects missing or incorrect ingest secret", async () => {
  const originalSecret = process.env.OHID_INGEST_SECRET;
  process.env.OHID_INGEST_SECRET = "test-secret";
  const handler = createOhidIngestHandler({ getClient: () => null });
  const res = responseMock();
  try {
    await handler({ method: "POST", headers: {}, body: { dry_run: true, indicators: [{ Id: 1, Name: "Test" }] } }, res);
    assert.equal(res.statusCode, 401);
  } finally {
    if (originalSecret === undefined) delete process.env.OHID_INGEST_SECRET;
    else process.env.OHID_INGEST_SECRET = originalSecret;
  }
});

test("GET source diagnostic verifies Fingertips without database access", async () => {
  const originalFetch = globalThis.fetch;
  const originalVercelEnv = process.env.VERCEL_ENV;
  process.env.VERCEL_ENV = "preview";
  const headers = ["Indicator ID", "Indicator Name", "Area Code", "Area Name", "Area Type", "Time period", "Value"];
  const csv = [
    headers.join(","),
    ["108", "Example indicator", "E92000001", "England", "England", "2024", "12.3"].join(","),
  ].join("\r\n");
  globalThis.fetch = async (url) => {
    const value = String(url);
    if (value.includes("available_data")) {
      return { ok: true, json: async () => [{ IndicatorId: 108, AreaTypeId: 15 }] };
    }
    if (value.includes("area_types")) {
      return { ok: true, json: async () => [{ Id: 15, Name: "England" }] };
    }
    return { ok: true, text: async () => csv };
  };
  let clientRequested = false;
  const handler = createOhidIngestHandler({ getClient: () => { clientRequested = true; return null; } });
  const res = responseMock();
  try {
    await handler({ method: "GET", url: "/api/ohid-ingest?source_check=true", headers: {} }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.diagnostic_only, true);
    assert.equal(res.body.database_changed, false);
    assert.equal(res.body.sample.indicator_id, 108);
    assert.equal(clientRequested, false);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalVercelEnv === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = originalVercelEnv;
  }
});

test("GET indicator preview is Preview-only and performs no database writes", async () => {
  const originalFetch = globalThis.fetch;
  const originalVercelEnv = process.env.VERCEL_ENV;
  process.env.VERCEL_ENV = "preview";
  const headers = ["Indicator ID","Indicator Name","Parent Code","Parent Name","Area Code","Area Name","Area Type","Sex","Age","Category Type","Category","Time period","Value","Lower CI 95.0 limit","Upper CI 95.0 limit","Lower CI 99.8 limit","Upper CI 99.8 limit","Count","Denominator","Value note","Recent Trend","Compared to England value or percentiles","Compared to percentiles","Time period Sortable","New data","Compared to goal","Time period range"];
  const csv = [headers.join(","),["108","Example indicator","E92000001","England","E06000001","Example area","Upper tier local authorities (post 4/23)","Female","<75 yrs","","","2001","355.4","","","","","50","10000","","","","","2001","","",""].join(",")].join("\r\n");
  globalThis.fetch = async (url) => {
    const value = String(url);
    if (value.includes("available_data")) return { ok: true, json: async () => [{ IndicatorId: 108, AreaTypeId: 502 }] };
    if (value.includes("area_types")) return { ok: true, json: async () => [{ Id: 502, Name: "Upper tier local authorities (post 4/23)" }] };
    if (value.includes("sexes")) return { ok: true, json: async () => [{ Id: 1, Name: "Male" }, { Id: 2, Name: "Female" }, { Id: 4, Name: "Persons" }] };
    if (value.includes("ages")) return { ok: true, json: async () => [{ Id: 163, Name: "<75 yrs" }] };
    return { ok: true, text: async () => csv };
  };
  let clientRequested = false;
  const handler = createOhidIngestHandler({ getClient: () => { clientRequested = true; return null; } });
  const res = responseMock();
  try {
    await handler({ method: "GET", url: "/api/ohid-ingest?preview_indicator=true&indicator_id=108&child_area_type_id=502", headers: {} }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.diagnostic_only, true);
    assert.equal(res.body.database_changed, false);
    assert.equal(res.body.indicator_id, 108);
    assert.equal(res.body.child_area_type_id, 502);
    assert.equal(res.body.observation_rows, 1);
    assert.equal(clientRequested, false);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalVercelEnv === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = originalVercelEnv;
  }
});

test("rejects unsupported request methods", async () => {
  const handler = createOhidIngestHandler();
  const res = responseMock();
  await handler({ method: "PUT", headers: {} }, res);
  assert.equal(res.statusCode, 405);
});


test("parses Fingertips CSV including quoted commas and escaped quotes", () => {
  const csv = 'Name,Value,Note\r\n"Rate, all causes",12.5,"He said ""yes"""\r\n';
  assert.deepEqual(parseFingertipsCsv(csv), [
    ["Name", "Value", "Note"],
    ["Rate, all causes", "12.5", 'He said "yes"'],
  ]);
});


test("indicator import dry run transforms Fingertips CSV without writing to Supabase", async () => {
  const originalSecret = process.env.OHID_INGEST_SECRET;
  const originalFetch = globalThis.fetch;
  process.env.OHID_INGEST_SECRET = "test-secret";
  const headers = [
    "Indicator ID","Indicator Name","Parent Code","Parent Name","Area Code","Area Name","Area Type",
    "Sex","Age","Category Type","Category","Time period","Value","Lower CI 95.0 limit",
    "Upper CI 95.0 limit","Lower CI 99.8 limit","Upper CI 99.8 limit","Count","Denominator",
    "Value note","Recent Trend","Compared to England value or percentiles","Compared to percentiles",
    "Time period Sortable","New data","Compared to goal","Time period range"
  ];
  const csv = [
    headers.join(","),
    ["108","Example indicator","E92000001","England","E92000001","England","England","Male","<75 yrs","","","2001","577.2","570","584","565","589","100","20000","","","","","2001","","",""].join(","),
    ["108","Example indicator","E92000001","England","E06000001","Example area","Upper tier local authorities (post 4/23)","Female","<75 yrs","","","2001","355.4","350","360","345","365","50","10000","","","","","2001","","",""].join(","),
  ].join("\r\n");
  globalThis.fetch = async (url) => {
    const value = String(url);
    if (value.includes("available_data")) {
      return { ok: true, json: async () => [{ IndicatorId: 108, AreaTypeId: 502 }] };
    }
    if (value.includes("area_types")) {
      return { ok: true, json: async () => [
        { Id: 15, Name: "England" },
        { Id: 502, Name: "Upper tier local authorities (post 4/23)" }
      ] };
    }
    if (value.includes("sexes")) return { ok: true, json: async () => [{ Id: 1, Name: "Male" }, { Id: 2, Name: "Female" }, { Id: 4, Name: "Persons" }] };
    if (value.includes("ages")) return { ok: true, json: async () => [{ Id: 163, Name: "<75 yrs" }] };
    return { ok: true, text: async () => csv };
  };
  let clientRequested = false;
  const handler = createOhidIngestHandler({ getClient: () => { clientRequested = true; return null; } });
  const res = responseMock();
  try {
    await handler({
      method: "POST",
      headers: { authorization: "Bearer test-secret" },
      body: { action: "import_indicator", indicator_id: 108, child_area_type_id: 502 }
    }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.dry_run, true);
    assert.equal(res.body.database_changed, false);
    assert.equal(res.body.statistics_seen, 2);
    assert.equal(res.body.statistics_inserted, 2);
    assert.equal(res.body.geographies_seen, 2);
    assert.equal(clientRequested, false);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalSecret === undefined) delete process.env.OHID_INGEST_SECRET;
    else process.env.OHID_INGEST_SECRET = originalSecret;
  }
});


test("catalogue batch preview is resumable and performs no database writes", async () => {
  const originalSecret = process.env.OHID_INGEST_SECRET;
  const originalFetch = globalThis.fetch;
  process.env.OHID_INGEST_SECRET = "test-secret";
  const headers = [
    "Indicator ID","Indicator Name","Parent Code","Parent Name","Area Code","Area Name","Area Type",
    "Sex","Age","Category Type","Category","Time period","Value","Lower CI 95.0 limit",
    "Upper CI 95.0 limit","Lower CI 99.8 limit","Upper CI 99.8 limit","Count","Denominator",
    "Value note","Recent Trend","Compared to England value or percentiles","Compared to percentiles",
    "Time period Sortable","New data","Compared to goal","Time period range"
  ];
  const csv = [
    headers.join(","),
    ["108","Example indicator","E92000001","England","E06000001","Example area","Upper tier local authorities (post 4/23)","Female","<75 yrs","","","2001","355.4","350","360","345","365","50","10000","","","","","2001","","",""].join(","),
  ].join("\r\n");
  globalThis.fetch = async (url) => {
    const value = String(url);
    if (value.includes("available_data")) return {
      ok: true, json: async () => [
        { IndicatorId: 108, AreaTypeId: 502 },
        { IndicatorId: 108, AreaTypeId: 502 },
        { IndicatorId: 109, AreaTypeId: 502 },
      ]
    };
    if (value.includes("area_types")) return {
      ok: true, json: async () => [{ Id: 15, Name: "England" }, { Id: 502, Name: "Upper tier local authorities (post 4/23)" }]
    };
    return { ok: true, text: async () => csv };
  };
  let clientRequested = false;
  const handler = createOhidIngestHandler({ getClient: () => { clientRequested = true; return null; } });
  const res = responseMock();
  try {
    await handler({
      method: "POST",
      headers: { authorization: "Bearer test-secret" },
      body: { action: "import_catalogue_batch", offset: 0, limit: 1 }
    }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.dry_run, true);
    assert.equal(res.body.database_changed, false);
    assert.equal(res.body.catalogue_mappings, 2);
    assert.equal(res.body.completed_in_batch, 1);
    assert.equal(res.body.next_offset, 1);
    assert.equal(res.body.done, false);
    assert.equal(clientRequested, false);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalSecret === undefined) delete process.env.OHID_INGEST_SECRET;
    else process.env.OHID_INGEST_SECRET = originalSecret;
  }
});

test("catalogue batch rejects unsafe batch sizes", async () => {
  const originalSecret = process.env.OHID_INGEST_SECRET;
  process.env.OHID_INGEST_SECRET = "test-secret";
  const handler = createOhidIngestHandler();
  const res = responseMock();
  try {
    await handler({
      method: "POST",
      headers: { authorization: "Bearer test-secret" },
      body: { action: "import_catalogue_batch", offset: 0, limit: 101 }
    }, res);
    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /between 1 and 100/);
  } finally {
    if (originalSecret === undefined) delete process.env.OHID_INGEST_SECRET;
    else process.env.OHID_INGEST_SECRET = originalSecret;
  }
});


test("catalogue batch requests multiple indicators in one CSV download", async () => {
  const originalSecret=process.env.OHID_INGEST_SECRET, originalFetch=globalThis.fetch;
  process.env.OHID_INGEST_SECRET="test-secret";
  const headers=["Indicator ID","Indicator Name","Parent Code","Parent Name","Area Code","Area Name","Area Type","Sex","Age","Category Type","Category","Time period","Value","Lower CI 95.0 limit","Upper CI 95.0 limit","Lower CI 99.8 limit","Upper CI 99.8 limit","Count","Denominator","Value note","Recent Trend","Compared to England value or percentiles","Compared to percentiles","Time period Sortable","New data","Compared to goal","Time period range"];
  const row=(id,name,value)=>[String(id),name,"E92000001","England","E06000001","Example area","Upper tier local authorities (post 4/23)","Female","All ages","","","2024",String(value),"1","3","1","3","10","100","","","","","2024","","",""].join(",");
  const csv=[headers.join(","),row(108,"Indicator 108",2),row(109,"Indicator 109",3)].join("\r\n");
  let csvRequests=0, requestedUrl="";
  globalThis.fetch=async url=>{
    const value=String(url);
    if(value.includes("available_data")) return {ok:true,json:async()=>[{IndicatorId:108,AreaTypeId:502},{IndicatorId:109,AreaTypeId:502}]};
    if(value.includes("area_types")) return {ok:true,json:async()=>[{Id:15,Name:"England"},{Id:502,Name:"Upper tier local authorities (post 4/23)"}]};
    csvRequests++; requestedUrl=value;
    return {ok:true,text:async()=>csv};
  };
  const handler=createOhidIngestHandler({getClient:()=>null}),res=responseMock();
  try{
    await handler({method:"POST",headers:{authorization:"Bearer test-secret"},body:{action:"import_catalogue_batch",offset:0,limit:2}},res);
    assert.equal(res.statusCode,200);
    assert.equal(csvRequests,1);
    assert.match(requestedUrl,/indicator_ids=108%2C109/);
    assert.deepEqual(res.body.indicator_ids,[108,109]);
    assert.equal(res.body.statistics_inserted,2);
    assert.equal(res.body.completed_in_batch,2);
    assert.equal(res.body.done,true);
    assert.equal(res.body.database_changed,false);
  }finally{
    globalThis.fetch=originalFetch;
    if(originalSecret===undefined) delete process.env.OHID_INGEST_SECRET; else process.env.OHID_INGEST_SECRET=originalSecret;
  }
});


test("normalises OHID catalogue mappings uniquely and in stable order", () => {
  const mappings = normaliseFingertipsMappings([
    { IndicatorId: 9, AreaTypeId: 6 },
    { IndicatorId: 3, AreaTypeId: 6 },
    { IndicatorId: 9, AreaTypeId: 6 },
    { IndicatorId: 3, AreaTypeId: 2 },
    { IndicatorId: "invalid", AreaTypeId: 2 },
    { IndicatorId: 4, AreaTypeId: 0 },
  ]);
  assert.deepEqual(mappings, [
    { indicator_id: 3, child_area_type_id: 2, status: "pending" },
    { indicator_id: 3, child_area_type_id: 6, status: "pending" },
    { indicator_id: 9, child_area_type_id: 6, status: "pending" },
  ]);
});

test("rejects an invalid OHID available_data catalogue", () => {
  assert.throws(() => normaliseFingertipsMappings(null), /must be an array/);
});


test("streams Fingertips CSV across chunk boundaries and escaped quotes", async () => {
  const csv = 'Name,Value,Note\r\n"Rate, all causes",12.5,"He said ""yes"""\r\n';
  const bytes = Buffer.from(csv);
  async function* chunks() {
    yield bytes.subarray(0, 25);
    yield bytes.subarray(25, 39);
    yield bytes.subarray(39);
  }
  const rows = [];
  for await (const row of parseFingertipsCsvStream(chunks())) rows.push(row);
  assert.deepEqual(rows, [
    ["Name", "Value", "Note"],
    ["Rate, all causes", "12.5", 'He said "yes"'],
  ]);
});
