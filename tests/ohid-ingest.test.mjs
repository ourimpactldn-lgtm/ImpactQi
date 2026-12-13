import test from "node:test";
import assert from "node:assert/strict";
import { validateOhidPayload, createOhidIngestHandler, parseFingertipsCsv } from "../api/ohid-ingest.js";

function responseMock() {
  return {
    statusCode: 0,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; },
    setHeader() {},
  };
}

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
  assert.throws(() => validateOhidPayload({ indicators: [{ Id: "abc", Name: "Test" }] }), /integer/);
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

test("only accepts POST requests", async () => {
  const handler = createOhidIngestHandler();
  const res = responseMock();
  await handler({ method: "GET", headers: {} }, res);
  assert.equal(res.statusCode, 405);
});


test("parses Fingertips CSV including quoted commas and escaped quotes", () => {
  const csv = 'Name,Value,Note\\r\\n"Rate, all causes",12.5,"He said ""yes"""\\r\\n';
  assert.deepEqual(parseFingertipsCsv(csv), [
    ["Name", "Value", "Note"],
    ["Rate, all causes", "12.5", 'He said "yes"'],
  ]);
});
