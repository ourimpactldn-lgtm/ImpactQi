import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

const panel = {
  background: "rgba(255,255,255,0.045)",
  border: "1px solid rgba(148,163,184,0.16)",
  borderRadius: 18,
  padding: 22,
};
const field = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px 14px",
  color: "#E2E8F0",
  background: "#0B1A2B",
  border: "1px solid rgba(148,163,184,0.28)",
  borderRadius: 10,
  fontSize: 14,
};
const button = {
  padding: "12px 16px",
  border: "1px solid rgba(96,165,250,0.35)",
  borderRadius: 10,
  background: "rgba(37,99,235,0.2)",
  color: "#DBEAFE",
  fontWeight: 700,
  cursor: "pointer",
};
const muted = { color: "#94A3B8", fontSize: 13, lineHeight: 1.6 };

function displayValue(value, unit) {
  if (value === null || value === undefined) return "Not available";
  const number = Number(value);
  if (!Number.isFinite(number)) return String(value);
  return `${number.toLocaleString("en-GB", { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ""}`;
}

async function getJson(url) {
  if (!supabase) throw new Error("Member access is unavailable. Please sign in through the membership page.");
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) throw new Error("Your member session has expired. Please sign in again.");
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });
  const payload = await response.json();
  if (response.status === 401 || response.status === 403) {
    window.location.replace(`/members?next=${encodeURIComponent("/health-statistics")}`);
    throw new Error("Active membership is required.");
  }
  if (!response.ok || !payload.ok) throw new Error(payload.error || "Request failed.");
  return payload;
}

