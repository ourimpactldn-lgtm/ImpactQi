import QuoteForm from "./QuoteForm";

export default function QuoteRequestPage() {
  const goToBooking = () => window.location.assign("/book-consultation");
  const searchParams = new URLSearchParams(window.location.search);
  const requestedService = searchParams.get("service");
  const allowedServices = [
    "AI Training",
    "AI Strategy",
    "Process Automation",
    "Copilot Studio Development",
    "Research & Evaluation",
    "Other",
  ];
  const serviceRequired = allowedServices.includes(requestedService) ? requestedService : "";
  const isTrainingConsultation = serviceRequired === "AI Training";

  return (
    <main className="quote-page">
      <div className="quote-page-shell">
        <p className="quote-eyebrow">{isTrainingConsultation ? "A friendly first conversation" : "A good place to start"}</p>
        <h1 className="text-balance">
          {isTrainingConsultation
            ? "Let’s talk about training"
            : serviceRequired
              ? "Let’s talk about your project"
              : "Let’s explore what you need"}
        </h1>
        <p className="quote-intro">
          {isTrainingConsultation
            ? "You do not need to have everything planned. Tell us a little about what you are hoping to learn, and we can explore the right next step together. There is no pressure to commit."
            : "You do not need a finished brief or all the answers. Leave a few details and we can talk through your priorities, answer questions and help you decide what might work. There is no pressure to commit."}
        </p>
        <section className="quote-panel" aria-label="Consultation form">
          <QuoteForm
            onSubmitted={goToBooking}
            isTrainingConsultation={isTrainingConsultation}
            serviceRequired={serviceRequired}
          />
        </section>
      </div>
    </main>
  );
}
