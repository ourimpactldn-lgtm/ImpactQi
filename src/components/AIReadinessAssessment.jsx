import { useEffect, useRef, useState } from "react";

const animatedBorderStyles = `
  .ai-readiness-section {
    padding: clamp(36px, 5vw, 64px) clamp(20px, 6vw, 80px) !important;
  }
  .premium-border-card.ai-readiness {
    position: relative;
    border: 1px solid rgba(96, 165, 250, 0.2);
    border-radius: 30px;
    padding: clamp(28px, 4vw, 52px);
    overflow: hidden;
    width: 100%;
    box-sizing: border-box;
    background:
      radial-gradient(ellipse at 12% 0%, rgba(37, 99, 235, 0.12), transparent 42%),
      linear-gradient(145deg, rgba(15, 23, 42, 0.94), rgba(8, 15, 28, 0.9));
    box-shadow: 0 24px 70px rgba(0, 0, 0, 0.2), inset 0 1px rgba(255, 255, 255, 0.035);
  }
  .ai-readiness-title { margin: 0 0 12px; color: #F8FAFC; font-size: clamp(34px, 5vw, 54px); line-height: 1.08; letter-spacing: -1.8px; }
  .ai-readiness-intro { max-width: 720px; color: #AEBBCD; margin: 0 0 30px; font-size: 16px; line-height: 1.75; }
  .ai-assessment-content { max-width: 820px; margin: 0 auto 0 0; }
  .ai-progress-track { height: 5px; overflow: hidden; border-radius: 999px; background: rgba(148,163,184,0.14); }
  .ai-progress-value { height: 100%; border-radius: inherit; background: linear-gradient(90deg, #60A5FA, #A78BFA); transition: width 240ms ease; }
  .ai-question { min-height: 190px; padding: clamp(22px, 4vw, 36px); border: 1px solid rgba(148, 163, 184, 0.14); border-radius: 20px; background: rgba(255, 255, 255, 0.035); display:flex; flex-direction:column; justify-content:center; gap:24px; transition: opacity 180ms ease, transform 180ms ease, border-color 180ms ease; }
  .ai-question.is-transitioning { opacity: 0; transform: translateY(8px); }
  .ai-question:focus-within { border-color: rgba(96, 165, 250, 0.42); }
  .ai-answer-options { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:12px; }
  .ai-pill { min-width:112px; min-height:74px; height:74px; display:flex; align-items:center; justify-content:center; text-align:center; padding:10px 18px; border-radius:16px; cursor:pointer; font-weight:700; font-size:14px; line-height:1.25; transition:background 180ms ease, color 180ms ease, border-color 180ms ease; border:1px solid rgba(96,165,250,0.32); background:rgba(96,165,250,0.08); color:#DBEAFE; }
  .ai-pill:hover { background:rgba(96,165,250,0.18); border-color:rgba(96,165,250,0.6); }
  .ai-pill:focus-visible, .cta-btn:focus-visible { outline: 2px solid #60A5FA; outline-offset: 3px; }
  .ai-back-button { padding:8px 0; border:0; background:transparent; color:#AEBBCD; cursor:pointer; font-size:13px; }
  .ai-back-button:hover { color:#F8FAFC; }
  .ai-result { display:grid; gap:20px; }
  .ai-result-summary { padding:clamp(22px, 4vw, 32px); border:1px solid rgba(96,165,250,0.2); border-radius:20px; background:rgba(96,165,250,0.055); }
  .status-badge { padding:7px 12px; border:1px solid rgba(96, 165, 250, 0.22); border-radius:999px; background:rgba(96, 165, 250, 0.1); color:#BFDBFE !important; font-weight:700; font-size:12px; }
  .ai-recommendations { color: #AEBBCD; }
  .cta-btn { padding:11px 16px; border-radius:11px; background:rgba(59, 130, 246, 0.14); color:#DBEAFE; border:1px solid rgba(96, 165, 250, 0.28); cursor:pointer; font-weight:700; transition:background 200ms ease, border-color 200ms ease; }
  .cta-btn:hover { background:rgba(59, 130, 246, 0.22); border-color:rgba(96, 165, 250, 0.48); }
  .cta-btn:active { transform: translateY(0); }
  @media (max-width: 480px) {
    .ai-readiness-section { padding: 28px 16px !important; }
    .premium-border-card.ai-readiness { border-radius: 22px; padding: 24px 20px; }
    .ai-readiness-intro { margin-bottom: 24px; }
    .ai-question { min-height: 176px; }
    .ai-answer-options { display:grid; grid-template-columns:1fr 1fr; }
    .ai-pill { min-width:0; }
  }
`;

