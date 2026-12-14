import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";

const PROFILE_FIELDS = "id,email,full_name,organization,bio,website,subscription_status,stripe_customer_id,stripe_subscription_id,subscription_plan,current_period_end,created_at,updated_at";

const styles = `
  .members-page { min-height: 100vh; box-sizing: border-box; padding: 150px 24px 80px; color: #F8FAFC; background: radial-gradient(circle at 15% 10%, rgba(37,99,235,.18), transparent 34%), #07111F; }
  .members-shell { width: min(1120px, 100%); margin: 0 auto; }
  .members-eyebrow { color: #93C5FD; font-size: 12px; font-weight: 800; letter-spacing: 1.8px; text-transform: uppercase; }
  .members-title { margin: 12px 0 16px; font-size: clamp(40px, 7vw, 68px); line-height: 1; letter-spacing: -2.8px; }
  .members-copy { max-width: 680px; color: #CBD5E1; font-size: 17px; line-height: 1.8; }
  .members-panel { margin: 36px 0 0; padding: clamp(24px, 5vw, 44px); border: 1px solid rgba(147,197,253,.16); border-radius: 28px; background: linear-gradient(145deg, rgba(15,23,42,.94), rgba(8,15,28,.94)); box-shadow: 0 28px 80px rgba(0,0,0,.32); }
  .members-form { display: grid; gap: 18px; max-width: 620px; margin-top: 28px; }
  .members-profile-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
  .members-field { display: grid; gap: 8px; color: #E2E8F0; font-size: 14px; font-weight: 700; }
  .members-input { width: 100%; box-sizing: border-box; padding: 15px 16px; border: 1px solid rgba(255,255,255,.12); border-radius: 13px; outline: none; background: rgba(255,255,255,.05); color: white; font: inherit; }
  .members-input:focus { border-color: #60A5FA; box-shadow: 0 0 0 3px rgba(96,165,250,.16); }
  .members-textarea { min-height: 110px; resize: vertical; }
  .members-button { border: 0; border-radius: 13px; padding: 15px 20px; color: white; font: inherit; font-weight: 800; background: linear-gradient(100deg,#2563EB,#60A5FA); cursor: pointer; }
  .members-button:disabled { opacity: .65; cursor: wait; }
  .members-secondary { color: #BFDBFE; border: 1px solid rgba(147,197,253,.25); border-radius: 12px; padding: 11px 15px; background: rgba(96,165,250,.08); cursor: pointer; font: inherit; font-weight: 700; }
  .members-error { margin: 0; color: #FCA5A5; font-size: 14px; line-height: 1.6; }
  .members-success { margin: 0; color: #86EFAC; font-size: 14px; line-height: 1.6; }
  .members-resource-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; margin-top: 28px; }
  .members-resource { padding: 24px; border: 1px solid rgba(255,255,255,.08); border-radius: 20px; background: rgba(255,255,255,.035); }
  .members-resource h3 { margin: 0 0 10px; font-size: 20px; }
  .members-resource p { margin: 0; color: #CBD5E1; line-height: 1.7; font-size: 14px; }
  .members-status { display: inline-flex; margin-top: 18px; padding: 7px 10px; border-radius: 999px; background: rgba(96,165,250,.12); color: #BFDBFE; font-size: 11px; font-weight: 800; letter-spacing: .8px; text-transform: uppercase; }
  .members-subscription-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; margin-top: 24px; }
  .members-plan { padding: 24px; border: 1px solid rgba(147,197,253,.16); border-radius: 20px; background: rgba(96,165,250,.055); }
  .members-plan h3 { margin: 0 0 8px; }
  .members-plan-price { margin: 0 0 16px; color: #BFDBFE; font-size: 28px; font-weight: 800; }
  .members-plan-copy { margin: 0 0 18px; color: #CBD5E1; line-height: 1.65; }
  .members-plan.is-selected { border-color: #60A5FA; background: rgba(96,165,250,.12); box-shadow: 0 0 0 1px rgba(96,165,250,.18); }
  .members-plan .members-button { width: 100%; }
  @media (max-width: 700px) { .members-page { padding: 120px 18px 56px; } .members-resource-grid, .members-profile-grid, .members-subscription-grid { grid-template-columns: 1fr; } }
`;

