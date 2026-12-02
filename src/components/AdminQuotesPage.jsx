import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import {
  deleteQuoteRequest,
  getQuoteRequests,
  isQuoteAdmin,
  updateQuoteRequestStatus,
} from "../lib/quoteRequests";
import { downloadQuoteRequestsCsv } from "../lib/quoteCsv";

const STATUSES = ["New", "Consultation Scheduled", "Proposal Sent", "Won", "Lost"];

function friendlyDate(value) {
  return value ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "Not provided";
}

export default function AdminQuotesPage() {
  const [user, setUser] = useState(null);
  const [access, setAccess] = useState(() => supabase ? "loading" : "unavailable");
  const [requests, setRequests] = useState(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busyId, setBusyId] = useState("");
  const [pageError, setPageError] = useState("");

  useEffect(() => {
    if (!supabase) {
      return undefined;
    }

    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setPageError(`Unable to check your sign-in. ${error.message}`);
        setAccess("signed-out");
        return;
      }
      setUser(data.session?.user ?? null);
      setAccess(data.session?.user ? "checking" : "signed-out");
    });
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setPageError("");
      setRequests(null);
      setUser(session?.user ?? null);
      setAccess(session?.user ? "checking" : "signed-out");
    });
    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user || access !== "checking") return undefined;
    let active = true;
    isQuoteAdmin(user.id)
      .then((allowed) => {
        if (active) setAccess(allowed ? "allowed" : "denied");
      })
      .catch((error) => {
        if (active) {
          setPageError(error.message);
          setAccess("denied");
        }
      });
    return () => { active = false; };
  }, [access, user]);

  useEffect(() => {
    if (access !== "allowed") return undefined;
    let active = true;
    getQuoteRequests()
      .then((data) => { if (active) setRequests(data); })
      .catch((error) => {
        if (active) {
          setPageError(error.message);
          setRequests([]);
        }
      });
    return () => { active = false; };
  }, [access]);

  const filteredRequests = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return (requests ?? []).filter((request) => {
      const matchesStatus = statusFilter === "All statuses" || request.status === statusFilter;
      const searchable = [
        request.full_name,
        request.email,
        request.organisation,
        request.job_title,
        request.service_required,
        request.additional_information,
      ].filter(Boolean).join(" ").toLowerCase();
      return matchesStatus && (!normalizedQuery || searchable.includes(normalizedQuery));
    });
  }, [query, requests, statusFilter]);

  const kpis = useMemo(() => {
    const requestList = requests ?? [];
    const total = requestList.length;
    return {
      total,
      newCount: requestList.filter((request) => request.status === "New").length,
      scheduled: requestList.filter((request) => request.status === "Consultation Scheduled").length,
      conversion: total ? Math.round((requestList.filter((request) => request.status === "Won").length / total) * 100) : 0,
    };
  }, [requests]);

  const signIn = async (event) => {
    event.preventDefault();
    if (!supabase) return;
    setBusyId("sign-in");
    setPageError("");
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) setPageError(`Unable to sign in. ${error.message}`);
    } catch (error) {
      setPageError(`Unable to sign in. ${error instanceof Error ? error.message : "Please try again."}`);
    } finally {
      setBusyId("");
    }
  };

  const signOut = async () => {
    if (!supabase) return;
    try {
      const { error } = await supabase.auth.signOut();
      if (error) setPageError(`Unable to sign out. ${error.message}`);
    } catch (error) {
      setPageError(`Unable to sign out. ${error instanceof Error ? error.message : "Please try again."}`);
    }
  };

  const changeStatus = async (request, status) => {
    setBusyId(request.id);
    setPageError("");
    try {
      await updateQuoteRequestStatus(request.id, status);
      setRequests((current) => (current ?? []).map((item) => item.id === request.id ? { ...item, status } : item));
    } catch (error) {
      setPageError(error.message);
    } finally {
      setBusyId("");
    }
  };

  const removeRequest = async (request) => {
    if (!window.confirm(`Delete the enquiry from ${request.full_name}? This cannot be undone.`)) return;
    setBusyId(request.id);
    setPageError("");
    try {
      await deleteQuoteRequest(request.id);
      setRequests((current) => (current ?? []).filter((item) => item.id !== request.id));
    } catch (error) {
      setPageError(error.message);
    } finally {
      setBusyId("");
    }
  };

  if (access === "loading" || access === "checking") {
    return <main className="quote-page"><div className="quote-page-shell"><p className="quote-eyebrow">Secure access</p><h1>Checking dashboard access</h1><p className="quote-intro">Please wait while we verify your account.</p></div></main>;
  }

  if (access === "unavailable") {
    return <main className="quote-page"><div className="quote-page-shell"><p className="quote-eyebrow">Admin dashboard</p><h1>Dashboard unavailable</h1><p className="quote-intro">Supabase is not configured. Please contact the site administrator.</p></div></main>;
  }

  if (access === "signed-out") {
    return (
      <main className="quote-page">
        <div className="quote-page-shell">
          <p className="quote-eyebrow">Secure access</p>
          <h1 className="text-balance">Quote request dashboard</h1>
          <p className="quote-intro">Sign in with an authorised ImpactQi account to manage enquiries.</p>
          <section className="quote-panel admin-login-panel">
            <form className="quote-form admin-login-form" onSubmit={signIn}>
              <label className="quote-field"><span>Email address</span><input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
              <label className="quote-field"><span>Password</span><input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
              {pageError && <p className="quote-error" role="alert">{pageError}</p>}
              <button className="quote-submit" type="submit" disabled={busyId === "sign-in"}>{busyId === "sign-in" ? "Signing in..." : "Sign in"}</button>
            </form>
          </section>
        </div>
      </main>
    );
  }

  if (access === "denied") {
    return (
      <main className="quote-page">
        <div className="quote-page-shell">
          <p className="quote-eyebrow">Access restricted</p>
          <h1 className="text-balance">This account is not authorised</h1>
          <p className="quote-intro">Your account is signed in, but it does not have permission to view quote enquiries.</p>
          {pageError && <p className="quote-error" role="alert">{pageError}</p>}
          <button className="quote-secondary-button" type="button" onClick={signOut}>Sign out</button>
        </div>
      </main>
    );
  }

  return (
    <main className="quote-page admin-page">
      <div className="quote-page-shell">
        <div className="admin-heading">
          <div>
            <p className="quote-eyebrow">ImpactQi</p>
            <h1 className="text-balance">Quote enquiries</h1>
            <p className="quote-intro">Review incoming requests and keep each conversation moving.</p>
          </div>
          <button className="quote-secondary-button" type="button" onClick={signOut}>Sign out</button>
        </div>
        {pageError && <p className="quote-error admin-alert" role="alert">{pageError}</p>}
        <div className="admin-kpis" aria-label="Enquiry summary">
          <article><span>Total enquiries</span><strong>{kpis.total}</strong></article>
          <article><span>New enquiries</span><strong>{kpis.newCount}</strong></article>
          <article><span>Consultations scheduled</span><strong>{kpis.scheduled}</strong></article>
          <article><span>Conversion rate</span><strong>{kpis.conversion}%</strong></article>
        </div>
        <section className="quote-panel admin-list-panel">
          <div className="admin-list-toolbar">
            <div>
              <h2>All enquiries</h2>
              <p>{filteredRequests.length} {filteredRequests.length === 1 ? "enquiry" : "enquiries"}</p>
            </div>
            <button className="quote-secondary-button" type="button" onClick={() => downloadQuoteRequestsCsv(filteredRequests)} disabled={!filteredRequests.length}>
              Export CSV
            </button>
          </div>
          <div className="admin-filters">
            <label className="quote-field"><span>Search enquiries</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, email, organisation..." /></label>
            <label className="quote-field"><span>Filter by status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>All statuses</option>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label>
          </div>
          {requests === null ? <p className="admin-empty">Loading enquiries...</p> : filteredRequests.length === 0 ? (
            <p className="admin-empty">{requests.length ? "No enquiries match these filters." : "No quote requests have been received yet."}</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead><tr><th>Enquiry</th><th>Service</th><th>Received</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {filteredRequests.map((request) => (
                    <tr key={request.id}>
                      <td>
                        <strong>{request.full_name}</strong>
                        <a href={`mailto:${encodeURIComponent(request.email)}`}>{request.email}</a>
                        <span>{[request.organisation, request.job_title].filter(Boolean).join(" · ") || "No organisation details"}</span>
                        <details className="admin-details">
                          <summary>View full enquiry</summary>
                          <dl>
                            <dt>Organisation</dt><dd>{request.organisation || "Not provided"}</dd>
                            <dt>Job title</dt><dd>{request.job_title || "Not provided"}</dd>
                            <dt>Team size</dt><dd>{request.team_size ?? "Not provided"}</dd>
                            <dt>AI experience</dt><dd>{request.ai_experience || "Not provided"}</dd>
                            <dt>Preferred date</dt><dd>{request.preferred_date || "Not provided"}</dd>
                            <dt>Preferred time</dt><dd>{request.preferred_time || "Not provided"}</dd>
                            <dt>Budget</dt><dd>{request.budget_range || "Not provided"}</dd>
                            <dt>Additional information</dt><dd>{request.additional_information || "Not provided"}</dd>
                          </dl>
                        </details>
                      </td>
                      <td>{request.service_required || "Service not specified"}<span>{request.ai_experience || "Experience not provided"}{request.team_size ? ` · Team of ${request.team_size}` : ""}</span></td>
                      <td>{friendlyDate(request.created_at)}<span>{request.budget_range || "Budget not provided"}</span></td>
                      <td>
                        <label className="admin-status-label">
                          <span className="sr-only">Status for {request.full_name}</span>
                          <select value={request.status} disabled={busyId === request.id} onChange={(event) => changeStatus(request, event.target.value)}>
                            {STATUSES.map((status) => <option key={status}>{status}</option>)}
                          </select>
                        </label>
                      </td>
                      <td><button className="admin-delete-button" type="button" disabled={busyId === request.id} onClick={() => removeRequest(request)}>Delete</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
