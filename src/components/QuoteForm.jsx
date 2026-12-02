import { useRef, useState } from "react";
import { submitQuoteRequest } from "../lib/quoteRequests";
import SuccessMessage from "./SuccessMessage";

const services = [
  "AI Training",
  "AI Strategy",
  "Process Automation",
  "Copilot Studio Development",
  "Research & Evaluation",
  "Other",
];
const experiences = ["Beginner", "Intermediate", "Advanced"];
const budgetRanges = ["Under £500", "£500–£2,000", "£2,000–£5,000", "£5,000+"];
const times = ["Morning (09:00-12:00)", "Afternoon (12:00-17:00)", "Flexible"];

function localDateString() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function Field({ label, children, required = false, className = "" }) {
  return (
    <label className={`quote-field ${className}`}>
      <span>{label}{required && <span aria-hidden="true"> *</span>}</span>
      {children}
    </label>
  );
}

export default function QuoteForm({ onSubmitted, isTrainingConsultation = false, serviceRequired = "" }) {
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const isSubmitting = useRef(false);

  const submit = async (event) => {
    event.preventDefault();
    if (isSubmitting.current) return;
    const form = event.currentTarget;
    if (!form.reportValidity()) return;

    isSubmitting.current = true;
    setBusy(true);
    setErrorMessage("");
    const data = new FormData(form);
    const teamSizeValue = String(data.get("team_size") || "").trim();

    try {
      await submitQuoteRequest({
        full_name: String(data.get("full_name") || "").trim(),
        email: String(data.get("email") || "").trim(),
        organisation: String(data.get("organisation") || "").trim() || null,
        job_title: String(data.get("job_title") || "").trim() || null,
        service_required: serviceRequired || String(data.get("service_required") || "") || null,
        team_size: teamSizeValue ? Number(teamSizeValue) : null,
        ai_experience: String(data.get("ai_experience") || "") || null,
        preferred_date: String(data.get("preferred_date") || "") || null,
        preferred_time: String(data.get("preferred_time") || "") || null,
        budget_range: String(data.get("budget_range") || "") || null,
        additional_information: String(data.get("additional_information") || "").trim() || null,
      });
      setSuccess(true);
      window.setTimeout(onSubmitted, 1600);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Something went wrong. Please try again.");
      isSubmitting.current = false;
      setBusy(false);
    }
  };

  if (success) return <SuccessMessage isTrainingConsultation={isTrainingConsultation} />;

  return (
    <form className="quote-form" onSubmit={submit} noValidate>
      <p className="quote-form-reassurance">
        {isTrainingConsultation
          ? "Just your name and email are needed to start. Add anything else only if it is helpful."
          : "Just your name and email are needed to start. The rest can be talked through together."}
      </p>
      <div className="quote-form-grid">
        <Field label="Full name" required>
          <input name="full_name" type="text" autoComplete="name" maxLength="160" required />
        </Field>
        <Field label="Email address" required>
          <input name="email" type="email" autoComplete="email" maxLength="254" required />
        </Field>
      </div>
      <details className="quote-optional-details">
        <summary>Share a little more (optional)</summary>
        <div className="quote-form-grid">
          <Field label="Organisation">
            <input name="organisation" type="text" autoComplete="organization" maxLength="200" />
          </Field>
          <Field label="Job title">
            <input name="job_title" type="text" autoComplete="organization-title" maxLength="160" />
          </Field>
          {isTrainingConsultation && (
            <Field label="Approximate group size">
              <input name="team_size" type="number" min="1" max="100000" inputMode="numeric" placeholder="Leave blank if you are unsure" />
            </Field>
          )}
          {!isTrainingConsultation && !serviceRequired && (
            <Field label="What would you like to discuss?">
              <select name="service_required" defaultValue="">
                <option value="">Choose if you know</option>
                {services.map((service) => <option key={service}>{service}</option>)}
              </select>
            </Field>
          )}
          {!isTrainingConsultation && (
            <>
              <Field label="Team size">
                <input name="team_size" type="number" min="1" max="100000" inputMode="numeric" />
              </Field>
              <Field label="Current AI experience">
                <select name="ai_experience" defaultValue="">
                  <option value="">Choose if relevant</option>
                  {experiences.map((experience) => <option key={experience}>{experience}</option>)}
                </select>
              </Field>
              <Field label="Budget range">
                <select name="budget_range" defaultValue="">
                  <option value="">Prefer not to say</option>
                  {budgetRanges.map((range) => <option key={range}>{range}</option>)}
                </select>
              </Field>
              <Field label="Preferred consultation date">
                <input name="preferred_date" type="date" min={localDateString()} />
              </Field>
              <Field label="Preferred consultation time">
                <select name="preferred_time" defaultValue="">
                  <option value="">Choose if you have a preference</option>
                  {times.map((time) => <option key={time}>{time}</option>)}
                </select>
              </Field>
            </>
          )}
          <Field label={isTrainingConsultation ? "What would you like to explore?" : "Anything else you would like us to know?"} className="quote-field-wide">
            <textarea name="additional_information" rows="4" maxLength="5000" placeholder="A few words is plenty, or leave this blank and talk it through later." />
          </Field>
        </div>
      </details>
      {errorMessage && <p className="quote-error" role="alert">{errorMessage}</p>}
      <button className="quote-submit" type="submit" disabled={busy}>
        {busy && <span className="quote-spinner" aria-hidden="true" />}
        {busy ? "Sending your request..." : isTrainingConsultation ? "Arrange a friendly conversation" : "Continue to choose a time"}
      </button>
      <p className="quote-privacy">
        {isTrainingConsultation
          ? "Just an introduction. No commitment, and no need to have all the answers."
          : "No commitment. Your details are only used to respond and arrange your consultation."}
      </p>
    </form>
  );
}