export default function HealthStatisticsPage() {
  const [accessStatus, setAccessStatus] = useState("checking");
  const [indicators, setIndicators] = useState([]);
  const [selectedIndicator, setSelectedIndicator] = useState("");
  const [geographySearch, setGeographySearch] = useState("");
  const [geographies, setGeographies] = useState([]);
  const [selectedAreaCode, setSelectedAreaCode] = useState("");
  const [observations, setObservations] = useState([]);
  const [indicator, setIndicator] = useState(null);
  const [total, setTotal] = useState(0);
  const [nextOffset, setNextOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function verifyMembership() {
      if (!supabase) {
        window.location.replace(`/members?next=${encodeURIComponent("/health-statistics")}`);
        return;
      }
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      const user = sessionData.session?.user;
      if (!user) {
        window.location.replace(`/members?next=${encodeURIComponent("/health-statistics")}`);
        return;
      }
      const { data: profile, error: profileError } = await supabase
        .from("member_profiles")
        .select("subscription_status")
        .eq("id", user.id)
        .maybeSingle();
      if (profileError) throw profileError;
      if (profile?.subscription_status !== "active") {
        window.location.replace(`/members?next=${encodeURIComponent("/health-statistics")}`);
        return;
      }
      if (!cancelled) setAccessStatus("active");
    }
    verifyMembership().catch((err) => {
      if (!cancelled) setError(err.message || "Could not verify your membership.");
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (accessStatus !== "active") return;
    let cancelled = false;
    getJson("/api/ohid-ingest?resource=indicators")
      .then((result) => {
        if (cancelled) return;
        setIndicators(result.indicators || []);
        const preferred = (result.indicators || []).find((item) => Number(item.ohid_indicator_id) === 108);
        const firstWithData = (result.indicators || []).find((item) => Number(item.ohid_indicator_id) !== 93107);
        setSelectedIndicator(String((preferred || firstWithData || result.indicators?.[0])?.ohid_indicator_id || ""));
      })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [accessStatus]);

  async function searchGeographies(event) {
    event?.preventDefault();
    setError("");
    setSelectedAreaCode("");
    setObservations([]);
    try {
      const query = new URLSearchParams({ resource: "geographies", search: geographySearch.trim() });
      const result = await getJson(`/api/ohid-ingest?${query.toString()}`);
      setGeographies(result.geographies || []);
      if (!result.geographies?.length) setError("No matching geographies found. Try a broader search.");
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadObservations(offset = 0, append = false) {
    if (!selectedIndicator) return;
    setError("");
    if (append) setLoadingMore(true);
    else {
      setLoading(true);
      setObservations([]);
    }
    try {
      const query = new URLSearchParams({
        resource: "observations",
        indicator_id: selectedIndicator,
        limit: "50",
        offset: String(offset),
      });
      if (selectedAreaCode) query.set("area_code", selectedAreaCode);
      const result = await getJson(`/api/ohid-ingest?${query.toString()}`);
      setIndicator(result.indicator);
      setObservations((current) => append ? [...current, ...(result.observations || [])] : (result.observations || []));
      setTotal(result.total || 0);
      setNextOffset(result.next_offset || 0);
      setHasMore(Boolean(result.has_more));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    if (accessStatus === "active" && selectedIndicator) loadObservations(0, false);
    // A changed indicator or geography selection intentionally reloads the first page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessStatus, selectedIndicator, selectedAreaCode]);

  if (accessStatus !== "active") {
    return (
      <main style={{ width: "min(900px, calc(100% - 40px))", margin: "0 auto", padding: "150px 0 90px", color: "#F8FAFC" }}>
        <section style={panel}>
          <p style={{ color: "#60A5FA", fontWeight: 800, letterSpacing: 1.5, fontSize: 12, textTransform: "uppercase" }}>ImpactQi membership</p>
          <h1 style={{ fontSize: 32, margin: "10px 0" }}>Verifying member access</h1>
          <p style={muted}>{error || "Checking your active membership…"}</p>
          {error && <a href="/members?next=%2Fhealth-statistics" style={{ color: "#93C5FD" }}>Continue to member sign in</a>}
        </section>
      </main>
    );
  }

  return (
    <main style={{ width: "min(1240px, calc(100% - 40px))", margin: "0 auto", padding: "54px 0 90px", color: "#F8FAFC" }}>
      <header style={{ marginBottom: 30 }}>
        <p style={{ color: "#60A5FA", fontWeight: 800, letterSpacing: 1.5, fontSize: 12, textTransform: "uppercase" }}>ImpactQi · Population health intelligence</p>
        <h1 style={{ fontSize: 42, lineHeight: 1.12, margin: "10px 0 14px", letterSpacing: -1.5 }}>Health Statistics Explorer</h1>
        <p style={{ ...muted, maxWidth: 760, fontSize: 15 }}>
          Explore the OHID Fingertips observations currently held in the ImpactQi database. Filter by indicator and geography, then review the available periods and demographic breakdowns.
        </p>
      </header>

      <section style={{ ...panel, display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 18, marginBottom: 22 }}>
        <label style={{ display: "grid", gap: 8, color: "#CBD5E1", fontSize: 13, fontWeight: 700 }}>
          Health indicator
          <select value={selectedIndicator} onChange={(event) => setSelectedIndicator(event.target.value)} style={field}>
            <option value="">Select an indicator</option>
            {indicators.map((item) => <option key={item.ohid_indicator_id} value={item.ohid_indicator_id}>{item.indicator_name}</option>)}
          </select>
        </label>
        <form onSubmit={searchGeographies} style={{ display: "grid", gap: 8 }}>
          <label htmlFor="health-geography-search" style={{ color: "#CBD5E1", fontSize: 13, fontWeight: 700 }}>Find a geography</label>
          <div style={{ display: "flex", gap: 8 }}>
            <input id="health-geography-search" value={geographySearch} onChange={(event) => setGeographySearch(event.target.value)} placeholder="e.g. Lambeth, England" style={field} />
            <button type="submit" style={button}>Search</button>
          </div>
        </form>
        <label style={{ display: "grid", gap: 8, color: "#CBD5E1", fontSize: 13, fontWeight: 700 }}>
          Geography
          <select value={selectedAreaCode} onChange={(event) => setSelectedAreaCode(event.target.value)} style={field}>
            <option value="">All available geographies</option>
            {geographies.map((item) => <option key={item.area_code} value={item.area_code}>{item.area_name} · {item.area_type_name || item.area_code}</option>)}
          </select>
        </label>
      </section>

      {error && <p role="alert" style={{ color: "#FCA5A5", margin: "0 0 18px" }}>{error}</p>}

      <section style={panel}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap", marginBottom: 18 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 21 }}>{indicator?.indicator_name || "Loading health indicators…"}</h2>
            <p style={{ ...muted, margin: "6px 0 0" }}>{indicator?.unit_label ? `Unit: ${indicator.unit_label} · ` : ""}{total.toLocaleString("en-GB")} observations found</p>
          </div>
          {indicator?.source_url && <a href={indicator.source_url} target="_blank" rel="noreferrer" style={{ color: "#93C5FD", fontSize: 13 }}>Source: OHID Fingertips ↗</a>}
        </div>

        {loading ? <p style={muted}>Loading observations…</p> : observations.length === 0 ? (
          <p style={muted}>No observations are available for this selection. Choose another indicator or geography.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 760, fontSize: 13 }}>
              <thead>
                <tr style={{ color: "#93C5FD", textAlign: "left", borderBottom: "1px solid rgba(148,163,184,0.25)" }}>
                  {["Geography","Period","Sex","Age","Category","Value","95% confidence interval","Benchmark"].map((heading) => <th key={heading} style={{ padding: "12px 10px", whiteSpace: "nowrap" }}>{heading}</th>)}
                </tr>
              </thead>
              <tbody>
                {observations.map((row) => {
                  const geography = row.health_geographies || {};
                  const interval = row.lower_ci_95 !== null && row.upper_ci_95 !== null ? `${displayValue(row.lower_ci_95)}–${displayValue(row.upper_ci_95)}` : "—";
                  return (
                    <tr key={row.id} style={{ borderBottom: "1px solid rgba(148,163,184,0.12)", color: "#E2E8F0" }}>
                      <td style={{ padding: "12px 10px" }}>{geography.area_name || geography.area_code || "—"}<div style={{ ...muted, fontSize: 11 }}>{geography.area_type_name || ""}</div></td>
                      <td style={{ padding: "12px 10px", whiteSpace: "nowrap" }}>{row.period || "—"}</td>
                      <td style={{ padding: "12px 10px" }}>{row.sex || "—"}</td>
                      <td style={{ padding: "12px 10px" }}>{row.age_group || "—"}</td>
                      <td style={{ padding: "12px 10px" }}>{row.category || row.category_type || "—"}</td>
                      <td style={{ padding: "12px 10px", fontWeight: 700 }}>{row.value === null ? (row.value_note || "Suppressed / unavailable") : displayValue(row.value, indicator?.unit_label)}</td>
                      <td style={{ padding: "12px 10px", whiteSpace: "nowrap" }}>{interval}</td>
                      <td style={{ padding: "12px 10px" }}>{row.compared_to_england || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginTop: 18, flexWrap: "wrap" }}>
          <span style={muted}>Showing {observations.length.toLocaleString("en-GB")} of {total.toLocaleString("en-GB")}</span>
          <button type="button" style={button} disabled={!hasMore || loadingMore} onClick={() => loadObservations(nextOffset, true)}>
            {loadingMore ? "Loading…" : hasMore ? "Load more observations" : "All observations loaded"}
          </button>
        </div>
      </section>
      <p style={{ ...muted, marginTop: 18 }}>Data source: Office for Health Improvement and Disparities (OHID) Fingertips. Null values are shown with their source note; they are not treated as zero.</p>
    </main>
  );
}