function safeReturnPath(value) {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//")
    ? value
    : "/members";
}

function getEmailConfirmationUrl(checkoutSessionId) {
  const origin = import.meta.env.DEV ? window.location.origin : "https://www.impactqi.online";
  const params = new URLSearchParams(window.location.search);
  const next = safeReturnPath(params.get("next"));
  const callback = new URL("/members", origin);
  callback.searchParams.set("auth", "confirmed");
  callback.searchParams.set("next", next);
  if (checkoutSessionId) callback.searchParams.set("checkout_session_id", checkoutSessionId);
  return callback.toString();
}

const resources = [
  { title: "Member updates", description: "Announcements and opportunities for the ImpactQi membership community.", status: "Coming soon" },
  { title: "Learning resources", description: "Practical guidance on responsible AI, automation and digital transformation.", status: "Coming soon" },
  { title: "Events and workshops", description: "Information about upcoming member sessions and workshops.", status: "Coming soon" },
];

export default function MembersPage({ onNavigate }) {
  const [view, setView] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("checkout") === "signup_success" && params.get("session_id")) return "loading";
    if (params.get("checkout") === "signup_cancelled") return "loading";
    if (params.get("mode") === "signup") return supabase ? "signup" : "error";
    return supabase ? "loading" : "error";
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(() => supabase ? "" : "Member sign-in and registration are currently unavailable.");
  const [messageType, setMessageType] = useState("error");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [pendingSignup, setPendingSignup] = useState({ email: "", fullName: "", sessionId: "", plan: "" });
  const [user, setUser] = useState(null);
  const [subscription, setSubscription] = useState({ status: "inactive", plan: "", customerId: "" });
  const [profileForm, setProfileForm] = useState({ full_name: "", organization: "", bio: "", website: "" });
  const [membershipOptions, setMembershipOptions] = useState({ loading: true, plans: {}, error: "" });
  const checkoutLinksRef = useRef(new Map());

  useEffect(() => {
    let active = true;
    fetch("/api/membership-plans")
      .then(async (response) => {
        if (!response.headers.get("content-type")?.includes("application/json")) {
          throw new Error("Membership pricing is unavailable from this server.");
        }
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Could not load membership options.");
        if (active) setMembershipOptions({ loading: false, plans: payload.plans || {}, error: payload.error || "" });
      })
      .catch((error) => {
        if (active) setMembershipOptions({ loading: false, plans: {}, error: error.message || "Could not load membership options." });
      });
    return () => { active = false; };
  }, []);

  const openMemberProfile = useCallback(async (activeUser, checkoutSessionId = "") => {
    if (!supabase) throw new Error("Member accounts are not configured. Please contact the ImpactQi team.");
    if (checkoutSessionId) {
      let checkoutLink = checkoutLinksRef.current.get(checkoutSessionId);
      if (!checkoutLink) {
        checkoutLink = (async () => {
          const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
          if (sessionError) throw sessionError;
          const accessToken = sessionData.session?.access_token;
          if (!accessToken) throw new Error("Please sign in again to link your membership payment.");

          const response = await fetch("/api/complete-member-signup", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({ sessionId: checkoutSessionId }),
          });
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error || "Could not link your membership payment.");
          return payload;
        })();
        checkoutLinksRef.current.set(checkoutSessionId, checkoutLink);
      }

      try {
        await checkoutLink;
      } catch (error) {
        checkoutLinksRef.current.delete(checkoutSessionId);
        throw error;
      }
    }

    const { data: existingProfile, error: loadError } = await supabase
      .from("member_profiles")
      .select(PROFILE_FIELDS)
      .eq("id", activeUser.id)
      .maybeSingle();
    if (loadError) throw loadError;

    let memberProfile = existingProfile;
    if (!memberProfile) {
      const { data: newProfile, error: createError } = await supabase
        .from("member_profiles")
        .insert({
          id: activeUser.id,
          email: activeUser.email,
          full_name: activeUser.user_metadata?.full_name || "",
        })
        .select(PROFILE_FIELDS)
        .single();
      if (createError) throw createError;
      memberProfile = newProfile;
    }

    setUser(activeUser);
    setProfileForm({
      full_name: memberProfile.full_name || "",
      organization: memberProfile.organization || "",
      bio: memberProfile.bio || "",
      website: memberProfile.website || "",
    });
    setSubscription({
      status: memberProfile.subscription_status || "inactive",
      plan: memberProfile.subscription_plan || "",
      customerId: memberProfile.stripe_customer_id || "",
    });
    setView(memberProfile.subscription_status === "active" ? "profile" : "subscription");
    setMessage("");
    if (memberProfile.subscription_status === "active") {
      const params = new URLSearchParams(window.location.search);
      const next = params.get("next");
      if (
        (params.get("checkout") === "success" ||
          params.get("checkout") === "signup_success" ||
          params.has("checkout_session_id")) &&
        next?.startsWith("/") &&
        !next.startsWith("//") &&
        next !== "/members"
      ) {
        window.setTimeout(() => window.location.assign(safeReturnPath(next)), 300);
      }
    }
  }, []);

  useEffect(() => {
    if (!supabase) return undefined;

    let mounted = true;
    const params = new URLSearchParams(window.location.search);
    const successSessionId = params.get("checkout") === "signup_success" ? params.get("session_id") : "";
    const callbackSessionId = params.get("checkout_session_id") || successSessionId || "";

    supabase.auth.getSession().then(async ({ data, error }) => {
      if (!mounted) return;
      if (error) {
        setMessage(error.message);
        setView("signin");
      } else if (data.session?.user) {
        openMemberProfile(data.session.user, callbackSessionId).catch((profileError) => {
          if (!mounted) return;
          setMessage(profileError.message || "Could not load your member profile.");
          setMessageType("error");
          setView("signin");
        });
      } else if (successSessionId) {
        try {
          const response = await fetch("/api/verify-member-signup-checkout", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sessionId: successSessionId }),
          });
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error || "Could not verify your membership payment.");
          if (!mounted) return;
          setPendingSignup({
            email: payload.email,
            fullName: payload.fullName,
            sessionId: successSessionId,
            plan: payload.plan,
          });
          setEmail(payload.email);
          setFullName(payload.fullName);
          setView("paid-signup");
          setMessage("Payment confirmed. Set a password to create your member account.");
          setMessageType("success");
        } catch (verificationError) {
          if (!mounted) return;
          setMessage(verificationError.message || "Could not verify your membership payment.");
          setMessageType("error");
          setView("signup");
        }
      } else if (params.get("checkout") === "signup_cancelled") {
        let draft = null;
        try {
          draft = JSON.parse(window.sessionStorage.getItem("impactqi-member-signup") || "null");
        } catch (storageError) {
          console.warn("Could not restore the pending member signup details:", storageError);
        }
        if (draft?.email && draft?.fullName) {
          setPendingSignup({ email: draft.email, fullName: draft.fullName, sessionId: "", plan: "" });
          setEmail(draft.email);
          setFullName(draft.fullName);
          setView("signup-plans");
        } else {
          setView("signup");
        }
        setMessage("Checkout was cancelled. Your account has not been created, and you can choose a plan whenever you are ready.");
        setMessageType("error");
      } else {
        if (params.get("auth") === "confirmed") {
          setMessage("Email confirmed. Sign in using the email and password you set after payment to finish activating your membership.");
          setMessageType("success");
        }
        setView(params.get("mode") === "signup" ? "signup" : "signin");
      }
    }).catch((sessionError) => {
      if (!mounted) return;
      setMessage(sessionError.message || "Could not check your member account.");
      setView("signin");
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, authSession) => {
      if (!mounted) return;
      if (event === "SIGNED_OUT" || !authSession) {
        setUser(null);
        setView("signin");
      } else if (event === "TOKEN_REFRESHED") {
        setUser(authSession.user);
      } else if (event === "SIGNED_IN" && authSession.user) {
        const callbackParams = new URLSearchParams(window.location.search);
        const sessionId = callbackParams.get("checkout_session_id") ||
          (callbackParams.get("checkout") === "signup_success" ? callbackParams.get("session_id") : "");
        openMemberProfile(authSession.user, sessionId).catch((profileError) => {
          setMessage(profileError.message || "Could not load your member profile.");
          setMessageType("error");
          setView("signin");
        });
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [openMemberProfile]);

  const handleSignUp = (event) => {
    event.preventDefault();
    setMessage("");
    setPassword("");
    if (!email.trim() || !fullName.trim()) {
      setMessage("Enter your name and email address to continue.");
      setMessageType("error");
      return;
    }
    const signupDraft = { email: email.trim().toLowerCase(), fullName: fullName.trim() };
    setPendingSignup({ ...signupDraft, sessionId: "", plan: "" });
    try {
      window.sessionStorage.setItem("impactqi-member-signup", JSON.stringify(signupDraft));
    } catch (storageError) {
      console.warn("Could not save the pending member signup details for Checkout return:", storageError);
    }
    setView("signup-plans");
  };

  const handlePaidSignUp = async (event) => {
    event.preventDefault();
    if (!pendingSignup.sessionId) {
      setMessage("Complete membership payment before creating your member account.");
      setMessageType("error");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      if (!supabase) throw new Error("Member accounts are not configured.");
      const { data, error } = await supabase.auth.signUp({
        email: pendingSignup.email,
        password,
        options: {
          data: { full_name: pendingSignup.fullName },
          emailRedirectTo: getEmailConfirmationUrl(pendingSignup.sessionId),
        },
      });
      if (error) throw error;

      setPassword("");
      if (!data.session) {
        setMessage("Payment confirmed. We’ve created your account and sent an email confirmation link. Confirm your email, then sign in here to activate your membership.");
        setMessageType("success");
        setView("signin");
        return;
      }

      await openMemberProfile(data.user, pendingSignup.sessionId);
      try {
        window.sessionStorage.removeItem("impactqi-member-signup");
      } catch (storageError) {
        console.warn("Could not clear the completed member signup details:", storageError);
      }
    } catch (error) {
      setMessage(error.message || "Could not create your paid member account.");
      setMessageType("error");
    } finally {
      setBusy(false);
    }
  };

  const handleSignIn = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      if (!supabase) throw new Error("Member accounts are not configured.");
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      setPassword("");
      const params = new URLSearchParams(window.location.search);
      const checkoutSessionId = params.get("checkout_session_id") ||
        (params.get("checkout") === "signup_success" ? params.get("session_id") : "");
      await openMemberProfile(data.user, checkoutSessionId);
    } catch (error) {
      setMessage(error.message || "Sign-in failed. Check your email and password.");
      setMessageType("error");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      if (!supabase || !user) throw new Error("Your session has expired. Please sign in again.");
      const { error } = await supabase
        .from("member_profiles")
        .update({
          full_name: profileForm.full_name.trim(),
          organization: profileForm.organization.trim(),
          bio: profileForm.bio.trim(),
          website: profileForm.website.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);
      if (error) throw error;
      setMessage("Your member profile has been saved.");
      setMessageType("success");
    } catch (error) {
      setMessage(error.message || "Could not save your profile.");
      setMessageType("error");
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    try {
      if (supabase) await supabase.auth.signOut();
    } catch {
      // Clear the visible account state even if the remote logout request fails.
    } finally {
      setUser(null);
      setPassword("");
      setMessage("");
      setView("signin");
    }
  };

  const startSubscription = async (plan) => {
    if (!supabase) return;
    setBusy(true);
    setMessage("");
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) throw new Error("Please sign in again to continue.");
      const params = new URLSearchParams(window.location.search);
      const next = safeReturnPath(params.get("next"));
      const response = await fetch("/api/create-checkout-session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ plan, next }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not start Checkout.");
      window.location.assign(payload.url);
    } catch (error) {
      setMessage(error.message || "Could not start subscription Checkout.");
      setMessageType("error");
    } finally {
      setBusy(false);
    }
  };

  const startSignupSubscription = async (plan) => {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/create-member-signup-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: pendingSignup.email,
          fullName: pendingSignup.fullName,
          plan,
          next: safeReturnPath(new URLSearchParams(window.location.search).get("next")),
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not start membership Checkout.");
      window.location.assign(payload.url);
    } catch (error) {
      setMessage(error.message || "Could not start membership Checkout.");
      setMessageType("error");
    } finally {
      setBusy(false);
    }
  };

  const openCustomerPortal = async () => {
    if (!supabase) return;
    setBusy(true);
    setMessage("");
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) throw new Error("Please sign in again.");
      const response = await fetch("/api/create-customer-portal-session", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not open subscription management.");
      window.location.assign(payload.url);
    } catch (error) {
      setMessage(error.message || "Could not open subscription management.");
      setMessageType("error");
    } finally {
      setBusy(false);
    }
  };

  const updateProfileField = (event) => {
    setProfileForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  return (
    <main className="members-page">
      <style>{styles}</style>
      <div className="members-shell">
        <p className="members-eyebrow">ImpactQi · Member area</p>
        <h1 className="members-title">A space for members.</h1>
        <p className="members-copy">
          Create your individual member account, build your profile and access member updates, learning resources and events.
        </p>

        {view === "loading" ? (
          <section className="members-panel" aria-live="polite">Checking your member account…</section>
        ) : view === "error" ? (
          <section className="members-panel">
            <p className="members-error" role="alert">{message}</p>
            <p className="members-copy" style={{ marginTop: 16, fontSize: 15 }}>
              To enable member accounts, configure <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in the project environment, then restart the development server or redeploy the site.
            </p>
          </section>
        ) : view === "subscription" || view === "signup-plans" ? (
          <section className="members-panel">
            <p className="members-eyebrow" style={{ margin: 0 }}>Membership subscription</p>
            <h2 style={{ margin: "10px 0 8px", fontSize: "30px" }}>
              {view === "signup-plans" ? "Choose your plan before creating an account" : "Choose your membership plan"}
            </h2>
            <p className="members-copy" style={{ fontSize: 15, marginBottom: 0 }}>
              {view === "signup-plans"
                ? "You will only set a password and create your member account after Stripe confirms payment."
                : "Your account is ready. Subscribe to unlock the member-only films, research and resources."}
            </p>
            <div className="members-subscription-grid">
              <article className="members-plan">
                <h3>Monthly membership</h3>
                <p className="members-plan-price">{membershipOptions.plans.monthly?.price || "Billed monthly"}</p>
                <p className="members-plan-copy">Flexible monthly access. Cancel or manage it through the Stripe customer portal.</p>
                <button type="button" className="members-button" onClick={() => view === "signup-plans" ? startSignupSubscription("monthly") : startSubscription("monthly")} disabled={busy || !membershipOptions.plans.monthly?.price}>
                  {busy ? "Opening Checkout…" : membershipOptions.plans.monthly?.price ? "Choose monthly" : "Unavailable"}
                </button>
              </article>
              <article className="members-plan">
                <h3>Annual membership</h3>
                <p className="members-plan-price">{membershipOptions.plans.annual?.price || "Billed annually"}</p>
                <p className="members-plan-copy">Best for ongoing access. Manage renewal or cancellation through the customer portal.</p>
                <button type="button" className="members-button" onClick={() => view === "signup-plans" ? startSignupSubscription("annual") : startSubscription("annual")} disabled={busy || !membershipOptions.plans.annual?.price}>
                  {busy ? "Opening Checkout…" : membershipOptions.plans.annual?.price ? "Choose annual" : "Unavailable"}
                </button>
              </article>
            </div>
            {!membershipOptions.loading && (!membershipOptions.plans.monthly?.price || !membershipOptions.plans.annual?.price) ? (
              <p className="members-error" role="status" style={{ marginTop: 18 }}>
                Membership checkout is not fully configured yet. Please contact ImpactQi while Stripe setup is completed.
              </p>
            ) : null}
            {membershipOptions.error ? <p className="members-error" role="alert" style={{ marginTop: 12 }}>{membershipOptions.error}</p> : null}
            {message ? <p className={messageType === "success" ? "members-success" : "members-error"} role="alert" style={{ marginTop: 18 }}>{message}</p> : null}
            {view === "signup-plans" ? (
              <button type="button" className="members-secondary" onClick={() => { setMessage(""); setView("signup"); }} style={{ marginTop: 22 }}>Back to details</button>
            ) : (
              <button type="button" className="members-secondary" onClick={handleSignOut} style={{ marginTop: 22 }}>Sign out</button>
            )}
          </section>
        ) : view === "profile" ? (
          <section className="members-panel">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
              <div>
                <p className="members-eyebrow" style={{ margin: 0 }}>Your member profile</p>
                <h2 style={{ margin: "10px 0 0", fontSize: "30px" }}>{profileForm.full_name || user?.email}</h2>
                <p style={{ color: "#94A3B8", margin: "8px 0 0" }}>{user?.email}</p>
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                {subscription.status === "active" && (
                  <button type="button" className="members-secondary" onClick={openCustomerPortal} disabled={busy}>
                    {busy ? "Opening…" : "Manage subscription"}
                  </button>
                )}
                <button type="button" className="members-secondary" onClick={handleSignOut}>Sign out</button>
              </div>
            </div>

            <form className="members-form" onSubmit={handleSaveProfile}>
              <div className="members-profile-grid">
                <label className="members-field">
                  Full name
                  <input className="members-input" name="full_name" autoComplete="name" maxLength={120} value={profileForm.full_name} onChange={updateProfileField} required />
                </label>
                <label className="members-field">
                  Organisation
                  <input className="members-input" name="organization" autoComplete="organization" maxLength={160} value={profileForm.organization} onChange={updateProfileField} />
                </label>
              </div>
              <label className="members-field">
                Website
                <input className="members-input" name="website" type="url" maxLength={300} placeholder="https://example.com" value={profileForm.website} onChange={updateProfileField} />
              </label>
              <label className="members-field">
                About you
                <textarea className="members-input members-textarea" name="bio" maxLength={1000} value={profileForm.bio} onChange={updateProfileField} placeholder="Share a short introduction or your interests." />
              </label>
              {message ? <p className={messageType === "success" ? "members-success" : "members-error"} role="status">{message}</p> : null}
              <button className="members-button" type="submit" disabled={busy}>{busy ? "Saving…" : "Save profile"}</button>
            </form>

            <div className="members-resource-grid">
              <article className="members-resource">
                <h3>Health Statistics Explorer</h3>
                <p>Explore population health indicators, local authority comparisons and demographic breakdowns from OHID Fingertips.</p>
                <button type="button" className="members-secondary" style={{ marginTop: 18 }} onClick={() => window.location.assign("/health-statistics")}>
                  Open Health Data →
                </button>
                <span className="members-status">Active member benefit</span>
              </article>
              {resources.map((resource) => (
                <article className="members-resource" key={resource.title}>
                  <h3>{resource.title}</h3>
                  <p>{resource.description}</p>
                  <span className="members-status">{resource.status}</span>
                </article>
              ))}
            </div>
          </section>
        ) : view === "paid-signup" ? (
          <section className="members-panel">
            <p className="members-eyebrow" style={{ margin: 0 }}>Payment confirmed</p>
            <h2 style={{ margin: "10px 0 0", fontSize: "30px" }}>Set your account password</h2>
            <p className="members-copy" style={{ marginBottom: 0, fontSize: 15 }}>
              Your payment is confirmed. Your Supabase member account will be created after you set a password.
            </p>
            <form className="members-form" onSubmit={handlePaidSignUp}>
              <label className="members-field">
                Email address
                <input className="members-input" type="email" value={pendingSignup.email} readOnly />
              </label>
              <label className="members-field">
                Password
                <input className="members-input" name="password" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required />
              </label>
              {message ? <p className={messageType === "success" ? "members-success" : "members-error"} role="alert">{message}</p> : null}
              <button className="members-button" type="submit" disabled={busy}>{busy ? "Creating account…" : "Create member account"}</button>
            </form>
            <p style={{ color: "#94A3B8", fontSize: 13, lineHeight: 1.6, margin: "20px 0 0" }}>
              Already have an account for this email?{" "}
              <button type="button" onClick={() => { setPassword(""); setMessage(""); setEmail(pendingSignup.email); setView("signin"); }} style={{ color: "#BFDBFE", background: "none", border: 0, cursor: "pointer", font: "inherit", fontWeight: 700 }}>
                Sign in to link your payment
              </button>
            </p>
          </section>
        ) : (
          <section className="members-panel">
            <p className="members-eyebrow" style={{ margin: 0 }}>Individual member access</p>
            <h2 style={{ margin: "10px 0 0", fontSize: "30px" }}>{view === "signup" ? "Start your membership" : "Sign in to continue"}</h2>
            <p className="members-copy" style={{ marginBottom: 0, fontSize: 15 }}>
              {view === "signup"
                ? "Enter your name and email, choose a membership plan and pay securely with Stripe. Your account is created only after payment."
                : "Sign in to access your member area. New to ImpactQi? Choose a plan and pay first; you will create your account after payment."}
            </p>
            <form className="members-form" onSubmit={view === "signup" ? handleSignUp : handleSignIn}>
              {view === "signup" ? (
                <label className="members-field">
                  Full name
                  <input className="members-input" name="full_name" autoComplete="name" maxLength={120} value={fullName} onChange={(event) => setFullName(event.target.value)} required />
                </label>
              ) : null}
              <label className="members-field">
                Email address
                <input className="members-input" name="email" type="email" autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} required />
              </label>
              {view === "signin" ? (
                <label className="members-field">
                  Password
                  <input className="members-input" name="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
                </label>
              ) : null}
              {message ? <p className={messageType === "success" ? "members-success" : "members-error"} role="alert">{message}</p> : null}
              <button className="members-button" type="submit" disabled={busy}>{busy ? "Please wait…" : view === "signup" ? "Continue to membership plans" : "Sign in securely"}</button>
            </form>
            <p style={{ color: "#94A3B8", fontSize: 13, lineHeight: 1.6, margin: "20px 0 0" }}>
              {view === "signup" ? "Already have an account?" : "New to the member community?"}{" "}
              <button type="button" onClick={() => { setMessage(""); setView(view === "signup" ? "signin" : "signup"); }} style={{ color: "#BFDBFE", background: "none", border: 0, cursor: "pointer", font: "inherit", fontWeight: 700 }}>
                {view === "signup" ? "Sign in" : "Create an account"}
              </button>
            </p>
          </section>
        )}

        <button type="button" onClick={() => onNavigate("home")} style={{ marginTop: 24, padding: 0, color: "#93C5FD", background: "none", border: 0, cursor: "pointer", font: "inherit" }}>
          ← Back to ImpactQi
        </button>
      </div>
    </main>
  );
}
