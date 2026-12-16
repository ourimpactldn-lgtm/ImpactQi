# OHID Fingertips ingestion

This endpoint receives normalised OHID Fingertips records from trusted server-side ingestion clients and writes them to the dedicated health statistics tables. It does not expose the Supabase service-role key to Power Automate.

## Endpoint

POST `/api/ohid-ingest`

Authentication: `Authorization: Bearer <OHID_INGEST_SECRET>`

Required Vercel environment variables:

- `SUPABASE_URL` (or the existing `VITE_SUPABASE_URL`)
- `SUPABASE_SERVICE_ROLE_KEY`
- `OHID_INGEST_SECRET` (a new long random secret, separate from `RESEARCH_INGEST_SECRET`)

## Read-only health statistics API

The same Vercel function also serves a membership-protected, read-only view of the curated OHID data. It validates the Supabase access token and requires an active member profile before querying with the server-side service-role client. It returns only selected indicator, geography and observation fields; it never returns raw source JSON or import audit records.

- `GET /api/ohid-ingest?resource=indicators` returns the imported indicator catalogue.
- `GET /api/ohid-ingest?resource=geographies&search=Lambeth` returns up to 30 matching geography names.
- `GET /api/ohid-ingest?resource=observations&indicator_id=108` returns up to 50 observations for an indicator.
- Add `area_code=...` to restrict observations to one geography.
- Add `limit=...` (maximum 100) and `offset=...` for pagination.

Responses use private, no-store caching. The website's Health Data page uses these read-only routes; it does not connect directly to the restricted health tables from the browser.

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

The endpoint verifies that the combination exists in Fingertips, streams its CSV through the 27-column parser, and reports observation counts, unique geographies, periods, and sample rows. It does not write to Supabase.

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

The `import_indicator` action fetches one validated indicator/geography CSV directly from Fingertips, streams and parses it incrementally, and upserts observations in bounded batches of 500 rows. It does not buffer the complete CSV in memory.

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


## Grouped catalogue batch import (guarded)

The import_catalogue_batch action groups mappings by child geography type and requests multiple indicator IDs in a single Fingertips CSV download (maximum 100 IDs per request). Each request handles one geography type only, because the API requires one child_area_type_id per download.

Start with a read-only preview:

```json
{
  "action": "import_catalogue_batch",
  "offset": 0,
  "limit": 5
}
```

Review indicator_ids, child_area_type_id, row counts and sample observations. The response includes next_offset. Continue with that offset to preview subsequent groups. The batch limit can be between 1 and 100; keep it small initially because CSV size varies by indicator and geography.

Only after reviewing the preview should a batch be written:

```json
{
  "action": "import_catalogue_batch",
  "offset": 0,
  "limit": 5,
  "confirm_import": true
}
```

After a successful import, use the returned next_offset for the next request. Stop when done is true. Each successful batch creates one audit row and upserts its indicators, geographies and statistics. Re-running a completed offset is safe with respect to the observation natural key; it updates matching observations rather than creating duplicate observations.

Do not run the entire catalogue in one request. The batch is deliberately resumable, and the first live batch should be reconciled against Fingertips before increasing the batch size or scheduling unattended imports.


## Resumable catalogue importer (replacement for offset batches)

The resumable workflow uses `public.ohid_import_mappings` as a durable ledger keyed by the unique pair `indicator_id + child_area_type_id`. The ledger has four states: pending, running, completed and failed. Existing successful audit records are used to seed known completed mappings; partial, failed and cancelled runs are not treated as complete.

All actions below use the existing authenticated POST endpoint and `OHID_INGEST_SECRET`.

### 1. Synchronise the current source catalogue

```json
{ "action": "sync_catalogue" }
```

This fetches Fingertips `available_data`, deduplicates indicator/geography pairs and inserts new pending ledger rows. Existing ledger statuses are preserved. It does not download observation CSVs or change health statistics.

### 2. Inspect progress

```json
{ "action": "catalogue_progress" }
```

Returns total, pending, running, completed and failed mapping counts.

### 3. Preview the next pending mapping (read-only)

```json
{ "action": "import_next_mapping" }
```

This previews one mapping without claiming it or writing database records.

### 4. Import exactly one mapping

Only after reviewing the preview, explicitly confirm one mapping:

```json
{ "action": "import_next_mapping", "confirm_import": true }
```

The database claim function uses row locking with `SKIP LOCKED`, so concurrent workers cannot claim the same mapping. Claims have a five-minute lease; an interrupted run becomes eligible for recovery after the lease expires. A successful mapping is marked completed only after the observation import and audit record complete. Failed imports are recorded and can be retried.

### 5. Retry failed mappings

```json
{ "action": "retry_failed_mappings" }
```

This resets failed ledger rows to pending. It does not start an import.

### Duplicate protection and limits

- The existing `health_statistics_observation_unique` index is retained. It uses `NULLS NOT DISTINCT` across the full natural key, so nullable demographic dimensions cannot create duplicate rows.
- The importer requests one indicator and one child geography type at a time. It streams the CSV and writes in batches of 500 observations, rather than buffering the old five-indicator, approximately 95 MB response in memory.
- A mapping interrupted after observations were upserted but before its ledger state is completed may be retried. The natural-key upsert updates those same observations instead of creating duplicates.
- The old `import_catalogue_batch` offset workflow is retained temporarily for backwards compatibility but must not be used for the national completion run.
- No national import is scheduled or automatically started. Power Automate must remain off until the one-mapping workflow has been reviewed and its runtime tested.