const QUESTIONS = [
  {
    prompt: "How comfortable do you feel using AI tools?",
    options: [
      { label: "Not comfortable yet", value: 0 },
      { label: "A little comfortable", value: 1 },
      { label: "Fairly comfortable", value: 2 },
      { label: "Very comfortable", value: 3 },
    ],
  },
  {
    prompt: "How often do you use AI tools?",
    options: [
      { label: "I have not tried them yet", value: 0 },
      { label: "I have tried them once or twice", value: 1 },
      { label: "From time to time", value: 2 },
      { label: "Most weeks", value: 3 },
    ],
  },
  {
    prompt: "How familiar are you with what AI tools can help with?",
    options: [
      { label: "I am not sure yet", value: 0 },
      { label: "I know a little", value: 1 },
      { label: "I have a good idea", value: 2 },
      { label: "I feel confident", value: 3 },
    ],
  },
  {
    prompt: "How confident are you checking whether an AI response is useful and accurate?",
    options: [
      { label: "I would like guidance", value: 0 },
      { label: "I am learning how", value: 1 },
      { label: "Usually confident", value: 2 },
      { label: "Very confident", value: 3 },
    ],
  },
  {
    prompt: "What would you most like help with?",
    options: [
      { label: "Building my own confidence", value: "personal-learning" },
      { label: "Helping my team learn", value: "team-learning" },
      { label: "Improving team workflows, systems or infrastructure", value: "workflow" },
      { label: "Planning a wider AI or digital transformation", value: "transformation" },
    ],
  },
];

