import { useEffect } from "react";

const styles = `
  .terms-page { min-height: 100vh; padding: 150px 24px 80px; color: #F8FAFC; background: radial-gradient(circle at 15% 10%, rgba(37,99,235,.16), transparent 34%), #07111F; }
  .terms-shell { width: min(940px, 100%); margin: 0 auto; }
  .terms-eyebrow { color: #93C5FD; font-size: 12px; font-weight: 800; letter-spacing: 1.8px; text-transform: uppercase; }
  .terms-title { margin: 12px 0 16px; font-size: clamp(40px, 7vw, 64px); line-height: 1; letter-spacing: -2.6px; }
  .terms-intro { max-width: 760px; color: #CBD5E1; font-size: 17px; line-height: 1.8; }
  .terms-section { margin-top: 26px; padding: clamp(22px, 4vw, 32px); border: 1px solid rgba(147,197,253,.14); border-radius: 22px; background: rgba(15,23,42,.72); }
  .terms-section h2 { margin: 0 0 14px; color: #F8FAFC; font-size: clamp(21px, 3vw, 26px); }
  .terms-section p, .terms-section li { color: #CBD5E1; font-size: 15px; line-height: 1.8; }
  .terms-section p + p { margin-top: 12px; }
  .terms-section ul { display: grid; gap: 8px; padding-left: 22px; }
  .terms-section a { color: #93C5FD; text-decoration: underline; text-underline-offset: 3px; }
  .terms-muted { color: #94A3B8 !important; font-size: 13px !important; }
  .terms-form { margin-top: 16px; padding: 18px; border-radius: 14px; background: rgba(255,255,255,.035); }
  @media print {
    .terms-page { min-height: 0; padding: 24px 0; color: #111827; background: white; }
    .terms-title, .terms-section h2 { color: #111827; }
    .terms-intro, .terms-section p, .terms-section li { color: #1F2937; }
    .terms-section { break-inside: avoid; border-color: #CBD5E1; background: white; }
  }
  @media (max-width: 700px) { .terms-page { padding: 120px 18px 56px; } }
`;

