import test from "node:test";
import assert from "node:assert/strict";
import { serializeQuoteRequestsCsv } from "../src/lib/quoteCsv.js";

test("serializes quote requests and escapes CSV values", () => {
  const csv = serializeQuoteRequestsCsv([{
    created_at: "2025-01-02T03:04:05.000Z",
    full_name: 'Alex "A" Example',
    email: "alex@example.com",
    organisation: "Impact, North",
    job_title: "Director",
    service_required: "AI Strategy",
    team_size: 4,
    ai_experience: "Intermediate",
    preferred_date: null,
    preferred_time: null,
    budget_range: "£2,000-£5,000",
    additional_information: "Line one\nLine two",
    status: "New",
  }]);

  assert.match(csv, /"Alex ""A"" Example"/);
  assert.match(csv, /"Impact, North"/);
  assert.match(csv, /"Line one\nLine two"/);
});

test("neutralizes spreadsheet formula values in exported fields", () => {
  const csv = serializeQuoteRequestsCsv([{
    full_name: "=HYPERLINK(\"https://example.com\")",
    email: "person@example.com",
    service_required: "Other",
    status: "New",
  }]);

  assert.match(csv, /"'=HYPERLINK\(""https:\/\/example\.com""\)"/);
});
