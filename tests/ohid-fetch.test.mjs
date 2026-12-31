import test from "node:test";
import assert from "node:assert/strict";
import { fetchFingertips } from "../api/ohid-ingest.js";

test("retries a transient 500 response and returns the successful response", async () => {
  let calls = 0;
  const response = await fetchFingertips("https://fingertips.phe.org.uk/test", {
    maxAttempts: 3,
    baseDelayMs: 0,
    sleep: async () => {},
    fetchImpl: async () => {
      calls += 1;
      return calls === 1
        ? new Response("temporary failure", { status: 500 })
        : new Response("csv,data", { status: 200 });
    },
  });
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "csv,data");
  assert.equal(calls, 2);
});

test("honours Retry-After on a retryable response", async () => {
  const delays = [];
  let calls = 0;
  const response = await fetchFingertips("https://fingertips.phe.org.uk/test", {
    maxAttempts: 2,
    baseDelayMs: 0,
    sleep: async (ms) => delays.push(ms),
    fetchImpl: async () => {
      calls += 1;
      return calls === 1
        ? new Response("busy", { status: 503, headers: { "Retry-After": "2" } })
        : new Response("ok", { status: 200 });
    },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(delays, [2000]);
});

test("stops after the configured number of attempts", async () => {
  let calls = 0;
  await assert.rejects(
    fetchFingertips("https://fingertips.phe.org.uk/test", {
      maxAttempts: 3,
      baseDelayMs: 0,
      sleep: async () => {},
      fetchImpl: async () => {
        calls += 1;
        return new Response("upstream unavailable", { status: 502 });
      },
    }),
    /HTTP 502 after 3 attempts/
  );
  assert.equal(calls, 3);
});

test("retries a network exception", async () => {
  let calls = 0;
  const response = await fetchFingertips("https://fingertips.phe.org.uk/test", {
    maxAttempts: 2,
    baseDelayMs: 0,
    sleep: async () => {},
    fetchImpl: async () => {
      calls += 1;
      if (calls === 1) throw new Error("socket reset");
      return new Response("ok", { status: 200 });
    },
  });
  assert.equal(response.status, 200);
  assert.equal(calls, 2);
});