export default function AIReadinessAssessment({ onConsult }) {
  const [answers, setAnswers] = useState(() => Array(QUESTIONS.length).fill(null));
  const [activeQuestion, setActiveQuestion] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const allAnswered = answers.every((answer) => answer !== null);
  const confidenceScore = answers.slice(0, 4).reduce((total, answer) => total + (typeof answer === "number" ? answer : 0), 0);
  const selectedGoal = answers[4];
  const projectServices = {
    workflow: "Process Automation",
    transformation: "AI Strategy",
  };
  const recommendedService = confidenceScore >= 7 && projectServices[selectedGoal]
    ? projectServices[selectedGoal]
    : "AI Training";
  const isTrainingRecommendation = recommendedService === "AI Training";
  const confidenceLabel = confidenceScore <= 5
    ? "A gentle introduction"
    : confidenceScore <= 8
      ? "Growing confidence"
      : "Ready to explore more";
  const transitionTimeoutRef = useRef(null);

  useEffect(() => {
    return () => window.clearTimeout(transitionTimeoutRef.current);
  }, []);

  function setAnswer(idx, val) {
    if (isTransitioning) return;
    setAnswers((prev) => {
      const next = prev.slice();
      next[idx] = val;
      return next;
    });
    setIsTransitioning(true);
    transitionTimeoutRef.current = window.setTimeout(() => {
      setActiveQuestion(idx + 1);
      setIsTransitioning(false);
    }, 180);
  }

  function goBack() {
    if (activeQuestion > 0 && !isTransitioning) {
      setActiveQuestion((current) => current - 1);
    }
  }

  function startAgain() {
    setAnswers(Array(QUESTIONS.length).fill(null));
    setActiveQuestion(0);
    setIsTransitioning(false);
  }

  return (
    <div style={{ width: "100%", display: "flex", flexDirection: "column" }}>
      <style>{animatedBorderStyles}</style>
      <div className="premium-border-card ai-readiness" style={{ width: "100%" }}>
        <div style={{ position: 'relative', zIndex: 1 }}>
          <p style={{ color: '#60A5FA', textTransform: 'uppercase', fontWeight: 800, letterSpacing: '1px', margin: "0 0 12px 0", fontSize: 12 }}>A FRIENDLY AI CHECK-IN</p>
          <h2 className="ai-readiness-title">Have you tried our AI readiness quiz?</h2>
          <p className="ai-readiness-intro">Take five quick, no-pressure questions to explore how comfortable you feel with AI and discover a helpful next step. No specialist knowledge is needed.</p>

          <div className="ai-assessment-content">
            {!allAnswered ? (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 12 }}>
                  <p aria-live="polite" style={{ color: "#DCE9F8", fontSize: 13, fontWeight: 700, margin: 0 }}>Question {activeQuestion + 1} of {QUESTIONS.length}</p>
                  {activeQuestion > 0 && (
                    <button className="ai-back-button" type="button" onClick={goBack}>Back</button>
                  )}
                </div>
                <div
                  className={`ai-question${isTransitioning ? " is-transitioning" : ""}`}
                  aria-live="polite"
                  aria-atomic="true"
                >
                  <h3 style={{ color: "#F8FAFC", fontSize: "clamp(20px, 3vw, 26px)", lineHeight: 1.4, margin: 0 }}>
                    {QUESTIONS[activeQuestion].prompt}
                  </h3>
                  <div className="ai-answer-options">
                    {QUESTIONS[activeQuestion].options.map((option) => (
                      <button
                        key={String(option.value)}
                        type="button"
                        onClick={() => setAnswer(activeQuestion, option.value)}
                        className="ai-pill"
                        aria-pressed={answers[activeQuestion] === option.value}
                        disabled={isTransitioning}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div aria-label="Assessment progress" style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 6, marginTop: 18 }}>
                  {QUESTIONS.map((_, index) => (
                    <div
                      key={index}
                      aria-hidden="true"
                      style={{ height: 4, borderRadius: 999, background: index <= activeQuestion ? "linear-gradient(90deg,#60A5FA,#A78BFA)" : "rgba(148,163,184,0.14)" }}
                    />
                  ))}
                </div>
              </>
            ) : (
              <div className="ai-result" aria-live="polite">
                <div className="ai-result-summary">
                  <span className="status-badge">{confidenceLabel}</span>
                  <h3 style={{ color: "#F8FAFC", fontSize: "clamp(21px, 3vw, 28px)", lineHeight: 1.35, margin: "16px 0 8px" }}>
                    {isTrainingRecommendation ? "Training can help you build confidence at your own pace." : "A conversation about your team's next steps could be useful."}
                  </h3>
                  <p style={{ color: "#AEBBCD", lineHeight: 1.75, margin: 0 }}>
                    {isTrainingRecommendation
                      ? "You do not need to be an expert to begin. A supportive, practical training conversation can help you find a comfortable place to start."
                      : "Your answers suggest you are comfortable with the basics and are looking at wider change. We can talk through your workflows, systems and priorities together."}
                  </p>
                </div>
                <div className="ai-recommendations">
                  <p style={{ color: "#8896A9", fontSize: 12, lineHeight: 1.6, margin: "0 0 16px" }}>This is a gentle guide to help you choose a useful next step, not a test or formal assessment.</p>
                  <button
                    className="cta-btn"
                    type="button"
                    onClick={() => onConsult ? onConsult(recommendedService) : window.location.assign(`/request-quote?service=${encodeURIComponent(recommendedService)}`)}
                  >
                    {isTrainingRecommendation ? "Explore AI training" : "Talk through your project"}
                  </button>
                  <button className="ai-back-button" type="button" onClick={startAgain} style={{ marginLeft: 16 }}>Start again</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