export default function TermsPage() {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Terms & Conditions | ImpactQi";
    return () => { document.title = previousTitle; };
  }, []);

  return (
    <main className="terms-page">
      <style>{styles}</style>
      <div className="terms-shell">
        <p className="terms-eyebrow">ImpactQi · Customer information</p>
        <h1 className="terms-title">Terms &amp; Conditions</h1>
        <p className="terms-intro">
          These terms explain how enquiries, consultancy and training engagements, digital membership,
          payments and cancellations work when you use ImpactQi services. A specific written proposal
          or checkout description forms part of the agreement and takes precedence for the service details.
        </p>
        <p className="terms-muted" style={{ marginTop: 16 }}>Last updated: 2 December 2026</p>

        <section className="terms-section">
          <h2>1. Who we are and how an agreement is formed</h2>
          <p>
            ImpactQi provides the services described on this website. Contact us at{" "}
            <a href="mailto:info@impactqi.online">info@impactqi.online</a>.
          </p>
          <p>
            Website information is an invitation to enquire, not a binding offer for bespoke consultancy,
            training, research or digital transformation work. An engagement begins when both sides accept
            a written proposal, statement of work, booking confirmation or other order that identifies the
            agreed services, deliverables, timetable, fees and payment schedule.
          </p>
        </section>

        <section className="terms-section">
          <h2>2. Services, fees and payment</h2>
          <ul>
            <li>Service scope, deliverables, dates, fees, any applicable VAT and payment milestones will be set out in the proposal or checkout before you commit.</li>
            <li>Do not assume work is included unless it is described in the accepted proposal. Changes to scope, timing or deliverables may require a revised fee and written agreement.</li>
            <li>Where payment is taken online, checkout is processed by Stripe. The amount, currency, billing interval and any recurring charge are shown before payment is authorised.</li>
            <li>For membership subscriptions, the selected plan renews at the interval and price shown at checkout until cancelled. Members can cancel through the account’s subscription-management option or by emailing us. Cancellation stops future renewal; any access end date and refund entitlement remain subject to the checkout terms and applicable law.</li>
            <li>Invoices are payable by the due date stated on the invoice or agreed proposal. If a payment issue arises, contact us promptly so we can discuss it.</li>
          </ul>
        </section>

        <section className="terms-section">
          <h2>3. Cancellation, refunds and consumer rights</h2>
          <p>
            Nothing in these terms limits a consumer’s rights under applicable UK law. If a service is
            faulty, not performed with reasonable care and skill, or does not match what was agreed, you
            may have statutory remedies. Contact us with the order details and a description of the issue
            so we can review it.
          </p>
          <p>
            If you are a consumer who contracts with us online or at a distance, a statutory 14-day
            cancellation period may apply. The period and remedy depend on whether the agreement is for
            services, digital content or a continuing subscription. If you ask us to begin a service during
            a cancellation period and then cancel, you may have to pay a proportionate amount for work
            already supplied where the law permits. For instant digital content, a cancellation right is
            lost only where the required prior express consent and acknowledgement have been obtained.
          </p>
          <p>
            Outside a statutory cancellation right, any cancellation, rescheduling, deposits, committed
            costs or refunds for a bespoke engagement will follow the accepted proposal or booking terms.
            We will not apply a blanket “no refunds” rule to remove rights the law gives you. Subscription
            cancellation prevents future renewals; it does not by itself determine whether a current-period
            payment is refundable.
          </p>
          <p>
            To cancel or request a refund, email{" "}
            <a href="mailto:info@impactqi.online">info@impactqi.online</a> with your name, order or invoice
            reference, the service or plan, and your request. We will acknowledge it and explain the next
            steps. You may use the model cancellation notice below if you wish.
          </p>
          <div className="terms-form">
            <strong>Model cancellation notice</strong>
            <p style={{ marginTop: 8 }}>
              To: ImpactQi, <a href="mailto:info@impactqi.online">info@impactqi.online</a><br />
              I/We give notice that I/We cancel my/our contract for the following service or digital content:<br />
              Ordered on / received on:<br />
              Name of consumer(s):<br />
              Email address used for the order:<br />
              Date:
            </p>
          </div>
        </section>

        <section className="terms-section">
          <h2>4. Your responsibilities and our work</h2>
          <p>
            You agree to provide information, decisions, access and feedback reasonably needed for the
            agreed work, and to ensure you have permission to share any materials you provide. Unless a
            proposal says otherwise, you remain responsible for decisions made using advice, research,
            training or digital outputs we provide. We do not guarantee a particular commercial, funding,
            regulatory or operational outcome.
          </p>
          <p>
            Each party retains its pre-existing materials and intellectual property. Ownership or permitted
            use of project-specific deliverables will be described in the accepted proposal. You must not
            use third-party content or systems in a way that infringes their rights or terms.
          </p>
        </section>

        <section className="terms-section">
          <h2>5. Complaints, updates and applicable rights</h2>
          <p>
            If you are dissatisfied, email{" "}
            <a href="mailto:info@impactqi.online">info@impactqi.online</a> and include your name and
            relevant order reference. We will review the matter and respond. These website terms do not
            remove any consumer rights or remedies available under the laws that apply to your agreement.
          </p>
          <p>
            We may update these website terms from time to time. The version in force when you place an
            order applies to that order unless we agree otherwise in writing. The terms for an existing
            engagement are not changed just by updating this page.
          </p>
          <p className="terms-muted">
            This page is general customer information, not legal advice. Before taking online payment,
            ImpactQi should confirm its legal operator details, postal address, VAT position and
            service-specific cancellation arrangements with a qualified UK adviser.
          </p>
        </section>
      </div>
    </main>
  );
}
