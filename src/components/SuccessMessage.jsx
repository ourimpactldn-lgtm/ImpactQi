export default function SuccessMessage({ isTrainingConsultation = false }) {
  return (
    <div className="quote-success" role="status" aria-live="polite">
      <span className="quote-success-icon" aria-hidden="true">✓</span>
      <div>
        <h2>Thanks for starting the conversation</h2>
        <p>
          {isTrainingConsultation
            ? "Your message is on its way. You can choose a relaxed time to talk with us next."
            : "Your message is on its way. You can choose a convenient time to talk with us next."}
        </p>
      </div>
    </div>
  );
}
