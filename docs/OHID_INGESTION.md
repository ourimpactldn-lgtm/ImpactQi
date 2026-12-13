# OHID Fingertips ingestion

This endpoint receives normalised OHID Fingertips records from Power Automate and writes them to the dedicated health statistics tables. It does not expose the Supabase service-role key to Power Automate.

## Endpoint

POST `/api/ohid-ingest`

Authentication: `Authorization: Bearer <OHID_INGEST_SECRET>`

Required Vercel environment variables:

- `SUPABASE_URL` (or the existing `VITE_SUPABASE_URL`)
- `SUPABASE_SERVICE_ROLE_KEY`
- `OHID_INGEST_SECRET` (a new long random secret, separate from `RESEARCH_INGEST_SECRET`)

## Read-only source diagnostic

Before importing records, the existing endpoint can verify that Vercel can reach Fingertips and inspect one real CSV response. Send:

```json
{ "source_check": true }
```

Use the same POST URL and bearer authentication shown above. The response reports the available-data mapping count, a sample indicator/geography pair, the CSV column names, and a sample row. This diagnostic does not write to Supabase.

## Read-only indicator preview

To inspect one real indicator/geography combination before importing it, send:

```json
{
  "action": "preview_indicator",
  "indicator_id": 108,
  "child_area_type_id": 502
}
```

The endpoint verifies that the combination exists in Fingertips, downloads its CSV, parses the 27-column structure, and reports observation counts, unique geographies, periods, and sample rows. It does not write to Supabase.

The health-statistics natural key includes both source dimension IDs and their text labels. This is necessary because Fingertips CSV exports provide labels such as Sex and Age but do not provide the corresponding dimension IDs in each observation row.

## Request contract

Send JSON with up to 1,000 records in each array per request:

```json
{
  "scope": "england",
  "import_type": "statistics",
  "request_parameters": { "source": "Fingertips API", "area_type_id": 6 },
  "indicators": [
    { "ohid_indicator_id": 123, "indicator_name": "Example indicator" }
  ],
  "geographies": [
    { "area_code": "E06000001", "area_name": "Hartlepool", "area_type_id": 6 }
  ],
  "statistics": [
    {
      "ohid_indicator_id": 123,
      "area_code": "E06000001",
      "period": "2024",
      "period_sortable": 2024,
      "value": 12.4,
      "count": 100
    }
  ]
}
```

The endpoint resolves indicator and geography IDs, upserts observations, and records each run in `data_import_runs`. Repeated submissions update existing observations using the natural-key index rather than creating duplicates.

For a safe test, set `dry_run: true`. This validates the request and reports counts without writing to Supabase.

## Power Automate design

1. Recurrence trigger (start manually during testing; schedule only after validation).
2. HTTP GET to the Fingertips API for profiles and indicator metadata.
3. Select the initial indicator set and the relevant England geography type(s).
4. Retrieve data in manageable batches; do not assume all indicators support every geography.
5. Shape source fields into the JSON contract above.
6. HTTP POST to `https://YOUR-VERCEL-DOMAIN/api/ohid-ingest` with the bearer secret stored in a secure environment variable/secret, not in the flow definition or run-history outputs.
7. If the endpoint returns non-2xx, terminate as failed and retain the response for troubleshooting.
8. Start with one indicator and a small geography sample. Expand to all England only after counts and values reconcile against Fingertips.

Fingertips data endpoints may return CSV or JSON depending on the operation. Confirm the selected endpoint's response format before choosing the Power Automate parsing action. Do not parse CSV as JSON.

## Data quality and operational notes

- Use the official OHID indicator IDs and official geography codes.
- Preserve the original source record in `raw_data`.
- Store periods and sortable periods as supplied; do not invent missing periods.
- Keep suppressed or unavailable values distinct from numeric zero.
- Store the source update timestamp when supplied.
- The audit table records run status and record counts.


## Indicator import (guarded)

The `import_indicator` action fetches one validated indicator/geography CSV directly from Fingertips, maps the source columns into the health tables, deduplicates repeated observations, and writes an audit record.

First run it in dry-run mode (the default):

```json
{
  "action": "import_indicator",
  "indicator_id": 108,
  "child_area_type_id": 502
}
```

The dry run reports the rows and geographies it would process and does not connect to Supabase. Only after reviewing that output should a real import be explicitly enabled:

```json
{
  "action": "import_indicator",
  "indicator_id": 108,
  "child_area_type_id": 502,
  "confirm_import": true
}
```

The real import writes one indicator, its geographies, and its deduplicated statistics, and records the run in `data_import_runs`. The service-role key remains server-side. This action is deliberately limited to one indicator and one geography type per request; it is not an all-England bulk import.
