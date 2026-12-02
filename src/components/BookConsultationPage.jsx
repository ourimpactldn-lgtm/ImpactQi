import CalendlyEmbed from "./CalendlyEmbed";

export default function BookConsultationPage() {
  return (
    <main className="quote-page booking-page">
      <div className="quote-page-shell">
        <p className="quote-eyebrow">Next step</p>
        <h1 className="text-balance">Thank you for your enquiry</h1>
        <p className="quote-intro">
          Your request has been received. Choose a convenient time below for a discovery call with the ImpactQi team.
          We look forward to learning more about your goals.
        </p>
        <section className="quote-panel calendly-panel" aria-label="Book a discovery call">
          <CalendlyEmbed />
        </section>
      </div>
    </main>
  );
}
