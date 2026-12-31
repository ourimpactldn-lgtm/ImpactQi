import { useEffect, useMemo, useRef, useState } from "react";

// Small hook to detect mobile viewport reliably and avoid direct window reads
function useIsMobile() {
  const [isMobile, setIsMobile] = useState(typeof window !== "undefined" ? window.innerWidth < 768 : false);
  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < 768);
    handler();
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);
  return isMobile;
}
import Chatbot from "./components/Chatbot";
import AIReadinessAssessment from "./components/AIReadinessAssessment";
import MembersPage from "./components/MembersPage";
import TermsPage from "./components/TermsPage";
import QuoteRequestPage from "./components/QuoteRequestPage";
import BookConsultationPage from "./components/BookConsultationPage";
import AdminQuotesPage from "./components/AdminQuotesPage";
import ResearchDiscovery from "./components/ResearchDiscovery";
import UnifiedIntelligenceDashboard from "./components/UnifiedIntelligenceDashboard";
import HealthIntelligencePage from "./components/HealthIntelligencePage";
import { supabase } from "./lib/supabase";
import { isFreeContent, isFreeResearchTitle, memberSignUpUrl } from "./lib/accessControl";
import "./styles/quote-workflow.css";
import "./styles/training-page.css";

/* ---------------- GLOBAL STYLES (shared across components) ---------------- */
const sectionTag = {
  color: "#60A5FA",
  letterSpacing: "1px",
  fontWeight: 700,
  marginBottom: "15px",
};
const sectionHeading = {
  fontSize: "58px",
  lineHeight: "1.1",
  letterSpacing: "-2px",
  maxWidth: "1000px",
  margin: 0,
};
const filmBodyText = {
  color: "#CBD5E1",
  lineHeight: "1.85",
  fontSize: "16px",
  margin: 0,
};

const primaryButton = {
  background: "linear-gradient(90deg,#2563EB,#60A5FA)",
  color: "white",
  border: "none",
  padding: "18px 34px",
  borderRadius: "14px",
  fontSize: "16px",
  fontWeight: "700",
  cursor: "pointer",
  boxShadow: "0 10px 30px rgba(37,99,235,0.35)",
};

const secondaryButton = {
  background: "rgba(255,255,255,0.06)",
  color: "white",
  border: "1px solid rgba(255,255,255,0.08)",
  padding: "18px 34px",
  borderRadius: "14px",
  fontSize: "16px",
  fontWeight: "700",
  cursor: "pointer",
  backdropFilter: "blur(12px)",
};

const sliderButton = {
  width: "52px",
  height: "52px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.1)",
  background: "rgba(7,17,31,0.78)",
  color: "white",
  fontSize: "18px",
  fontWeight: "700",
  cursor: "pointer",
  backdropFilter: "blur(12px)",
  boxShadow: "0 10px 24px rgba(0,0,0,0.28)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

const metricCard = {
  background: "rgba(255,255,255,0.06)",
  backdropFilter: "blur(18px)",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: "24px",
  padding: "24px 24px 22px",
  minWidth: "0",
  boxShadow: "0 15px 40px rgba(0,0,0,0.2)",
};

const statNumber = {
  margin: 0,
  fontSize: "36px",
  lineHeight: 1.05,
  color: "#60A5FA",
  letterSpacing: "-1px",
};

const statText = {
  color: "#CBD5E1",
  marginTop: "10px",
  fontSize: "14px",
  lineHeight: "1.55",
  maxWidth: "18ch",
};

const testimonialCard = {
  background: "rgba(255,255,255,0.06)",
  backdropFilter: "blur(18px)",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: "30px",
  padding: "40px",
};

const avatar = {
  width: "85px",
  height: "85px",
  borderRadius: "50%",
  objectFit: "cover",
  marginBottom: "20px",
};

const role = {
  color: "#60A5FA",
  fontSize: "13px",
  letterSpacing: "1px",
  marginBottom: "18px",
};

const quote = {
  color: "#CBD5E1",
  lineHeight: "1.9",
};

const detailRow = {
  display: "flex",
  justifyContent: "space-between",
  gap: "16px",
  padding: "14px 0",
  borderBottom: "1px solid rgba(255,255,255,0.08)",
};

const detailLabel = {
  color: "#93C5FD",
  fontWeight: 700,
  fontSize: "13px",
  letterSpacing: "1px",
  textTransform: "uppercase",
};

const detailValue = {
  color: "#E2E8F0",
  textAlign: "right",
  maxWidth: "60%",
};

const automationText = {
  color: "#CBD5E1",
  lineHeight: "1.9",
};

/* ---------------- ICONS ---------------- */

function IconShell({
  children,
  tint = "#60A5FA",
  bg = "rgba(96,165,250,0.12)",
  active = false,
  flashed = false,
}) {
  return (
    <div
      style={{
        width: "48px",
        height: "48px",
        borderRadius: "14px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: "18px",
        color: active || flashed ? "#BFDBFE" : tint,
        background:
          active || flashed
            ? "linear-gradient(135deg, rgba(96,165,250,0.24), rgba(59,130,246,0.16))"
            : bg,
        border:
          active || flashed
            ? "1px solid rgba(147,197,253,0.28)"
            : "1px solid rgba(255,255,255,0.08)",
        boxShadow:
          active || flashed
            ? "0 10px 28px rgba(37,99,235,0.16), inset 0 1px 0 rgba(255,255,255,0.08)"
            : "inset 0 1px 0 rgba(255,255,255,0.06)",
        transition: "all 320ms ease",
      }}
    >
      {children}
    </div>
  );
}

function GlobeIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20" />
      <path d="M12 2c2.8 3 4 6.5 4 10s-1.2 7-4 10c-2.8-3-4-6.5-4-10s1.2-7 4-10z" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}
function CurrencyPoundIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M16 5a4 4 0 0 0-8 0v3" />
      <path d="M6 11h8" />
      <path d="M6 15h6" />
      <path d="M6 19h10" />
    </svg>
  );
}
function BriefcaseIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="2" y="7" width="20" height="14" rx="2" />
      <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
      <path d="M2 12h20" />
    </svg>
  );
}

function ActivityIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="22 12 18 12 15 19 9 5 6 12 2 12" />
    </svg>
  );
}

/* ---------------- HERO PANEL ICONS ---------------- */

function HeroPanelIcon({ type }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };

  if (type === "data") {
    return (
      <svg {...common}>
        <path d="M4 19h16" />
        <path d="M7 16V9" />
        <path d="M12 16V5" />
        <path d="M17 16v-4" />
      </svg>
    );
  }

  if (type === "research") {
    return (
      <svg {...common}>
        <circle cx="11" cy="11" r="6" />
        <path d="M20 20l-3.5-3.5" />
        <path d="M11 8v6" />
        <path d="M8 11h6" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <rect x="3" y="6" width="14" height="12" rx="2" />
      <path d="M17 10l4-2v8l-4-2" />
    </svg>
  );
}

/* ---------------- HELPERS ---------------- */

function formatStatValue(value, stat) {
  if (stat.display === "millionPlus") {
    if (value >= 1000000) return "1M+";
    if (value >= 100000) return `${Math.floor(value / 100000) / 10}M+`;
    if (value >= 1000) return `${Math.floor(value / 1000)}K`;
    return `${value}`;
  }

  if (stat.display === "thousand") {
    if (value >= 1000) return `${Math.floor(value / 1000)}K`;
    return `${value}`;
  }

  if (value >= 1000) return value.toLocaleString("en-GB");
  return `${value}`;
}

function getVisibleTestimonials(items, startIndex, count = 3) {
  return Array.from(
    { length: count },
    (_, i) => items[(startIndex + i) % items.length]
  );
}

function getYoutubeId(url) {
  const shortMatch = url.match(/youtu\.be\/([^?&]+)/);
  if (shortMatch) return shortMatch[1];

  const longMatch = url.match(/[?&]v=([^&]+)/);
  if (longMatch) return longMatch[1];

  return "";
}

/* ---------------- SEQUENTIAL STATS ---------------- */

function SequentialStats({ stats, start }) {
  const [values, setValues] = useState(stats.map(() => 0));
  const [activeIndex, setActiveIndex] = useState(-1);
  const [flashed, setFlashed] = useState([]);
  const [completed, setCompleted] = useState([]);

  const frameRef = useRef(null);
  const timeoutRef = useRef(null);
  const controlRef = useRef({
    cancelled: false,
  });

  useEffect(() => {
    if (!start) return;

    controlRef.current.cancelled = false;

    const clearAllTimers = () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };

    const resetCycle = () => {
      if (controlRef.current.cancelled) return;

      setValues(stats.map(() => 0));
      setActiveIndex(-1);
      setFlashed([]);
      setCompleted([]);

      timeoutRef.current = setTimeout(() => {
        if (!controlRef.current.cancelled) runStat(0);
      }, 180);
    };

    const runStat = (index) => {
      if (controlRef.current.cancelled) return;

      if (index >= stats.length) {
        setActiveIndex(-1);

        timeoutRef.current = setTimeout(() => {
          if (controlRef.current.cancelled) return;
          setFlashed(stats.map((_, i) => i));

          timeoutRef.current = setTimeout(() => {
            if (controlRef.current.cancelled) return;
            resetCycle();
          }, 700);
        }, 240);

        return;
      }

      const stat = stats[index];
      const target = stat.target;
      const duration = stat.duration || 460;
      const startTime = performance.now();

      setActiveIndex(index);

      const animate = (now) => {
        if (controlRef.current.cancelled) return;

        const progress = Math.min((now - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const nextValue = Math.floor(target * eased);

        setValues((prev) => {
          const next = [...prev];
          next[index] = nextValue;
          return next;
        });

        if (progress < 1) {
          frameRef.current = requestAnimationFrame(animate);
        } else {
          setValues((prev) => {
            const next = [...prev];
            next[index] = target;
            return next;
          });

          setCompleted((prev) => [...new Set([...prev, index])]);
          setFlashed((prev) => [...new Set([...prev, index])]);

          timeoutRef.current = setTimeout(() => {
            if (controlRef.current.cancelled) return;

            setFlashed((prev) => prev.filter((i) => i !== index));

            timeoutRef.current = setTimeout(() => {
              if (controlRef.current.cancelled) return;
              runStat(index + 1);
            }, 140);
          }, 240);
        }
      };

      frameRef.current = requestAnimationFrame(animate);
    };

    resetCycle();

    return () => {
      controlRef.current.cancelled = true;
      clearAllTimers();
    };
  }, [start, stats]);

  return (
    <>
      {stats.map((stat, index) => {
        const isActive = activeIndex === index;
        const isFlashed = flashed.includes(index);
        const isCompleted = completed.includes(index);

        return (
          <div
            key={index}
            style={{
              ...metricCard,
              border:
                isActive || isFlashed || isCompleted
                  ? "1px solid rgba(96,165,250,0.24)"
                  : "1px solid rgba(255,255,255,0.08)",
              background:
                isActive || isFlashed || isCompleted
                  ? "linear-gradient(180deg, rgba(255,255,255,0.08), rgba(255,255,255,0.05))"
                  : "rgba(255,255,255,0.06)",
              boxShadow: isFlashed
                ? "0 0 0 1px rgba(96,165,250,0.14), 0 0 30px rgba(59,130,246,0.18), 0 15px 40px rgba(0,0,0,0.24)"
                : isActive
                ? "0 0 0 1px rgba(96,165,250,0.08), 0 12px 34px rgba(37,99,235,0.12), 0 15px 40px rgba(0,0,0,0.2)"
                : "0 15px 40px rgba(0,0,0,0.2)",
              transform: isActive ? "translateY(-3px)" : "translateY(0px)",
              transition:
                "transform 320ms ease, box-shadow 320ms ease, border 320ms ease, background 320ms ease",
              animation: isFlashed ? "statPulse 700ms ease" : "none",
            }}
          >
            <IconShell active={isActive} flashed={isFlashed}>
              {stat.icon}
            </IconShell>

            <h2
              style={{
                ...statNumber,
                color:
                  isActive || isFlashed || isCompleted ? "#93C5FD" : "#60A5FA",
                textShadow: isFlashed
                  ? "0 0 20px rgba(96,165,250,0.25)"
                  : "none",
                transition: "all 280ms ease",
              }}
            >
              {stat.prefix || ""}
              {formatStatValue(values[index], stat)}
              {stat.suffix && stat.display !== "millionPlus"
                ? stat.suffix
                : ""}
            </h2>

            <p
              style={{
                ...statText,
                color:
                  isActive || isFlashed || isCompleted ? "#E2E8F0" : "#CBD5E1",
              }}
            >
              {stat.label}
            </p>

            <div
              style={{
                marginTop: "14px",
                width: "100%",
                height: "4px",
                borderRadius: "999px",
                background: "rgba(255,255,255,0.06)",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: isCompleted
                    ? "100%"
                    : isActive
                    ? `${Math.max((values[index] / stat.target) * 100, 6)}%`
                    : "0%",
                  borderRadius: "999px",
                  background:
                    isFlashed || isActive
                      ? "linear-gradient(90deg, #60A5FA, #93C5FD)"
                      : "linear-gradient(90deg, rgba(96,165,250,0.6), rgba(147,197,253,0.5))",
                  boxShadow:
                    isFlashed || isActive
                      ? "0 0 16px rgba(96,165,250,0.22)"
                      : "none",
                  transition: "width 160ms linear, box-shadow 240ms ease",
                }}
              />
            </div>
          </div>
        );
      })}
    </>
  );
}

/* ---------------- GIF DECK ---------------- */

function GifDeck() {
  const isMobile = useIsMobile();
  const gifs = [
    {
      src: "/hero-1.gif",
      label: "Data and Intelligence",
      panelEyebrow: "DATA & DIGITAL",
      panelTitle: "OPERATIONAL EFFICIENCY",
      panelStat: "4,160 Hours",
      panelBody:
        "Annual capacity released through automation, workflow optimisation and real-time reporting.",
      icon: "data",
    },
    {
      src: "/hero-2.gif",
      label: "Research and Engagement",
      panelEyebrow: "RESEARCH & COMMUNITY ENGAGEMENT",
      panelTitle: "GLOBAL KNOWLEDGE REACH",
      panelStat: "27 Countries",
      panelBody:
        "Research, learning and improvement programmes delivered across five continents.",
      icon: "research",
    },
    {
      src: "/hero-3.gif",
      label: "Digital Storytelling",
      panelEyebrow: "FILM & CREATIVE CAMPAIGNS",
      panelTitle: "INCLUSIVE HEALTH COMMUNICATIONS",
      panelStat: "90% Positive Feedback",
      panelBody:
        "Community-informed public health campaigns driving engagement and accessibility.",
      icon: "film",
    },
  ];

  const [activeIndex, setActiveIndex] = useState(0);
  const currentHero = gifs[activeIndex];

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % gifs.length);
    }, 4000);

    return () => clearInterval(interval);
  }, [gifs.length]);

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        maxWidth: "560px",
        margin: "0 auto",
      }}
    >
      <div
        style={{
          position: "relative",
          width: "100%",
          height: isMobile ? "520px" : "850px",
        }}
      >
        {gifs.map((item, index) => {
          const position = (index - activeIndex + gifs.length) % gifs.length;

          let dynamicStyle = {
            opacity: 0,
            pointerEvents: "none",
            zIndex: 0,
            transform: "translate3d(48px, 30px, 0) scale(0.93) rotate(4deg)",
          };

          if (position === 0) {
            dynamicStyle = {
              opacity: 1,
              pointerEvents: "auto",
              zIndex: 3,
              transform: "translate3d(0px, 0px, 0) scale(1) rotate(0deg)",
            };
          } else if (position === 1) {
            dynamicStyle = {
              opacity: 0.7,
              pointerEvents: "none",
              zIndex: 2,
              transform:
                "translate3d(20px, 14px, 0) scale(0.975) rotate(2deg)",
            };
          } else if (position === 2) {
            dynamicStyle = {
              opacity: 0.42,
              pointerEvents: "none",
              zIndex: 1,
              transform:
                "translate3d(38px, 24px, 0) scale(0.95) rotate(3.5deg)",
            };
          }

          return (
            <div
              key={item.label}
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: "40px",
                overflow: "hidden",
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.08)",
                boxShadow: "0 25px 70px rgba(0,0,0,0.35)",
                transition:
                  "transform 900ms cubic-bezier(0.22, 1, 0.36, 1), opacity 700ms ease",
                willChange: "transform, opacity",
                animation:
                  position === 0 ? "float 6s ease-in-out infinite" : "none",
                ...dynamicStyle,
              }}
            >
              <img
                src={item.src}
                alt={item.label}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  display: "block",
                }}
              />

              <div
                style={{
                  position: "absolute",
                 top: isMobile ? "12px" : "22px",
left: isMobile ? "12px" : "22px",
                  zIndex: 8,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "10px",
                  padding: "12px 18px",
                  borderRadius: "999px",
                  background: "rgba(7,17,31,0.72)",
                  backdropFilter: "blur(18px)",
                  border: "1px solid rgba(147,197,253,0.35)",
                  boxShadow:
                    "0 10px 30px rgba(0,0,0,0.26), inset 0 1px 0 rgba(255,255,255,0.08)",
                }}
              >
                <span
                  style={{
                    width: "10px",
                    height: "10px",
                    borderRadius: "50%",
                    background: "#60A5FA",
                    boxShadow: "0 0 0 6px rgba(96,165,250,0.12)",
                    flexShrink: 0,
                  }}
                />
                <span
                  style={{
                    color: "#EFF6FF",
                    fontSize: "13px",
                    fontWeight: "800",
                    letterSpacing: "1.1px",
                    textTransform: "uppercase",
                  }}
                >
                  {item.label}
                </span>
              </div>

              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  zIndex: 5,
                  background:
                    "linear-gradient(to top, rgba(7,17,31,0.52), rgba(7,17,31,0.14), rgba(7,17,31,0.03))",
                }}
              />
            </div>
          );
        })}

        <div
          key={activeIndex}
          style={{
            position: "absolute",
            bottom: isMobile ? "20px" : "40px",
left: isMobile ? "10px" : "-60px",
width: isMobile ? "calc(100% - 20px)" : "410px",
            zIndex: 20,
            borderRadius: "30px",
            padding: "1.5px",
            background:
              "linear-gradient(135deg, rgba(96,165,250,0.95), rgba(168,85,247,0.55), rgba(34,211,238,0.8))",
            backgroundSize: "200% 200%",
            animation: "panelBorderFlow 7s ease infinite, fadeCard 520ms ease",
            boxShadow:
              "0 24px 70px rgba(0,0,0,0.34), 0 0 0 1px rgba(255,255,255,0.03)",
          }}
        >
          <div
            style={{
              borderRadius: "28px",
              padding: isMobile
  ? "18px"
  : "28px 28px 26px",
              background:
                "linear-gradient(180deg, rgba(14,23,38,0.88), rgba(8,15,28,0.92))",
              backdropFilter: "blur(24px)",
              position: "relative",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                position: "absolute",
                inset: 0,
                background:
                  "linear-gradient(135deg, rgba(96,165,250,0.10), rgba(255,255,255,0.02), rgba(168,85,247,0.08))",
                pointerEvents: "none",
              }}
            />

            <div
              style={{
                position: "relative",
                zIndex: 2,
                display: "flex",
                alignItems: "center",
                gap: "12px",
                marginBottom: "14px",
              }}
            >
              <div
                style={{
                  width: "42px",
                  height: "42px",
                  borderRadius: "14px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#BFDBFE",
                  background:
                    "linear-gradient(135deg, rgba(96,165,250,0.22), rgba(168,85,247,0.16))",
                  border: "1px solid rgba(147,197,253,0.24)",
                  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)",
                  flexShrink: 0,
                }}
              >
                <HeroPanelIcon type={currentHero.icon} />
              </div>

              <p
                style={{
                  color: "#93C5FD",
                  fontWeight: "800",
                  margin: 0,
                  fontSize: "11px",
                  letterSpacing: "1.9px",
                  textTransform: "uppercase",
                  lineHeight: 1.4,
                }}
              >
                {currentHero.panelEyebrow}
              </p>
            </div>

            <p
              style={{
                position: "relative",
                zIndex: 2,
                color: "white",
                fontWeight: "700",
                fontSize: "15px",
                letterSpacing: "0.8px",
                marginTop: 0,
                marginBottom: "12px",
                textTransform: "uppercase",
              }}
            >
              {currentHero.panelTitle}
            </p>

            <h2
              style={{
                position: "relative",
                zIndex: 2,
                margin: 0,
                fontSize: isMobile
  ? "34px"
  : currentHero.icon === "film"
  ? "48px"
  : "56px",
                lineHeight: 1.02,
                color: "#F8FAFC",
                textShadow: "0 0 24px rgba(96,165,250,0.12)",
              }}
            >
              {currentHero.panelStat}
            </h2>

            <p
              style={{
                position: "relative",
                zIndex: 2,
                color: "#CBD5E1",
                lineHeight: "1.8",
                marginTop: "14px",
                marginBottom: 0,
                fontSize: "15px",
                maxWidth: "34ch",
              }}
            >
              {currentHero.panelBody}
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}

/* ---------------- FILM PROJECT PAGE ---------------- */

function FilmProjectsPage() {
  const [subscriptionStatus, setSubscriptionStatus] = useState(null);
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session?.user) return;
      const { data: profile } = await supabase
        .from("member_profiles")
        .select("subscription_status")
        .eq("id", data.session.user.id)
        .maybeSingle();
      setSubscriptionStatus(profile?.subscription_status || "inactive");
    });
  }, []);

  const project = {
    title: "Documentary Storytelling for Public Health and Community Impact",
    subtitle:
      "A project-led body of film work combining interviews, public health communication, youth voice and community documentation.",
    stats: [
      { label: "Focus", value: "Health, education, equity" },
      { label: "Format", value: "Interview + documentary film" },
      { label: "Approach", value: "Human-centred visual storytelling" },
    ],
    overview:
      "This body of work uses documentary practice to translate lived experience, community expertise and public interest issues into accessible visual stories. Rather than presenting film as standalone media, the project brings together interviews, campaign films and field documentation to show how storytelling can support trust, engagement and systems change.",
    approach:
      "The production approach combines sensitive interviewing, observational filming, lightweight location setups and editorial structure designed for clarity. The emphasis is on voice, context and social relevance rather than promotional aesthetics.",
    outcome:
      "The result is a portfolio of film work that supports public understanding, amplifies community perspectives and creates more memorable forms of communication across health and social sectors.",
  };

  const selectedWorks = [
    {
      slug: "vacci-nation",
      title: "Vacci-Nation",
      type: "Feature Film",
      description:
        "A public health film addressing vaccine hesitancy through community-centred communication.",
      link: "https://youtu.be/54kEGQShgEs",
    },
    {
      slug: "young-sutton-voices",
      title: "Young Sutton Voices - Understanding the Autism Spectrum",
      type: "Feature Film",
      description:
        "A youth-centred film exploring autism awareness, lived experience and inclusive dialogue.",
      link: "https://www.youtube.com/watch?v=wKq1nso9XbA",
    },
    {
      slug: "interview-vanessa-mccain",
      title: "Interview with Vanessa McCain",
      type: "Community Interview",
      description:
        "A conversation on resilience, advocacy, youth support and post-pandemic recovery.",
      link: "https://youtu.be/vL9ouRH6D0A",
    },
    {
      slug: "interview-abdurahman-sayed",
      title: "Interview with Abdurahman Sayed",
      type: "Community Interview",
      description:
        "A discussion on Grenfell recovery, faith-based support and culturally sensitive outreach.",
      link: "https://youtu.be/FCkgYwuSQiI",
    }, 
  ];

  const sharedImageCard = {
    borderRadius: "28px",
    overflow: "hidden",
    border: "1px solid rgba(255,255,255,0.08)",
    boxShadow: "0 20px 50px rgba(0,0,0,0.22)",
    background: "#020617",
  };

  const sharedImageStyle = {
    width: "100%",
    height: "100%",
    display: "block",
    aspectRatio: "4 / 3",
    objectFit: "cover",
  };

  const animatedBorderStyles = `
    @keyframes rotateGradient {
      0% { --angle: 0deg; }
      100% { --angle: 360deg; }
    }
    @property --angle {
      syntax: '<angle>';
      initial-value: 0deg;
      inherits: false;
    }
    .premium-border-card {
      position: relative;
      background: #0F1622;
      border-radius: 28px;
      transition: transform 0.3s, box-shadow 0.3s;
      isolation: isolate;
    }
    .premium-border-card::before {
      content: '';
      position: absolute;
      inset: -2px;
      border-radius: inherit;
      background: conic-gradient(from var(--angle), #60A5FA, #A855F7, #EC4899, #F97316, #60A5FA);
      animation: rotateGradient 4s linear infinite;
      z-index: -2;
    }
    .premium-border-card::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
      background: #0F1622;
      z-index: -1;
    }
    .premium-border-card:hover::before {
      filter: blur(3px);
      transition: filter 0.3s ease;
    }
  `;

  return (
    <section
      id="film"
      style={{
        width: "100%",
        minHeight: "100vh",
        padding: "140px 80px 100px",
        background: "#07111F",
        color: "white",
        boxSizing: "border-box",
      }}
    >
      <style>{animatedBorderStyles}</style>
      <div style={{ maxWidth: "1280px", margin: "0 auto" }}>
        <p
          style={{
            color: "#60A5FA",
            textTransform: "uppercase",
            letterSpacing: "1.4px",
            fontWeight: 700,
            marginBottom: "18px",
          }}
        >
          Film Project
        </p>

        <h1
          style={{
            fontSize: "76px",
            lineHeight: "0.96",
            letterSpacing: "-3px",
            margin: "0 0 20px",
            maxWidth: "980px",
          }}
        >
          {project.title}
        </h1>

        <p
          style={{
            color: "#CBD5E1",
            fontSize: "21px",
            lineHeight: "1.85",
            maxWidth: "780px",
            margin: "0 0 36px",
          }}
        >
          {project.subtitle}
        </p>

        <div
          style={{
            display: "flex",
            gap: "14px",
            flexWrap: "wrap",
            marginBottom: "42px",
          }}
        >
          {project.stats.map((item) => (
            <div
              key={item.label}
              style={{
                padding: "14px 18px",
                borderRadius: "999px",
                background: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(255,255,255,0.08)",
                color: "#E2E8F0",
                fontSize: "14px",
              }}
            >
              <span style={{ color: "#60A5FA", fontWeight: 700 }}>
                {item.label}:
              </span>{" "}
              {item.value}
            </div>
          ))}
        </div>

        <div
          className="premium-border-card"
          style={{
            marginBottom: "72px",
            borderRadius: "32px",
            overflow: "hidden",
            boxShadow: "0 35px 90px rgba(0,0,0,0.42)",
            padding: 0,
            background: "#020617",
            transform: "translateZ(0)",
            position: "relative",
            backgroundImage:
              "linear-gradient(#020617, #020617), conic-gradient(from 0deg, #60A5FA, #A855F7, #EC4899, #F97316, #60A5FA)",
            backgroundOrigin: "border-box",
            backgroundClip: "padding-box, border-box",
            border: "1px solid transparent",
            animation: "rotateGradient 4s linear infinite",
          }}
        >
          <img
            src="/kfENTON.JPG"
            alt="Film project collage showing interview, community and documentary scenes"
            style={{
              width: "100%",
              display: "block",
              aspectRatio: "16 / 8.5",
              objectFit: "cover",
              objectPosition: "center 18%",
            }}
          />
        </div>

        <div
          className="film-project-overview"
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "28px",
            marginBottom: "72px",
          }}
        >
          <div className="premium-border-card" style={{ padding: "30px" }}>
            <p style={sectionTag}>Project Overview</p>
            <p style={filmBodyText}>{project.overview}</p>
          </div>

          <div className="premium-border-card" style={{ padding: "30px" }}>
            <p style={sectionTag}>Approach</p>
            <p style={filmBodyText}>{project.approach}</p>
            <p style={{ ...sectionTag, marginTop: "24px" }}>Outcome</p>
            <p style={filmBodyText}>{project.outcome}</p>
          </div>
        </div>

        <div
          className="film-collage-grid"
          style={{
            marginBottom: "72px",
          }}
        >
          <div
            className="premium-border-card"
            style={{
              padding: "18px",
              overflow: "hidden",
              borderRadius: "32px",
              boxShadow: "0 35px 90px rgba(0,0,0,0.42)",
              background: "#020617",
              position: "relative",
              backgroundImage:
                "linear-gradient(#020617, #020617), conic-gradient(from 0deg, #60A5FA, #A855F7, #EC4899, #F97316, #60A5FA)",
              backgroundOrigin: "border-box",
              backgroundClip: "padding-box, border-box",
              border: "1px solid transparent",
              animation: "rotateGradient 4s linear infinite",
            }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "24px",
              }}
            >
              <div style={{ padding: 0, overflow: "hidden", borderRadius: "24px" }}>
                <img
                  src="/UYG.JPG"
                  alt="Collage of documentary interview and community footage"
                  style={sharedImageStyle}
                />
              </div>

              <div style={{ padding: 0, overflow: "hidden", borderRadius: "24px" }}>
                <img
                  src="/WhatsApp Image 2026-06-05 at 12.11.25.jpeg"
                  alt="Behind the scenes collage showing documentary filming process"
                  style={{ ...sharedImageStyle, objectPosition: "center 18%" }}
                />
              </div>
            </div>
          </div>
        </div>

        <div style={{ marginBottom: "72px" }}>
          <p style={sectionTag}>Selected Works</p>
          <h2
            style={{
              margin: "0 0 26px",
              fontSize: "44px",
              letterSpacing: "-1.6px",
            }}
          >
            Films within the project
          </h2>

          <div
            className="film-works-grid"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: "24px",
            }}
          >
            {selectedWorks.map((item) => (
              <a
                key={item.title}
                href={isFreeContent("film", item.slug) || subscriptionStatus === "active" ? item.link : `/film/${item.slug}`}
                target={isFreeContent("film", item.slug) || subscriptionStatus === "active" ? "_blank" : undefined}
                rel={isFreeContent("film", item.slug) || subscriptionStatus === "active" ? "noopener noreferrer" : undefined}
                onClick={(event) => {
                  if (isFreeContent("film", item.slug)) return;
                  event.preventDefault();
                  if (subscriptionStatus !== "active") {
                    window.location.assign(memberSignUpUrl(`/film/${item.slug}`));
                  }
                }}
                className="premium-border-card"
                style={{
                  textDecoration: "none",
                  color: "inherit",
                  padding: "24px",
                  display: "block",
                  transition: "transform 0.3s, box-shadow 0.3s",
                }}
              >
                {!isFreeContent("film", item.slug) && (
                  <span style={{ display: "inline-flex", marginBottom: 14, padding: "6px 10px", borderRadius: 999, border: "1px solid rgba(147,197,253,.22)", background: "rgba(96,165,250,.1)", color: "#BFDBFE", fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px" }}>Member</span>
                )}
                <div
                  style={{
                    borderRadius: "18px",
                    overflow: "hidden",
                    marginBottom: "18px",
                    border: "1px solid rgba(255,255,255,0.08)",
                    background: "#020617",
                  }}
                >
                  <img
                    src={`https://img.youtube.com/vi/${getYoutubeId(
                      item.link
                    )}/hqdefault.jpg`}
                    alt={`${item.title} YouTube thumbnail`}
                    style={{
                      width: "100%",
                      display: "block",
                      aspectRatio: "16 / 9",
                      objectFit: "cover",
                    }}
                  />
                </div>

                <p
                  style={{
                    color: "#60A5FA",
                    fontSize: "11px",
                    fontWeight: 800,
                    letterSpacing: "1.2px",
                    textTransform: "uppercase",
                    marginBottom: "12px",
                  }}
                >
                  {item.type}
                </p>

                <h3
                  style={{
                    margin: "0 0 12px",
                    fontSize: "28px",
                    lineHeight: "1.15",
                    letterSpacing: "-0.8px",
                    color: "white",
                  }}
                >
                  {item.title}
                </h3>

                <p
                  style={{
                    margin: 0,
                    color: "#CBD5E1",
                    lineHeight: "1.8",
                    fontSize: "15px",
                  }}
                >
                  {item.description}
                </p>

                <div
                  style={{
                    marginTop: "18px",
                    color: "#93C5FD",
                    fontWeight: 700,
                    fontSize: "15px",
                  }}
                >
                  Watch film →
                </div>
              </a>
            ))}
          </div>
        </div>

        <div
          className="premium-border-card"
          style={{
            padding: "18px",
            borderRadius: "32px",
            boxShadow: "0 35px 90px rgba(0,0,0,0.42)",
            background: "#020617",
            position: "relative",
            backgroundImage:
              "linear-gradient(#020617, #020617), conic-gradient(from 0deg, #60A5FA, #A855F7, #EC4899, #F97316, #60A5FA)",
            backgroundOrigin: "border-box",
            backgroundClip: "padding-box, border-box",
            border: "1px solid transparent",
            animation: "rotateGradient 4s linear infinite",
            marginBottom: "72px",
          }}
        >
          <div
            className="film-process-grid"
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "24px",
              alignItems: "stretch",
            }}
          >
            <div
              style={{
                height: "100%",
                display: "flex",
                padding: "0",
                overflow: "hidden",
                borderRadius: "24px",
              }}
            >
              <img
                src="/Capture98080.JPG"
                alt="Behind the scenes collage showing documentary filming process"
                style={sharedImageStyle}
              />
            </div>

            <div
              style={{
                padding: "30px",
                height: "100%",
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                borderRadius: "24px",
                background: "rgba(255,255,255,0.03)",
              }}
            >
              <p style={sectionTag}>Process</p>
              <h3
                style={{
                  margin: "0 0 16px",
                  fontSize: "36px",
                  letterSpacing: "-1px",
                }}
              >
                From fieldwork to final film
              </h3>

              <p style={filmBodyText}>
                The work combines documentary interviews, environmental detail,
                location-based observation and concise editing choices to hold
                attention while preserving context.
              </p>

              <ul
                style={{
                  margin: "18px 0 0",
                  paddingLeft: "20px",
                  color: "#E2E8F0",
                  lineHeight: "2",
                }}
              >
                <li>Interview-led narrative structure</li>
                <li>Community and environmental context shots</li>
                <li>Accessible, issue-led public storytelling</li>
                <li>Production adapted for live social settings</li>
                <li>6K internal raw camera workflow for greater image fidelity</li>
                <li>Multi-camera setup for broader coverage and continuity</li>
                <li>Variety of stabilisers for controlled movement</li>
                <li>Prime and zoom lens combinations for flexible framing</li>
                <li>Focus pulling for subject isolation and transitions</li>
                <li>Drone footage for scale, movement and location context</li>
              </ul>
            </div>
          </div>
        </div>

        {/* CTA Section at bottom */}
        <div style={{ marginTop: "100px", textAlign: "center" }}>
          <div className="premium-border-card" style={{ padding: "50px 30px" }}>
            <h2 style={{ fontSize: "42px", marginBottom: "20px" }}>
              Ready to bring your story to life?
            </h2>
            <p style={{ color: "#CBD5E1", maxWidth: "600px", margin: "0 auto 30px auto", fontSize: "18px" }}>
              Let's discuss how film can amplify your message and drive real change.
            </p>
            <a
              href="/request-quote?service=Other"
              style={{ ...primaryButton, textDecoration: "none" }}
            >
              Talk about your film project →
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- AUTOMATION PAGE ---------------- */

function WorkflowCarousel() {
  const slides = [
    {
      title: " Legacy Process",
      image: "/Old workflow.JPG",
      description: [
        " Workforce programmes, placements and application requests were managed through fragmented processes, creating administrative overhead, inconsistent data collection and limited visibility of service demand and performance.",
      ],
    },
    {
      title: " Digital Transformation",
      image: "/Transition.JPG",
      description: [
        " The service was redesigned into a structured digital workflow, replacing manual and email-based processes with automated request handling, centralised data management and standardised operational controls.",
      ],
    },
    {
      title: " Integrated Solution",
      image: "/New workflow.JPG",
      description: [
        " Power Automate, SharePoint and Power BI were brought together to create a connected digital ecosystem that automates workflow management, captures data in real time and provides end-to-end visibility across service delivery.",
      ],
    },
  ];

  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 5000);

    return () => clearInterval(interval);
  }, [slides.length]);

  const activeSlide = slides[activeIndex];

  const animatedBorderStyles = `
    @keyframes rotateGradient {
      0% { --angle: 0deg; }
      100% { --angle: 360deg; }
    }
    @property --angle {
      syntax: '<angle>';
      initial-value: 0deg;
      inherits: false;
    }
    .premium-border-card {
      position: relative;
      background: #0F1622;
      border-radius: 28px;
      transition: transform 0.3s, box-shadow 0.3s;
      isolation: isolate;
    }
    .premium-border-card::before {
      content: '';
      position: absolute;
      inset: -2px;
      border-radius: inherit;
      background: conic-gradient(from var(--angle), #60A5FA, #A855F7, #EC4899, #F97316, #60A5FA);
      animation: rotateGradient 4s linear infinite;
      z-index: -2;
    }
    .premium-border-card::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
      background: #0F1622;
      z-index: -1;
    }
    .premium-border-card:hover::before {
      filter: blur(3px);
      transition: filter 0.3s ease;
    }
  `;

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "1.2fr 0.8fr",
        gap: "28px",
        alignItems: "stretch",
      }}
      className="workflow-carousel-grid"
    >
      <style>{animatedBorderStyles}</style>
      <div
        className="premium-border-card"
        style={{
          position: "relative",
          borderRadius: "30px",
          overflow: "hidden",
          minHeight: "620px",
          padding: 0,
        }}
      >
        {slides.map((slide, index) => (
          <img
            key={slide.title}
            src={slide.image}
            alt={slide.title}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "contain",
              objectPosition: "center",
              display: "block",
              opacity: index === activeIndex ? 1 : 0,
              transform: index === activeIndex ? "scale(1)" : "scale(1.01)",
              transition: "opacity 700ms ease, transform 700ms ease",
              padding: "20px",
              background: "#020617",
            }}
          />
        ))}

        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(to top, rgba(7,17,31,0.18), rgba(7,17,31,0.04), rgba(7,17,31,0.01))",
            pointerEvents: "none",
          }}
        />

        <div
          style={{
            position: "absolute",
            top: "22px",
            left: "22px",
            display: "inline-flex",
            alignItems: "center",
            gap: "10px",
            padding: "12px 18px",
            borderRadius: "999px",
            background: "rgba(7,17,31,0.74)",
            backdropFilter: "blur(16px)",
            border: "1px solid rgba(147,197,253,0.22)",
            color: "#E2E8F0",
            fontSize: "12px",
            fontWeight: "800",
            letterSpacing: "1.1px",
            textTransform: "uppercase",
            zIndex: 4,
          }}
        >
          Workflow Transformation
        </div>
      </div>

      <div
        key={activeSlide.title}
        className="premium-border-card"
        style={{
          padding: "34px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          animation: "fadeCard 520ms ease",
        }}
      >
        <div>
          <p
            style={{
              color: "#60A5FA",
              fontSize: "12px",
              fontWeight: 800,
              letterSpacing: "1.5px",
              textTransform: "uppercase",
              marginBottom: "14px",
            }}
          >
            {activeSlide.title}
          </p>

          <h3
            style={{
              margin: "0 0 22px",
              fontSize: "40px",
              lineHeight: "1.05",
              letterSpacing: "-1.4px",
              color: "white",
            }}
          >
            {activeSlide.title}
          </h3>

          <div style={{ display: "grid", gap: "18px" }}>
            {activeSlide.description.map((text, index) => (
              <div
                key={`${activeSlide.title}-${index}`}
                style={{
                  padding: "18px 20px",
                  borderRadius: "20px",
                  background: "rgba(255,255,255,0.04)",
                  border: "1px solid rgba(255,255,255,0.06)",
                }}
              >
                <p
                  style={{
                    margin: 0,
                    color: "#CBD5E1",
                    fontSize: "16px",
                    lineHeight: "1.85",
                  }}
                >
                  {text}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div
          style={{
            marginTop: "30px",
            display: "flex",
            gap: "10px",
            alignItems: "center",
          }}
        >
          {slides.map((slide, index) => (
            <button
              key={slide.title}
              onClick={() => setActiveIndex(index)}
              aria-label={`Show ${slide.title} slide`}
              style={{
                width: index === activeIndex ? "34px" : "12px",
                height: "12px",
                borderRadius: "999px",
                border: "none",
                cursor: "pointer",
                background:
                  index === activeIndex
                    ? "linear-gradient(90deg,#2563EB,#60A5FA)"
                    : "rgba(255,255,255,0.18)",
                boxShadow:
                  index === activeIndex
                    ? "0 0 18px rgba(59,130,246,0.28)"
                    : "none",
                transition: "all 260ms ease",
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function AutomationImageCarousel() {
  const images = [
    "/Old workflow.JPG",
    "/Transition.JPG",
    "/New workflow.JPG",
    "/dashboard 1.JPG"
  ];

  const slides = [
  {
    title: "Old Workflow",
    description: [
      "Applications and requests were managed across multiple routes including placements, internships, work experience and observerships.",
      "The process relied on manual handling, inconsistent data capture and limited visibility of demand, activity and outcomes."
    ]
  },
  {
    title: "Transition",
    description: [
      "The process was redesigned to streamline requests through a structured digital pathway.",
      "Applications moved from email-driven workflows to automated forms, centralised data collection and standardised processing."
    ]
  },
  {
    title: "New Workflow",
    description: [
      "Power Automate, SharePoint and Power BI were combined to create an integrated ecosystem.",
      "Requests are routed automatically, data is captured in real time and dashboards provide live operational intelligence for decision-makers."
    ]
  },
  {
    title: " Operational Intelligence",
    description: [
      " Live reporting and workforce analytics provide actionable insight into application volumes, demographic trends and programme activity, enabling data-driven decision-making, improved resource planning and more effective service delivery..",
    ]
  }
];
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % images.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [images.length]);

  const animatedBorderStyles = `
    @keyframes rotateGradient {
      0% { --angle: 0deg; }
      100% { --angle: 360deg; }
    }
    @property --angle {
      syntax: '<angle>';
      initial-value: 0deg;
      inherits: false;
    }
    .premium-border-card {
      position: relative;
      background: #0F1622;
      border-radius: 28px;
      transition: transform 0.3s, box-shadow 0.3s;
      isolation: isolate;
    }
    .premium-border-card::before {
      content: '';
      position: absolute;
      inset: -2px;
      border-radius: inherit;
      background: conic-gradient(from var(--angle), #60A5FA, #A855F7, #EC4899, #F97316, #60A5FA);
      animation: rotateGradient 4s linear infinite;
      z-index: -2;
    }
    .premium-border-card::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
      background: #0F1622;
      z-index: -1;
    }
    .premium-border-card:hover::before {
      filter: blur(3px);
      transition: filter 0.3s ease;
    }
  `;

  return (
    <>
      <style>{animatedBorderStyles}</style>
      <div
        className="premium-border-card"
        style={{
          position: "relative",
          width: "100%",
          minHeight: "clamp(600px, 70vh, 900px)",
          borderRadius: "30px",
          overflow: "hidden",
          background: "#020617",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 30px 80px rgba(0,0,0,0.35), 0 0 0 1px rgba(96,165,250,0.08)"
        }}
      >
        {images.map((src, index) => (
          <img
            key={src}
            src={src}
            alt="Automation workflow visual"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "contain",
              objectPosition: "center",
              display: "block",
              opacity: index === activeIndex ? 1 : 0,
              transition: "opacity 700ms ease",
              padding: "28px",
              background: "#020617"
            }}
          />
        ))}

        <div
          style={{
            position: "absolute",
            bottom: "16px",
            display: "flex",
            gap: "8px",
            zIndex: 3
          }}
        >
          {images.map((_, i) => (
            <button
              key={i}
              onClick={() => setActiveIndex(i)}
              aria-label={`Show workflow image ${i + 1}`}
              style={{
                width: i === activeIndex ? "22px" : "8px",
                height: "8px",
                borderRadius: "999px",
                border: "none",
                background:
                  i === activeIndex
                    ? "linear-gradient(90deg,#2563EB,#60A5FA)"
                    : "rgba(255,255,255,0.3)",
                cursor: "pointer",
                transition: "all 200ms ease"
              }}
            />
          ))}
        </div>
      </div>

      <div
        key={activeIndex}
        className="premium-border-card"
        style={{
          margin: "24px auto 0",
          width: "100%",
          padding: "28px",
          animation: "fadeCard 500ms ease",
        }}
      >
        <p
          style={{
            color: "#60A5FA",
            fontSize: "12px",
            fontWeight: "800",
            letterSpacing: "1.4px",
            textTransform: "uppercase",
            marginBottom: "12px"
          }}
        >
          {slides[activeIndex].title}
        </p>

        <h3
          style={{
            margin: "0 0 18px",
            fontSize: "32px",
            color: "white",
            letterSpacing: "-1px"
          }}
        >
          {slides[activeIndex].title}
        </h3>

        <div style={{ display: "grid", gap: "14px" }}>
          {slides[activeIndex].description.map((text, i) => (
            <p
              key={i}
              style={{
                margin: 0,
                color: "#CBD5E1",
                fontSize: "16px",
                lineHeight: "1.8"
              }}
            >
              {text}
            </p>
          ))}
        </div>
      </div>
    </>
  );
}

function AgentCapabilityIcon({ type, index }) {
  const gradientId = `agent-capability-gradient-${index}`;
  const common = {
    fill: "none",
    stroke: `url(#${gradientId})`,
    strokeWidth: 1.5,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };
  const paths = {
    strategy: <><path d="M12 3 4 7v4c0 5 3.5 9.5 8 10 4.5-.5 8-5 8-10V7l-8-4Z" {...common} /><path d="M8 10h8M8 14h5" {...common} /></>,
    development: <><rect x="4" y="5" width="16" height="14" rx="2" {...common} /><path d="m9 10-2 2 2 2m6-4 2 2-2 2m-2-5-2 6" {...common} /></>,
    knowledge: <><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Z" {...common} /><path d="M5 16a3 3 0 0 1 3-3h11M9 8h6m-6 4h4" {...common} /></>,
    workflow: <><rect x="3" y="4" width="6" height="5" rx="1" {...common} /><rect x="15" y="15" width="6" height="5" rx="1" {...common} /><path d="M9 6.5h3a3 3 0 0 1 3 3V15m-3-3 3 3 3-3" {...common} /></>,
    integration: <><circle cx="6" cy="12" r="2.5" {...common} /><circle cx="18" cy="6" r="2.5" {...common} /><circle cx="18" cy="18" r="2.5" {...common} /><path d="m8.3 10.9 7.4-3.8m-7.4 6 7.4 3.8" {...common} /></>,
    oversight: <><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" {...common} /><circle cx="12" cy="12" r="2.5" {...common} /></>,
    governance: <><path d="M12 3 4 7v4c0 5 3.5 9.5 8 10 4.5-.5 8-5 8-10V7l-8-4Z" {...common} /><path d="m9 12 2 2 4-4" {...common} /></>,
    evaluation: <><path d="M4 19V5m0 14h17" {...common} /><path d="m7 15 4-4 3 2 5-6m-3 0h3v3" {...common} /></>,
  };

  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {paths[type]}
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="100%" stopColor="#A855F7" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function AutomationAIPage() {
  const isMobile = useIsMobile();
  const surfaceCard = {
    background: "rgba(255,255,255,0.05)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: "28px",
    padding: "30px",
    boxShadow: "0 20px 50px rgba(0,0,0,0.22)",
    backdropFilter: "blur(14px)",
    transition: "transform 0.3s, border-color 0.3s, box-shadow 0.3s",
  };

  const mediaCard = {
    overflow: "hidden",
    borderRadius: "28px",
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.04)",
    boxShadow: "0 20px 50px rgba(0,0,0,0.22)",
  };

  const chipStyle = {
    padding: "12px 16px",
    borderRadius: "999px",
    background: "rgba(255,255,255,0.05)",
    border: "1px solid rgba(255,255,255,0.08)",
    color: "#E2E8F0",
    fontSize: "13px",
    fontWeight: 600,
  };

  const listStyle = {
    margin: 0,
    paddingLeft: "20px",
    color: "#CBD5E1",
    lineHeight: 2,
    fontSize: "15px",
  };

  const promptCard = {
    padding: "16px 18px",
    borderRadius: "18px",
    background: "rgba(255,255,255,0.05)",
    border: "1px solid rgba(255,255,255,0.08)",
    color: "#E2E8F0",
    fontSize: "15px",
    lineHeight: 1.7,
  };

  const animatedBorderStyles = `
    @keyframes rotateGradient {
      0% { --angle: 0deg; }
      100% { --angle: 360deg; }
    }
    @property --angle {
      syntax: '<angle>';
      initial-value: 0deg;
      inherits: false;
    }
    .premium-border-card {
      position: relative;
      background: #0F1622;
      border-radius: 28px;
      transition: transform 0.3s, box-shadow 0.3s;
      isolation: isolate;
    }
    .premium-border-card::before {
      content: '';
      position: absolute;
      inset: -2px;
      border-radius: inherit;
      background: conic-gradient(from var(--angle), #60A5FA, #A855F7, #EC4899, #F97316, #60A5FA);
      animation: rotateGradient 4s linear infinite;
      z-index: -2;
    }
    .premium-border-card::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
      background: #0F1622;
      z-index: -1;
    }
    .premium-border-card:hover::before {
      filter: blur(3px);
      transition: filter 0.3s ease;
    }
  `;

  return (
    <section
      style={{
        width: "100%",
        minHeight: "100vh",
        padding: "140px 80px 100px",
        background: "#07111F",
        color: "white",
        boxSizing: "border-box"
      }}
    >
      <style>{animatedBorderStyles}</style>
      <div style={{ maxWidth: "1380px", margin: "0 auto" }}>
        <p
          style={{
            color: "#60A5FA",
            fontWeight: 700,
            letterSpacing: "1.5px",
            textTransform: "uppercase",
            marginBottom: "20px"
          }}
        >
          Automation AI
        </p>
        <h1
          style={{
            fontSize: "84px",
            lineHeight: 0.95,
            letterSpacing: "-4px",
            maxWidth: "1000px",
            margin: "0 0 28px"
          }}
        >
          Building intelligent systems that remove friction.
        </h1>

        <p
          style={{
            maxWidth: "820px",
            fontSize: "22px",
            lineHeight: 1.9,
            color: "#CBD5E1",
            marginBottom: "90px"
          }}
        >
          We design digital solutions and AI agents that connect people to trusted knowledge, support real work and fit responsibly into everyday services. From discovery and development to evaluation and ongoing optimisation, each solution is shaped around your users, data and governance needs.
        </p>

        <div
          className="premium-border-card"
          style={{
            marginBottom: "100px",
            padding: "48px",
          }}
        >
          <p style={sectionTag}>Featured Build</p>
          <h2
            style={{
              fontSize: "52px",
              margin: "0 0 24px",
              letterSpacing: "-1.8px",
              color: "white"
            }}
          >
            End-to-End Workforce Automation
          </h2>

          <div
            className="automation-feature-grid"
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr 1fr",
              gap: "24px",
              marginBottom: "28px"
            }}
          >
            <div
              key="Challenge"
              className="premium-border-card"
              style={{
                padding: "24px",
              }}
            >
              <h3 style={{ margin: "0 0 12px", fontSize: "24px", color: "white" }}>Challenge</h3>
              <p style={automationText}>
                Disparate processes and manual handling created inefficiencies, inconsistent user experiences and limited oversight of operational performance.
              </p>
            </div>

            <div
              key="Solution"
              className="premium-border-card"
              style={{
                padding: "24px",
              }}
            >
              <h3 style={{ margin: "0 0 12px", fontSize: "24px", color: "white" }}>Solution</h3>
              <p style={automationText}>
                An integrated digital service was developed to streamline workflows, automate key processes and provide a single source of truth for operational management.
              </p>
            </div>

            <div
              key="Outcome"
              className="premium-border-card"
              style={{
                padding: "24px",
              }}
            >
              <h3 style={{ margin: "0 0 12px", fontSize: "24px", color: "white" }}>Outcome</h3>
              <p style={automationText}>
                The solution improved efficiency, strengthened governance, enhanced visibility of service activity and enabled more effective, data-driven decision-making.
              </p>
            </div>
          </div>
          <div style={mediaCard}>
            <AutomationImageCarousel />
          </div>
        </div>

        <div
          className="premium-border-card"
          style={{
            padding: "42px",
            marginBottom: "80px",
          }}
        >
          <p style={sectionTag}>Copilot Studio</p>
          <h2
            style={{
              margin: "0 0 18px",
              fontSize: "48px",
              lineHeight: 1.08,
              letterSpacing: "-2px",
              color: "white",
              maxWidth: "700px"
            }}
          >
            Copilot experiences for service delivery
          </h2>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "0.8fr 1.2fr",
              gap: "28px",
              alignItems: "start"
            }}
            className="workflow-carousel-grid"
          >
            <div>
              <p style={{ ...automationText, marginBottom: "22px" }}>
                We design conversational experiences in agentic workflowa around real user journeys: grounded in approved content, connected to the right workflows, and clear about when a person should step in. The interface below illustrates one way an organisation could guide users through support and service tasks.
                Example use cases:
              </p>

              <div style={{ display: "grid", gap: "14px" }}>
                <div style={promptCard}> How can workforce automation streamline service delivery and operational processes?</div>
                <div style={promptCard}> How does the digital assistant support users with information, guidance and task completion?</div>
                <div style={promptCard}> How can interactive workflow experiences accelerate approvals, communications and service requests?</div>
              </div>
            </div>

            <div
              className="premium-border-card"
              style={{
                overflow: "hidden",
                boxShadow: "0 20px 50px rgba(0,0,0,0.22)",
                padding: 0,
              }}
            >
              <div
                style={{
                  padding: "18px 22px",
                  borderBottom: "1px solid rgba(255,255,255,0.08)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  background: "rgba(255,255,255,0.03)"
                }}
              >
                <strong style={{ color: "white", fontSize: "15px" }}>Service agent concept</strong>
                <span style={{ color: "#93C5FD", fontSize: "13px", fontWeight: 700 }}>Illustrative</span>
              </div>

              <div
                style={{
                  padding: "22px",
                  display: "grid",
                  gap: "16px"
                }}
              >
                <div
                  style={{
                    maxWidth: "85%",
                    padding: "16px 18px",
                    borderRadius: "20px",
                    borderTopLeftRadius: "8px",
                    background: "rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.08)",
                    color: "#E2E8F0",
                    lineHeight: 1.7,
                    fontSize: "15px"
                  }}
                >
                  Hello. I can help explain the workflow, show how the Teams cards fit into the
                  process, or outline what the AI agents are designed to support.
                </div>

                <div
                  style={{
                    maxWidth: "78%",
                    marginLeft: "auto",
                    padding: "16px 18px",
                    borderRadius: "20px",
                    borderTopRightRadius: "8px",
                    background: "linear-gradient(90deg, #2563EB, #60A5FA)",
                    color: "white",
                    lineHeight: 1.7,
                    fontSize: "15px"
                  }}
                >
                  How does the automation improve the process?
                </div>

                <div
                  style={{
                    maxWidth: "85%",
                    padding: "16px 18px",
                    borderRadius: "20px",
                    borderTopLeftRadius: "8px",
                    background: "rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.08)",
                    color: "#E2E8F0",
                    lineHeight: 1.7,
                    fontSize: "15px"
                  }}
                >
                  It reduces fragmented manual handling by introducing structured intake,
                  automated routing, centralised data capture and clearer reporting.
                  That creates better consistency, visibility and efficiency across the workflow.
                </div>
              </div>

              <div
                style={{
                  padding: "18px 22px",
                  borderTop: "1px solid rgba(255,255,255,0.08)",
                  display: "flex",
                  gap: "12px",
                  alignItems: "center"
                }}
              >
                <div
                  style={{
                    flex: 1,
                    minHeight: "48px",
                    borderRadius: "999px",
                    border: "1px solid rgba(255,255,255,0.08)",
                    display: "flex",
                    alignItems: "center",
                    padding: "0 16px",
                    color: "#94A3B8",
                    fontSize: "14px",
                    background: "rgba(255,255,255,0.04)"
                  }}
                >
                  Type a question for the demo assistant…
                </div>

                <button
                  type="button"
                  aria-label="Send message"
                  style={{
                    width: "48px",
                    height: "48px",
                    borderRadius: "999px",
                    border: "none",
                    background: "linear-gradient(90deg, #2563EB, #60A5FA)",
                    color: "white",
                    fontWeight: 700,
                    cursor: "pointer"
                  }}
                >
                  ↑
                </button>
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            marginBottom: "80px",
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "28px",
            alignItems: "stretch",
          }}
          className="automation-gallery-grid"
        >
          <div>
            <p style={sectionTag}>Copilot Studio & AI Agents</p>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 18 }}>
              <img
                src="/copilot-studio-agent.png"
                alt="Microsoft Copilot Studio agent logo"
                style={{ width: 48, height: 48, objectFit: "contain" }}
              />
              <div>
                <div style={{ color: "#F8FAFC", fontWeight: 800, fontSize: 15 }}>Microsoft Copilot Studio</div>
                <div style={{ color: "#94A3B8", fontSize: 12 }}>Agent design, development & evaluation</div>
              </div>
            </div>
            <h2
              style={{
                margin: "0 0 18px",
                fontSize: "46px",
                letterSpacing: "-1.6px",
                color: "white"
              }}
            >
              Agents built for real work
            </h2>
            <div className="premium-border-card" style={{ padding: 24, display: "flex", flexDirection: "column", justifyContent: "center", minHeight: isMobile ? undefined : 520 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
                {[
                  { label: "Agent Strategy", icon: "strategy" },
                  { label: "Agent Development", icon: "development" },
                  { label: "Knowledge Grounding", icon: "knowledge" },
                  { label: "Workflow Automation", icon: "workflow" },
                  { label: "Actions & Integrations", icon: "integration" },
                  { label: "Human Oversight", icon: "oversight" },
                  { label: "Governance & Controls", icon: "governance" },
                  { label: "Evaluation & Optimisation", icon: "evaluation" },
                ].map((item, index) => (
                  <div key={item.label} style={{ display: "flex", gap: 12, alignItems: "center", padding: "12px 14px", borderRadius: 12, background: "linear-gradient(180deg, rgba(255,255,255,0.025), rgba(255,255,255,0.01))", border: "1px solid rgba(255,255,255,0.06)", minHeight: 64 }}>
                    <div style={{ width: 44, height: 44, flexShrink: 0, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg, rgba(96,165,250,0.18), rgba(168,85,247,0.12))", border: "1px solid rgba(147,197,253,0.16)" }}>
                      <AgentCapabilityIcon type={item.icon} index={index} />
                    </div>
                    <div style={{ color: "#E2E8F0", fontSize: 15, fontWeight: 700 }}>{item.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div
            className="premium-border-card"
            style={{
              height: "100%",
              padding: "30px",
              minHeight: isMobile ? undefined : 520,
            }}
          >
            <p style={sectionTag}>Platform Capabilities</p>
            <h3
              style={{
                margin: "0 0 18px",
                fontSize: "32px",
                letterSpacing: "-1px",
                color: "white"
              }}
            >
              Design, develop, evaluate and improve
            </h3>
            <ul style={listStyle}>
              <li>Agent strategy begins with clear user needs, service outcomes, and a defined role for each agent.</li>
              <li>Agent development turns that strategy into focused agentic experiences with bounded instructions and approved actions.</li>
              <li>Knowledge grounding connects agents to relevant, permission-aware organisational content and helps keep responses tied to trusted sources.</li>
              <li>Workflow automation links conversations to practical tasks across Teams, Power Platform, and approved business systems.</li>
              <li>Actions and integrations are designed with appropriate permissions, validation, and clear feedback to users.</li>
              <li>Human oversight defines when an agent should pause, escalate, or hand work to a person.</li>
              <li>Governance and controls address access, data handling, monitoring, usage, and change management.</li>
              <li>Evaluation and optimisation review quality, safety, completion, latency, token usage, and cost per task over time.</li>
            </ul>
          </div>
        </div>

        <div
          style={{
            marginBottom: "100px",
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "28px"
          }}
          className="automation-capability-grid"
        >
          <div>
            <p style={sectionTag}>Connected Workflows</p>
            <h2
              style={{
                margin: "0 0 18px",
                fontSize: "46px",
                letterSpacing: "-1.6px",
                color: "white"
              }}
            >
              Workflows across Teams and Copilot
            </h2>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 18 }}>
              <img
                src="/workflow-agent.png"
                alt="Microsoft workflow logo"
                style={{ width: 48, height: 48, objectFit: "contain" }}
              />
              <div>
                <div style={{ color: "#F8FAFC", fontWeight: 800, fontSize: 15 }}>Microsoft 365 workflows</div>
                <div style={{ color: "#94A3B8", fontSize: 12 }}>Teams · Copilot Studio · Power Platform</div>
              </div>
            </div>

            <div className="premium-border-card" style={{ overflow: "hidden", padding: 0 }}>
              <img
                src="/adaptive-card.gif"
                alt="Adaptive Cards Demo"
                style={{
                  width: "100%",
                  display: "block",
                  aspectRatio: "16 / 10",
                  objectFit: "contain",
                  background: "#020617"
                }}
              />
            </div>
          </div>

          <div
            className="premium-border-card"
            style={{
              height: "100%",
              padding: "30px",
              minHeight: isMobile ? undefined : 420,
            }}
          >
            <p style={sectionTag}>Connected service workflows</p>
            <h3
              style={{
                margin: "0 0 18px",
                fontSize: "32px",
                letterSpacing: "-1px",
                color: "white"
              }}
            >
              Integrated Service Delivery
            </h3>

            <div
              style={{
                display: "flex",
                gap: "12px",
                flexWrap: "wrap",
                marginBottom: "22px"
              }}
            >
              <div style={chipStyle}>Integrated workflow management</div>
              <div style={chipStyle}>Streamlined user journeys</div>
              <div style={chipStyle}>Reduced administrative overhead</div>
              <div style={chipStyle}>Faster service delivery</div>
              <div style={chipStyle}>Scalable digital solutions</div>
            </div>

            <p style={automationText}>
              Connect Teams, Copilot agents and Power Platform automation in one coherent service journey. Staff can start or approve work in Teams, use Copilot to find guidance or complete supported tasks, and pass structured actions into connected workflows, with clear handoffs, status visibility and human oversight.
            </p>
          </div>
        </div>

        <div style={{ marginTop: "80px", textAlign: "center" }}>
          <div className="premium-border-card" style={{ padding: "50px 30px" }}>
            <h2 style={{ fontSize: "42px", marginBottom: "20px" }}>Ready to automate and transform your operations?</h2>
            <p style={{ color: "#CBD5E1", maxWidth: "600px", margin: "0 auto 30px auto", fontSize: "18px" }}>Let's build an intelligent digital solution tailored to your organisation.</p>
            <a href="/request-quote?service=Process%20Automation" style={{ ...primaryButton, textDecoration: "none" }}>Talk through your workflow →</a>
          </div>
        </div>
      </div>
    </section>
  );
}

function TrainingPathIcon({ type }) {
  const gradientId = `training-path-${type}`;
  const stroke = `url(#${gradientId})`;
  const common = {
    fill: "none",
    stroke,
    strokeWidth: 1.7,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };
  const paths = {
    basics: <><path d="M12 3 13.8 9.2 20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8L12 3Z" {...common} /><path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" {...common} /></>,
    solution: <><circle cx="6" cy="6" r="2" {...common} /><circle cx="18" cy="18" r="2" {...common} /><path d="M8 6h4a4 4 0 0 1 4 4v4a4 4 0 0 0 4 4M14 10h4m-2-2 2 2-2 2" {...common} /></>,
    agents: <><rect x="4" y="6" width="16" height="13" rx="3" {...common} /><path d="M12 3v3m-4 6h.01M16 12h.01M9 16h6m-8 3v2m10-2v2" {...common} /><path d="M2 10v5m20-5v5" {...common} /></>,
  };

  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {paths[type]}
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="100%" stopColor="#A855F7" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function TrainingPage() {
  const isMobile = useIsMobile();
  const [expandedPath, setExpandedPath] = useState(null);
  const containerStyle = {
    width: "100%",
    minHeight: "100vh",
    padding: isMobile ? "118px 18px 64px" : "150px 56px 100px",
    background: "#07111F",
    color: "white",
    boxSizing: "border-box",
  };
  const cardStyle = {
    padding: isMobile ? "24px" : "30px",
    borderRadius: 22,
    background: "linear-gradient(145deg, rgba(15,23,42,0.96), rgba(11,20,34,0.92))",
    border: "1px solid rgba(148,163,184,0.14)",
    boxShadow: "0 20px 50px rgba(2,6,23,0.22)",
  };
  const learningPaths = [
    {
      icon: "basics",
      level: "A friendly first step",
      title: "AI basics, without the overwhelm",
      description: "New to AI? Start with what it is, where it can support work and when a person should review its output. Explore simple prompts and everyday examples using accessible tools.",
      outcomes: ["Understand AI in everyday language", "Try prompts you can use straight away", "Learn to check answers and use AI thoughtfully"],
    },
    {
      icon: "solution",
      level: "For teams with a real challenge",
      title: "Turn an idea into a useful solution",
      description: "Learn how to start with a real service need, then think through the people, information and steps involved. Build a clear picture of what an end-to-end AI solution could look like before jumping into tools.",
      outcomes: ["Choose the right problem to solve", "Map processes, people, data and safeguards", "Plan how to test, improve and introduce a solution"],
    },
    {
      icon: "agents",
      level: "For teams exploring agents",
      title: "Copilot Studio and agent workflows",
      description: "Explore how an AI agent can use trusted information, connect with actions and support everyday team workflows, with clear opportunities for people to guide and review the work.",
      outcomes: ["Understand the agent journey from idea to use", "Explore knowledge, workflows and integrations", "Plan for testing, oversight and improvement"],
    },
  ];

  return (
    <section style={containerStyle}>
      <div style={{ maxWidth: 1240, margin: "0 auto" }}>
        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1.1fr 0.9fr", gap: isMobile ? 32 : 64, alignItems: "center", marginBottom: 92 }}>
          <div>
            <p style={{ ...sectionTag, textTransform: "uppercase", letterSpacing: "1.5px" }}>AI learning & team development</p>
            <h1 style={{ fontSize: isMobile ? 46 : 72, lineHeight: 1.02, letterSpacing: "-3px", margin: "0 0 24px", maxWidth: 760 }}>
              Build AI confidence, step by step.
            </h1>
            <p style={{ color: "#CBD5E1", fontSize: isMobile ? 18 : 19, lineHeight: 1.6, maxWidth: 700, margin: "0 0 22px" }}>
              Our trainers began exploring AI with freely available tools, growing through curiosity and practice. Today, they design AI workflows and end-to-end systems. Supportive, hands-on training helps learners build confidence and apply new skills at their own pace.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              <a href="/request-quote?service=AI%20Training" style={{ ...primaryButton, textDecoration: "none", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                Have a friendly chat →
              </a>
              <a href="#training-pathways" style={{ ...secondaryButton, textDecoration: "none", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                Explore learning paths
              </a>
            </div>
          </div>
          <div style={{ position: "relative", minHeight: isMobile ? 260 : 430 }}>
            <div style={{ position: "absolute", inset: isMobile ? "0 0 12px 12px" : "0 0 22px 22px", borderRadius: 28, background: "linear-gradient(145deg, rgba(96,165,250,0.28), rgba(168,85,247,0.14))" }} />
            <img
              src="/automation-training.jpg"
              alt="People learning together in an interactive workshop"
              className="training-gradient-border"
              style={{ position: "relative", width: "100%", height: isMobile ? 280 : 430, objectFit: "cover", borderRadius: 28, display: "block", border: "1px solid rgba(191,219,254,0.2)", boxShadow: "0 30px 70px rgba(0,0,0,0.3)" }}
              loading="lazy"
            />
            <div style={{ position: "absolute", left: isMobile ? 12 : -24, bottom: isMobile ? -16 : 28, maxWidth: 310, padding: "18px 20px", borderRadius: 18, background: "rgba(10,20,36,0.94)", border: "1px solid rgba(147,197,253,0.2)", boxShadow: "0 18px 44px rgba(2,6,23,0.38)" }}>
              <div style={{ color: "#93C5FD", fontSize: 12, fontWeight: 800, letterSpacing: "1px", textTransform: "uppercase", marginBottom: 6 }}>You can start here</div>
              <div style={{ color: "#F8FAFC", fontSize: 15, lineHeight: 1.6 }}>Start with the tools you have. Build your skills as your curiosity grows.</div>
            </div>
          </div>
        </div>

        <div id="training-pathways" style={{ marginBottom: 96, scrollMarginTop: 120 }}>
          <p style={{ ...sectionTag, textTransform: "uppercase" }}>Choose your starting point</p>
          <h2 style={{ fontSize: isMobile ? 34 : 48, letterSpacing: "-1.8px", lineHeight: 1.1, margin: "0 0 34px", maxWidth: 740 }}>
            Find the right first step for you.
          </h2>
          <div style={{ display: "grid", gap: 12, maxWidth: 920 }}>
            {learningPaths.map((path) => {
              const isExpanded = expandedPath === path.icon;
              const panelId = `training-path-panel-${path.icon}`;
              return (
                <article key={path.icon} className="training-gradient-border" style={{ ...cardStyle, padding: isMobile ? 18 : 22 }}>
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    aria-controls={panelId}
                    onClick={() => setExpandedPath(isExpanded ? null : path.icon)}
                    style={{ display: "flex", width: "100%", alignItems: "center", gap: 14, padding: 0, border: 0, background: "transparent", color: "inherit", textAlign: "left", cursor: "pointer" }}
                  >
                    <span style={{ width: 46, height: 46, flex: "0 0 auto", display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: 13, background: "linear-gradient(135deg, rgba(96,165,250,0.18), rgba(168,85,247,0.12))", border: "1px solid rgba(147,197,253,0.18)" }}>
                      <TrainingPathIcon type={path.icon} />
                    </span>
                    <span style={{ flex: 1 }}>
                      <span style={{ display: "block", color: "#93C5FD", fontSize: 12, fontWeight: 700, letterSpacing: "0.5px", marginBottom: 4 }}>{path.level}</span>
                      <span style={{ display: "block", color: "#F8FAFC", fontSize: isMobile ? 19 : 22, fontWeight: 750, lineHeight: 1.25 }}>{path.title}</span>
                    </span>
                    <span aria-hidden="true" style={{ color: "#93C5FD", fontSize: 24, lineHeight: 1, transform: isExpanded ? "rotate(45deg)" : "none", transition: "transform 160ms ease" }}>+</span>
                  </button>
                  {isExpanded && (
                    <div id={panelId} style={{ margin: "20px 0 0 60px", animation: "fadeCard 180ms ease" }}>
                      <p style={{ color: "#CBD5E1", lineHeight: 1.75, fontSize: 15, margin: "0 0 14px" }}>{path.description}</p>
                      <ul style={{ color: "#CBD5E1", paddingLeft: 19, lineHeight: 1.8, fontSize: 14, margin: 0 }}>
                        {path.outcomes.map((outcome) => <li key={outcome} style={{ paddingLeft: 3, marginBottom: 7 }}>{outcome}</li>)}
                      </ul>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "0.9fr 1.1fr", gap: 20, alignItems: "stretch", marginBottom: 88 }}>
          <div className="training-gradient-border" style={{ ...cardStyle, background: "linear-gradient(145deg, rgba(30,58,138,0.28), rgba(15,23,42,0.96))" }}>
            <p style={{ ...sectionTag, textTransform: "uppercase" }}>Why learn with me</p>
            <h2 style={{ color: "#F8FAFC", fontSize: isMobile ? 30 : 38, letterSpacing: "-1.4px", lineHeight: 1.14, margin: "0 0 18px" }}>
              Clear, engaging and grounded in real work.
            </h2>
            <p style={{ color: "#CBD5E1", fontSize: 16, lineHeight: 1.85, margin: 0 }}>
              ImpactQi’s trainer is a trained public speaker with years of experience in public-sector data analysis and AI. He explains complex ideas clearly, connects them to real service challenges and welcomes questions at every stage. Learners can expect useful examples, practical exercises and clear, accessible language.
            </p>
          </div>
          <div className="training-gradient-border" style={{ ...cardStyle }}>
            <p style={{ ...sectionTag, textTransform: "uppercase" }}>Training with purpose</p>
            <div style={{ display: "grid", gap: 18 }}>
              {[
                ["Build confidence as you go", "Start with the basics, explore at a comfortable pace and ask questions as you learn. Everyone can build confidence through practice."],
                ["Make it useful for your work", "Examples and activities can be shaped around your team, service context, current tools and priorities."],
                ["Learn to use AI thoughtfully", "Explore where AI can help, how to review its answers and how privacy and human judgement support responsible use."],
              ].map(([title, text]) => (
                <div key={title} style={{ display: "grid", gridTemplateColumns: "12px 1fr", gap: 14, alignItems: "start" }}>
                  <span style={{ width: 9, height: 9, borderRadius: "50%", background: "linear-gradient(135deg,#60A5FA,#A855F7)", marginTop: 7 }} />
                  <div>
                    <h3 style={{ color: "#F8FAFC", fontSize: 17, margin: "0 0 5px" }}>{title}</h3>
                    <p style={{ color: "#94A3B8", fontSize: 14, lineHeight: 1.7, margin: 0 }}>{text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="training-gradient-border" style={{ padding: isMobile ? "30px 22px" : "48px 56px", borderRadius: 28, border: "1px solid rgba(96,165,250,0.22)", background: "radial-gradient(ellipse at top right, rgba(37,99,235,0.18), transparent 50%), linear-gradient(135deg, #0F1B2D, #0A1422)", display: "flex", flexDirection: isMobile ? "column" : "row", alignItems: isMobile ? "flex-start" : "center", justifyContent: "space-between", gap: 24 }}>
          <div>
            <p style={{ ...sectionTag, textTransform: "uppercase", marginBottom: 10 }}>For teams and groups</p>
            <h2 style={{ color: "#F8FAFC", fontSize: isMobile ? 29 : 38, letterSpacing: "-1.3px", lineHeight: 1.15, margin: "0 0 12px" }}>Learn together. Make it relevant to your work.</h2>
            <p style={{ color: "#CBD5E1", fontSize: 16, lineHeight: 1.75, maxWidth: 700, margin: 0 }}>
              Sessions can be shaped for your audience, from introductory briefings to hands-on team workshops. Discounted rates are available for group bookings. Share your group size, goals and preferred format to discuss suitable options.
            </p>
          </div>
          <a href="/request-quote?service=AI%20Training" style={{ ...primaryButton, flexShrink: 0, textDecoration: "none", display: "inline-flex", justifyContent: "center" }}>
            Talk through your options →
          </a>
        </div>
      </div>
    </section>
  );
}

/* ---------------- RESEARCH PAGE (with all publications restored) ---------------- */

function ResearchPage() {
  const [subscriptionStatus, setSubscriptionStatus] = useState(null);
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session?.user) return;
      const { data: profile } = await supabase
        .from("member_profiles")
        .select("subscription_status")
        .eq("id", data.session.user.id)
        .maybeSingle();
      setSubscriptionStatus(profile?.subscription_status || "inactive");
    });
  }, []);
  const publications = useMemo(
    () => [
      {
        id: 1,
        title:
          "Leveraging Performative Arts Programmes for Enhancing Skills and Well-Being in Global Majority Youth",
        type: "Book Chapter",
        year: 2026,
        summary:
          "This peer-reviewed chapter explores the role of public health, creative arts, recruitment and widening participation in building more inclusive educational and workforce pathways.",
        coverTheme: "linear-gradient(180deg, #0F172A, #1E3A8A)",
        coverImage: "/Sustainability in education.jfif",
        focus: "Public health, Social Impact, Widening Participation",
        format: "Book chapter, PDF",
        purchaseLink:
          "https://order.springer.com/public/cart?message=AddToCartSuccess",
        summaryLink:
          "https://link.springer.com/chapter/10.1007/978-3-032-16077-5_18",
        overview:
          "This peer‑reviewed chapter, written by Mohammed Ali and indexed in Scopus, was published by Springer International in 2026.",
      },
      {
        id: 4,
        title:
          "CSR and Coping with COVID-19 Pandemic in the Global Health Service Institutions: The United Kingdom",
        type: "Book Chapter",
        year: 2023,
        summary:
          "This peer-reviewed chapter investigates how the private sector, the third sector, and philanthropists utilized Corporate Social Responsibility (CSR) to support the UK National Health Service (NHS) and disadvantaged communities during the COVID-19 pandemic.",
        coverTheme: "linear-gradient(180deg, #172554, #0F172A)",
        coverImage: "/Corporate social responsibility in the health sector.JPG",
        focus: "Public Health, Corporate Social Responsibility, Human Factors",
        format: "Book chapter, PDF",
        purchaseLink:
          "https://order.springer.com/public/cart?message=AddToCartSuccess",
        summaryLink:
          "https://link.springer.com/chapter/10.1007/978-3-031-23261-9_9",
        overview:
          "This peer‑reviewed chapter, written by Mohammed Ali and co-authored by Courtney Grant, indexed in Scopus, was published by Springer International in 2023.",
      },
      {
        id: 2,
        title: "How Human Factors Can Enhance Delivery of Equality, Diversity, and Inclusion",
        type: "Guidance Document",
        year: 2021,
        summary:
          "This comprehensive guidance explores how the scientific discipline of human factors (HF) can enhance the delivery of equality, diversity, and inclusion (EDI) by addressing systemic challenges in design, behavior, and organizational systems.",
        coverTheme: "linear-gradient(180deg, #0B1120, #1D4ED8)",
        coverImage:
          "/How human factors can enhance the delivery of equality, diversity, and inclusion (EDI).JPG",
        focus:
          "Human factors science, systems thinking, participatory design, and EDI delivery",
        format: "Peer-reviewed guidance",
        purchaseLink:
          "https://ergonomics.org.uk/asset/9C908FC3-3BAB-474C-88FEB4BCC8C1D351/",
        summaryLink:
          "https://ergonomics.org.uk/asset/9C908FC3-3BAB-474C-88FEB4BCC8C1D351/",
        overview:
          "This peer-reviewed guidance, written by Courtney Grant and contributors including Mohammed Ali, was published by the Chartered Institute of Ergonomics & Human Factors (CIEHF) in 2021.",
      },
      {
        id: 3,
        title: "Responding to a Crisis",
        type: "Magazine Article",
        year: 2020,
        summary:
          "This feature article explores the role of human factors in civic disaster planning and community-led emergency response, drawing on Mohammed Ali's firsthand experiences as a volunteer in the aftermath of the Grenfell Tower fire.",
        coverTheme: "linear-gradient(180deg, #111827, #2563EB)",
        coverImage: "/Ergonomist.png",
        focus:
          "Disaster planning, crisis response, volunteer coordination, and human factors application",
        format: "Magazine feature",
        purchaseLink:
          "https://ergonomics.org.uk/asset/629503CA%2D48C8%2D4F38%2D8C53974F5F9E73BC/",
        summaryLink: "https://ergonomics.org.uk/resource/te-2020-compendium.html",
        overview:
          "This article, co-authored by Mohammed Ali and Courtney Grant, was published in The Ergonomist, the magazine of the Chartered Institute of Ergonomics & Human Factors.",
      },
      {
        id: 5,
        title: "Our Impact (Quarter 1, 2022)",
        type: "Magazine",
        year: 2022,
        summary:
          "This special issue of Our Impact magazine explores the intersection of health, human factors, and inclusivity, focusing on improving population well-being through expert interviews and real-life experiences.",
        coverTheme: "linear-gradient(180deg, #0F172A, #1E3A8A)",
        coverImage: "/Our Impact Quarter 1 2022 (Final).JPG",
        focus:
          "Public health, psychiatry, mind management, spirituality, and youth empowerment",
        format: "Well-being Special Edition, PDF",
        purchaseLink: "/Our Impact Quarter 1 2022 (Final).pdf",
        summaryLink: "/Our Impact Quarter 1 2022 (Final).pdf",
        overview:
          "This 8th issue brings together global perspectives on health and human factors. It features exclusive interviews with Public Health Director Professor Kevin Fenton on COVID-19 and healthy lifestyles, and Consultant Psychiatrist Professor Steve Peters on developing resilience. The magazine also explores pathways to improving lives through public health interventions, elite sports psychiatry, spirituality, and grassroots community support.",
      },
      {
        id: 6,
        title: "Our Impact (7th Issue)",
        type: "Magazine",
        year: 2021,
        summary:
          "This special one-year anniversary edition of Our Impact magazine explores global issues of social justice, systemic inequality, and the ethical implications of emerging technology through high-profile interviews and expert analysis.",
        coverTheme: "linear-gradient(180deg, #111827, #2563EB)",
        coverImage: "/Our Impact Oct-Nov Article 2021 (Final).JPG",
        focus: "Racial justice, AI ethics, femicide prevention and systemic reform",
        format: "Magazine",
        purchaseLink: "/Our Impact Oct-Nov Article 2021 (Final).pdf",
        summaryLink: "/Our Impact Oct-Nov Article 2021 (Final).pdf",
        overview:
          "This landmark 7th issue features an exclusive interview with LaTonya Floyd regarding the life and global legacy of her brother, George Floyd. This special edition examines the intersection of systemic racism, gender-based violence, and technological discrimination by reflecting on the tragic deaths of George Floyd, Sabina Nessa, and Sarah Everard.",
      },
      {
        id: 7,
        title: "Our Impact (6th edition)",
        type: "Magazine",
        year: 2021,
        summary:
          "This special fourth-anniversary edition of Our Impact magazine provides a bilingual tribute to the 72 lives lost in the Grenfell Tower fire, offering a critical analysis of disaster management and the vital role of faith-based and voluntary organizations in crisis response.",
        coverTheme: "linear-gradient(180deg, #0B1120, #1D4ED8)",
        coverImage: "/Our Impact Grenfell (Iran) ver 7 copy.JPG",
        focus:
          "Disaster planning, human factors in crisis response, faith-based humanitarianism, and third-sector coordination",
        format: "Grenfell Tower Special Edition (English and Farsi)",
        purchaseLink: "/Our Impact Grenfell (Iran) ver 7 copy.pdf",
        summaryLink: "/Our Impact Grenfell (Iran) ver 7 copy.pdf",
        overview:
          "This 6th issue is a collaboration with the Ergonomic Student Magazine in Iran, disseminated in both English and Farsi. It features exclusive interviews on managing community disasters and harnessing the third sector. The issue also includes a human factors analysis of the Grenfell response by Courtney Grant and Mohammed Ali, alongside a moving tribute commemorating the victims. This edition explores the systematic failures and coordination challenges encountered after the Grenfell tragedy, showing how process mapping and cognitive task analysis can help civic authorities integrate the voluntary sector into strategic disaster planning rather than treating it as a last-minute addition.",
      },
      {
        id: 8,
        title: "Our Impact (5th Issue)",
        type: "Magazine",
        year: 2021,
        summary:
          "This special edition of Our Impact magazine serves as a poignant tribute to the life and legacy of Stephen Lawrence, exploring personal memories from those who knew him and providing a critical analysis of institutional racism in the United Kingdom.",
        coverTheme: "linear-gradient(180deg, #0B1120, #1D4ED8)",
        coverImage: "/Our Impact May-June Article 2021 (Final).JPG",
        focus: "Equality Diversity Inclusion, social justice, and youth resilience",
        format: "Stephen Lawrence Special Edition Magazine",
        purchaseLink: "/Our Impact May-June Article 2021 (Final).pdf",
        summaryLink: "/Our Impact May-June Article 2021 (Final).pdf",
        overview:
          "This issue features an exclusive interview with The Right Honourable Stuart Lawrence regarding his debut book, Silence is Not an Option, focused on teaching resilience to the next generation. The magazine examines the profound and lasting impact of Stephen Lawrence’s life on British society and the ongoing fight for racial equity.",
      },
      {
        id: 9,
        title: "Our Impact Magazine: Spring Edition (4th Issue)",
        type: "Magazine",
        year: 2021,
        summary:
          "This fourth issue of Our Impact magazine highlights systemic inequalities in higher education, neurodiversity awareness through film, and the application of human factors to improve the safety and well-being of the elderly.",
        coverTheme: "linear-gradient(180deg, #0B1120, #1D4ED8)",
        coverImage: "/Our Impact Mar-Apr Article 2021 (Final pages).JPG",
        focus: "Autism awareness, elderly safety, and educational equity",
        format: "Magazine",
        purchaseLink: "/Our Impact Mar-Apr Article 2021 (Final pages).pdf",
        summaryLink: "/Our Impact Mar-Apr Article 2021 (Final pages).pdf",
        overview:
          "This 4th issue features a deep dive into social justice and safety through diverse global perspectives. It includes a two-part interview with equity specialist Sofia Akel on the landmark adoption of an Islamophobia definition by London Metropolitan University and her Free Books Campaign partnership with musician Kano. The issue examines critical barriers to success and safety across marginalized groups and explores the double barrier of institutional racism and Islamophobia, advocating for decolonizing education to close attainment gaps and ensure safety for all students.",
      },
      {
        id: 10,
        title: "Our Impact Magazine: Vaccine Special (3rd Issue)",
        type: "Magazine",
        year: 2021,
        summary:
          "This third issue of Our Impact magazine provides a comprehensive analysis of the COVID-19 vaccine landscape, exploring the scientific, regulatory, and social dimensions of the global immunization effort to offer readers reassurance and evidence-based hope.",
        coverTheme: "linear-gradient(180deg, #0B1120, #1D4ED8)",
        coverImage: "/Our Impact Jan -Feb Article 2021 (Version 12).JPG",
        focus:
          "Vaccine development, clinical trials, regulatory approval, vaccine hesitancy, and global health equity",
        format: "Vaccine Special Edition",
        purchaseLink: "/Our Impact Jan -Feb Article 2021 (Version 12).pdf",
        summaryLink: "/Our Impact Jan -Feb Article 2021 (Version 12).pdf",
        overview:
          "This 3rd issue brings together medical and data science experts to demystify the vaccine process. It features clinical data scientist Parvez Sheikh-Taj discussing the clinical trial lifecycle and an exclusive interview with Muhyadeen Mohamed from the Ministry of Health Puntland State of Somalia. The edition examines the paradigm shift in medical innovation triggered by the pandemic, where global collaboration and parallel processing enabled life-saving vaccines to be developed in months rather than years, while highlighting the need for equitable vaccine distribution so nations like Somalia are not left behind.",
      },
      {
        id: 11,
        title: "Our Impact Magazine: 2nd Issue",
        type: "Magazine",
        year: 2020,
        summary:
          "This second issue of Our Impact magazine provides a multidisciplinary analysis of the second wave of the COVID-19 pandemic, offering expert guidance on maintaining employability, finding one's voice through public speaking, and staying physically fit during times of global uncertainty.",
        coverTheme: "linear-gradient(180deg, #0B1120, #1D4ED8)",
        coverImage: "/Our Impact Nov- December Article 2020 (Final).JPG",
        focus:
          "COVID-19 second wave analysis, career resilience, public speaking, and holistic fitness",
        format: "2nd Issue",
        purchaseLink: "/Our Impact Nov- December Article 2020 (Final).pdf",
        summaryLink: "/Our Impact Nov- December Article 2020 (Final).pdf",
        overview:
          "This issue brings together expertise in public health, psychology, and physical training to help readers navigate the challenges of the pandemic. It features an exclusive interview with Lean UX leader Jeff Gothelf on his book Forever Employable, and a discussion with renowned voice coach Caroline Goyder on building confidence and gravitas. The edition explores how individuals can build resilience during the second wave of the coronavirus and applies the human factors concept of varied mapping to explain the psychological confusion caused by changing public health rules, advocating for clearer systemic communication.",
      },
      {
        id: 12,
        title: "Our Impact Magazine: Inaugural Edition (1st Issue)",
        type: "Magazine",
        year: 2020,
        summary:
          "This debut issue of Our Impact magazine introduces a multidisciplinary approach to social and systemic challenges, examining the human factors of disaster management in the wake of the Grenfell Tower fire, the reorganization of NHS hospital services, and community-led COVID-19 emergency responses.",
        coverTheme: "linear-gradient(180deg, #0B1120, #1D4ED8)",
        coverImage: "/Our Impact Sept - October Article 2020 (Final).JPG",
        focus:
          "Disaster management, healthcare system design, community volunteering, and bereavement poetry",
        format: "1st Issue Special Edition",
        purchaseLink: "/Our Impact Sept - October Article 2020 (Final).pdf",
        summaryLink: "/Our Impact Sept - October Article 2020 (Final).pdf",
        overview:
          "This landmark first issue explores the intersection of human factors and civic response. It features a multi-disciplinary analysis of the Improving Healthcare Together plan for Sutton Hospital with Ariyan Makhecha, and an account of local pandemic support by Marta Rocco. The edition advocates for an integrated systems thinking approach to holistic health and crisis management, applying human factors principles such as Task Analysis and Link Analysis to evaluate systemic complexity across hospital service fragmentation and the cognitive demands placed on disaster relief volunteers.",
      },
    ],
    []
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const activePublication = publications[activeIndex];

  const researchSlugForTitle = (title) => {
    if (/leveraging performative|sustainability in education/i.test(title)) return "sustainability-in-education";
    if (/corporate social responsibility/i.test(title)) return "corporate-social-responsibility-in-health-sector";
    if (/human factors can enhance/i.test(title)) return "human-factors-edi";
    if (/responding to a crisis|the ergonomist/i.test(title)) return "the-ergonomist";
    return `publication-${publications.findIndex((publication) => publication.title === title) + 1}`;
  };

  const guardResearchAccess = (event, title) => {
    if (isFreeResearchTitle(title) || subscriptionStatus === "active") return true;
    event.preventDefault();
    const slug = researchSlugForTitle(title);
    window.location.assign(memberSignUpUrl(`/research/${slug}`));
    return false;
  };

  const nextPublication = () => {
    setActiveIndex((prev) => (prev + 1) % publications.length);
  };

  const prevPublication = () => {
    setActiveIndex((prev) => (prev - 1 + publications.length) % publications.length);
  };

  const animatedBorderStyles = `
    @keyframes rotateGradient {
      0% { --angle: 0deg; }
      100% { --angle: 360deg; }
    }
    @property --angle {
      syntax: '<angle>';
      initial-value: 0deg;
      inherits: false;
    }
    .premium-border-card {
      position: relative;
      background: #0F1622;
      border-radius: 28px;
      transition: transform 0.3s, box-shadow 0.3s;
      isolation: isolate;
    }
    .premium-border-card::before {
      content: '';
      position: absolute;
      inset: -2px;
      border-radius: inherit;
      background: conic-gradient(from var(--angle), #60A5FA, #A855F7, #EC4899, #F97316, #60A5FA);
      animation: rotateGradient 4s linear infinite;
      z-index: -2;
    }
    .premium-border-card::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
      background: #0F1622;
      z-index: -1;
    }
    .premium-border-card:hover::before {
      filter: blur(3px);
      transition: filter 0.3s ease;
    }
  `;

  return (
    <section
      id="research"
      style={{
        width: "100%",
        minHeight: "100vh",
        padding: "140px 80px 100px",
        background: "#07111F",
        color: "white",
        boxSizing: "border-box",
      }}
    >
      <style>{animatedBorderStyles}</style>
      <div style={{ maxWidth: "1320px", margin: "0 auto" }}>
        <p
          style={{
            color: "#60A5FA",
            letterSpacing: "1.4px",
            fontWeight: 700,
            marginBottom: "18px",
            textTransform: "uppercase",
          }}
        >
          Research & Publications
        </p>
        <h1
          style={{
            fontSize: "76px",
            lineHeight: "0.98",
            letterSpacing: "-3px",
            margin: "0 0 22px",
            maxWidth: "950px",
          }}
        >
          Evidence, Insight and Published Work
        </h1>

        <p
          style={{
            color: "#CBD5E1",
            fontSize: "20px",
            lineHeight: "1.9",
            maxWidth: "860px",
            marginBottom: "60px",
          }}
        >
          Explore reports, evaluations, articles and published outputs across
          equity, workforce development, digital innovation, public health and
          community impact.
        </p>

        <ResearchDiscovery />

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "36px",
            marginBottom: "70px",
            alignItems: "stretch",
          }}
          className="research-feature-grid"
        >
          <div
            className="premium-border-card"
            style={{
              padding: "34px",
              display: "flex",
              flexDirection: "column",
              minHeight: "640px",
            }}
          >
            <div
              style={{
                position: "absolute",
                inset: 0,
                background:
                  "linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0.015) 45%, rgba(255,255,255,0.01) 100%)",
                pointerEvents: "none",
                zIndex: 1,
                borderRadius: "28px",
              }}
            />

            <div
              style={{
                position: "relative",
                zIndex: 2,
                display: "flex",
                flexDirection: "column",
                height: "100%",
              }}
            >
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  alignSelf: "flex-start",
                  padding: "10px 16px",
                  borderRadius: "999px",
                  background: "rgba(7,17,31,0.74)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  color: "#93C5FD",
                  fontSize: "11px",
                  fontWeight: 800,
                  letterSpacing: "1px",
                  textTransform: "uppercase",
                  marginBottom: "28px",
                }}
              >
                Featured Publication
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1.15fr 260px",
                  gap: "28px",
                  alignItems: "center",
                  flex: 1,
                }}
                className="featured-publication-inner"
              >
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                    minWidth: 0,
                  }}
                >
                  <p
                    style={{
                      color: "#60A5FA",
                      fontSize: "11px",
                      fontWeight: 800,
                      letterSpacing: "1.4px",
                      textTransform: "uppercase",
                      marginBottom: "14px",
                    }}
                  >
                    {activePublication.type}
                  </p>

                  <h2
                    style={{
                      fontSize: "42px",
                      lineHeight: "1.02",
                      letterSpacing: "-1.6px",
                      margin: "0 0 18px",
                      maxWidth: "11ch",
                      color: "white",
                    }}
                  >
                    {activePublication.title}
                  </h2>

                  <p
                    style={{
                      color: "#E2E8F0",
                      lineHeight: "1.8",
                      fontSize: "16px",
                      maxWidth: "34ch",
                      marginBottom: "24px",
                    }}
                  >
                    {activePublication.summary}
                  </p>

                  <div
                    style={{
                      display: "flex",
                      gap: "12px",
                      flexWrap: "wrap",
                      marginBottom: "10px",
                    }}
                  >
                    <a
                      href={isFreeResearchTitle(activePublication.title) || subscriptionStatus === "active" ? activePublication.purchaseLink : `/research/${researchSlugForTitle(activePublication.title)}`}
                      target={isFreeResearchTitle(activePublication.title) || subscriptionStatus === "active" ? "_blank" : undefined}
                      rel={isFreeResearchTitle(activePublication.title) || subscriptionStatus === "active" ? "noopener noreferrer" : undefined}
                      onClick={(event) => guardResearchAccess(event, activePublication.title)}
                      style={{
                        ...primaryButton,
                        textDecoration: "none",
                        display: "inline-flex",
                        alignItems: "center",
                      }}
                    >
                      Open Document
                    </a>

                    <a
                      href={isFreeResearchTitle(activePublication.title) || subscriptionStatus === "active" ? activePublication.summaryLink : `/research/${researchSlugForTitle(activePublication.title)}`}
                      target={isFreeResearchTitle(activePublication.title) || subscriptionStatus === "active" ? "_blank" : undefined}
                      rel={isFreeResearchTitle(activePublication.title) || subscriptionStatus === "active" ? "noopener noreferrer" : undefined}
                      onClick={(event) => guardResearchAccess(event, activePublication.title)}
                      style={{
                        ...secondaryButton,
                        textDecoration: "none",
                        display: "inline-flex",
                        alignItems: "center",
                        background: "rgba(31,41,55,0.4)",
                      }}
                    >
                      Read Summary
                    </a>
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  <div
                    style={{
                      width: "100%",
                      maxWidth: "250px",
                      aspectRatio: "0.72 / 1",
                      overflow: "hidden",
                      background:
                        activePublication.coverTheme || "rgba(255,255,255,0.08)",
                      boxShadow: "0 22px 50px rgba(0,0,0,0.28)",
                      borderRadius: "20px",
                    }}
                  >
                    {activePublication.coverImage ? (
                      <img
                        src={activePublication.coverImage}
                        alt={`${activePublication.title} cover`}
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          display: "block",
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: "100%",
                          height: "100%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: "#CBD5E1",
                          fontSize: "14px",
                          padding: "20px",
                          textAlign: "center",
                        }}
                      >
                        No cover image available
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div
            className="premium-border-card"
            style={{
              padding: "28px",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "22px",
                gap: "16px",
                flexWrap: "wrap",
              }}
            >
              <h3
                style={{
                  margin: 0,
                  fontSize: "22px",
                  letterSpacing: "-0.5px",
                }}
              >
                Publication Details
              </h3>

              <div style={{ display: "flex", gap: "10px" }}>
                <button onClick={prevPublication} style={sliderButton}>
                  ←
                </button>
                <button onClick={nextPublication} style={sliderButton}>
                  →
                </button>
              </div>
            </div>

            <div style={{ display: "grid", gap: "18px" }}>
              <div style={detailRow}>
                <span style={detailLabel}>Title</span>
                <span style={detailValue}>{activePublication.title}</span>
              </div>
              <div style={detailRow}>
                <span style={detailLabel}>Type</span>
                <span style={detailValue}>{activePublication.type}</span>
              </div>
              <div style={detailRow}>
                <span style={detailLabel}>Year</span>
                <span style={detailValue}>{activePublication.year}</span>
              </div>
              <div style={detailRow}>
                <span style={detailLabel}>Focus</span>
                <span style={detailValue}>
                  {activePublication.focus || "Equity, workforce, digital health"}
                </span>
              </div>
              <div style={detailRow}>
                <span style={detailLabel}>Format</span>
                <span style={detailValue}>
                  {activePublication.format || "PDF publication"}
                </span>
              </div>
            </div>

            <div
              style={{
                marginTop: "28px",
                borderRadius: "24px",
                padding: "22px",
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.06)",
              }}
            >
              <p style={{ ...sectionTag, marginBottom: "10px" }}>Overview</p>
              <p
                style={{
                  margin: 0,
                  color: "#CBD5E1",
                  lineHeight: "1.85",
                }}
              >
                {activePublication.overview ||
                  "This section can hold author names, commissioning organisations, abstracts, download links and impact statements for each report."}
              </p>
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "end",
            gap: "20px",
            marginBottom: "26px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <p style={sectionTag}>Publication Archive</p>
            <h2 style={{ margin: 0, fontSize: "48px", letterSpacing: "-2px" }}>
              All Research Publications
            </h2>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
            gap: "24px",
          }}
          className="publication-grid"
        >
          {publications.map((item, index) => (
            <div
              key={item.id}
              onClick={(event) => {
                if (!guardResearchAccess(event, item.title)) return;
                setActiveIndex(index);
              }}
              className="premium-border-card"
              style={{
                cursor: "pointer",
                overflow: "hidden",
                transition: "transform 0.3s, box-shadow 0.3s",
              }}
            >
              {!isFreeResearchTitle(item.title) && (
                <span style={{ position: "absolute", top: 18, left: 18, zIndex: 3, padding: "6px 10px", borderRadius: 999, border: "1px solid rgba(147,197,253,.22)", background: "rgba(7,17,31,.82)", color: "#BFDBFE", fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px" }}>Member</span>
              )}
              <div
                style={{
                  aspectRatio: "3 / 4",
                  background: item.coverImage
                    ? `center / cover no-repeat url("${item.coverImage}")`
                    : item.coverTheme,
                  display: "flex",
                  alignItems: "end",
                  justifyContent: "start",
                  padding: "22px",
                  position: "relative",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    top: "18px",
                    left: "18px",
                    padding: "8px 12px",
                    borderRadius: "999px",
                    background: "rgba(7,17,31,0.65)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    color: "#93C5FD",
                    fontSize: "11px",
                    fontWeight: 800,
                    letterSpacing: "1px",
                    textTransform: "uppercase",
                  }}
                >
                  PDF
                </div>
              </div>

              <div style={{ padding: "22px" }}>
                <p
                  style={{
                    color: "#60A5FA",
                    fontSize: "12px",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "1px",
                    marginBottom: "12px",
                  }}
                >
                  {item.type}
                </p>

                <p
                  style={{
                    color: "#CBD5E1",
                    lineHeight: "1.75",
                    fontSize: "15px",
                    margin: 0,
                  }}
                >
                  {item.summary}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* CTA Section at bottom */}
        <div style={{ marginTop: "80px", textAlign: "center" }}>
          <div className="premium-border-card" style={{ padding: "50px 30px" }}>
            <h2 style={{ fontSize: "42px", marginBottom: "20px" }}>Looking for evidence‑based insights?</h2>
            <p style={{ color: "#CBD5E1", maxWidth: "600px", margin: "0 auto 30px auto", fontSize: "18px" }}>Let's discuss how research and evaluation can support your strategic goals.</p>
            <a
              href="/request-quote?service=Research%20%26%20Evaluation"
              style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", minWidth: 200, minHeight: 48, padding: "12px 24px", boxSizing: "border-box", borderRadius: 40, background: "linear-gradient(135deg, #60A5FA 0%, #A855F7 100%)", color: "white", fontWeight: 600, fontSize: 14, textDecoration: "none" }}
            >
              Discuss research →
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- TRUST BAR ---------------- */
function TrustBar() {
  const items = [
    "Springer Published Author",
    "NHS Digital Transformation",
    "Public Health Specialist",
    "Community Impact Projects",
  ];

  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % items.length);
    }, 2000);

    return () => clearInterval(interval);
  }, [items.length]);

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "10px",
        marginTop: "24px",
        marginBottom: "18px",
        alignItems: "center",
      }}
    >
      {items.map((item, index) => {
        const isActive = index === activeIndex;

        return (
          <div
            key={item}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "8px 14px",
              borderRadius: "999px",
              background: isActive
                ? "linear-gradient(135deg, rgba(96,165,250,0.18), rgba(59,130,246,0.10))"
                : "rgba(255,255,255,0.02)",
              border: isActive
                ? "1px solid rgba(147,197,253,0.30)"
                : "1px solid rgba(255,255,255,0.05)",
              fontSize: "12px",
              fontWeight: "500",
              color: isActive ? "#EAF3FF" : "rgba(255,255,255,0.7)",
              boxShadow: isActive
                ? "0 0 0 1px rgba(96,165,250,0.10), 0 0 22px rgba(59,130,246,0.14)"
                : "none",
              transform: isActive ? "translateY(-1px)" : "translateY(0px)",
              transition:
                "background 260ms ease, border 260ms ease, color 260ms ease, box-shadow 260ms ease, transform 260ms ease",
            }}
          >
            <span
              style={{
                width: "5px",
                height: "5px",
                borderRadius: "50%",
                background: isActive ? "#93C5FD" : "#60A5FA",
                boxShadow: isActive ? "0 0 12px rgba(96,165,250,0.8)" : "none",
                transition: "all 260ms ease",
              }}
            />
            {item}
          </div>
        );
      })}
    </div>
  );
}

/* ---------------- HOME PAGE ---------------- */

function HomePage({ onNavigate }) {
  const [device, setDevice] = useState("desktop");

useEffect(() => {
  const checkDevice = () => {
    if (window.innerWidth <= 768) {
      setDevice("mobile");
    } else if (window.innerWidth <= 1200) {
      setDevice("tablet");
    } else {
      setDevice("desktop");
    }
  };

  checkDevice();

  window.addEventListener("resize", checkDevice);

  return () => {
    window.removeEventListener("resize", checkDevice);
  };
}, []);
  const statsRef = useRef(null);
  const [startStats, setStartStats] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const isMobile = device === "mobile";
  const [searchResults, setSearchResults] = useState([]);
  const [showResults, setShowResults] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterStatus, setNewsletterStatus] = useState("idle");
  const [newsletterMessage, setNewsletterMessage] = useState("");
  const searchContainerRef = useRef(null);

  const stats = useMemo(
    () => [
      {
        target: 4160,
        label: "Annual Work Hours Saved",
        icon: <BriefcaseIcon />,
        duration: 550,
      },
      {
        target: 91500,
        label: "Cost Savings",
        icon: <CurrencyPoundIcon />,
        duration: 500,
        prefix: "£",
      },
      {
        target: 25000,
        label: "Workforce Served",
        icon: <ActivityIcon />,
        duration: 600,
        display: "thousand",
      },
      {
        target: 20,
        label: "Reduction in Hospital Waiting Times",
        icon: <ActivityIcon />,
        duration: 475,
        suffix: "%",
      },
      {
        target: 1000000,
        label: "Population Coverage",
        icon: <UsersIcon />,
        duration: 675,
        display: "millionPlus",
      },
      {
        target: 27,
        label: "Countries Reached",
        icon: <GlobeIcon />,
        duration: 450,
      },
    ],
    []
  );

  const testimonials = useMemo(
    () => [
      {
        name: "Florence Eshalomi MP",
        role: "MEMBER OF PARLIAMENT OF THE UNITED KINGDOM",
        image: "/Florence Eshalomi.jpg",
        alt: "Florence Eshalomi",
        quote:
          "It was great to have you there and we have had some great feedback from schools who said that students had some great conversations.",
      },
      {
        name: "James Labrum",
        role: "DIGITAL MARKETING MANAGER",
        image: "/james-labrum.jfif",
        alt: "James Labrum",
        quote:
          "The creative ideation process was always engaging and brought fruitful results to the projects’ end goals.",
      },
      {
        name: "Rebecca Duffus",
        role: "SEN ADVISORY TEACHER",
        image: "/Rebecca Duffus.jfif",
        alt: "Rebecca Duffus",
        quote:
          "I appreciate the dedication and enthusiasm to create such an amazing piece.",
      },
      {
        name: "LaTonya Floyd",
        role: "SISTER OF GEORGE FLOYD",
        image: "/latonya-floyd.jpg",
        alt: "LaTonya Floyd",
        quote:
          "What you did for us was so beautiful thank you so much God bless you always",
      },
      {
        name: "Cristiana Atherton",
        role: "SPEECH AND LANGUAGE THERAPIST",
        image: "/cristiana-atherton.jpg",
        alt: "Cristiana Atherton",
        quote:
          "It was so wonderful to work with someone so kind, caring, interested, and driven. You have such good energy and really think about the patients and want to do the best for them.",
      },
      {
        name: "Professor Sam Idowu",
        role: "PRESIDENT AND CEO OF GLOBAL CORPORATE GOVERNANCE INSTITUTE",
        image: "/sam idowu.JPG",
        alt: "Professor Sam Idowu",
        quote:
          "Your research and contributions to our book series are an excellent addition.",
      },
      {
        name: "Jennifer Sibley",
        role: "DIRECTOR OF ENVIRONMENT AND PLANNING",
        image: "/jennifer-sibley.JPG",
        alt: "Jennifer Sibley",
        quote:
          "You were a huge help in the development of this event and I am grateful for the time you dedicated to supporting it.",
      },
      {
        name: "Desiree Saunders",
        role: "ASSISTANT GENERAL MANAGER (NHS)",
        image: "/desiree-saunders.jpg",
        alt: "Desiree Saunders",
        quote:
          "The Portal is highly user-friendly, with clear guidance and an intuitive process throughout. The support is outstanding, responsive, helpful, and committed to ensuring a positive experience.",
      },
    ],
    []
  );

  // ---------- SEARCH INDEX (covers everything on the site) ----------
  const searchIndex = useMemo(() => {
    const results = [];

    // 1. Home page content
    results.push({
      type: "Home",
      title: "Digital Transformations",
      description:
        "Transforming complex processes into intelligent digital services through automation, analytics and AI.",
      page: "home",
    });
    stats.forEach((stat) => {
      results.push({
        type: "Key Stat",
        title: stat.label,
        description: `${stat.prefix || ""}${stat.target}${stat.suffix || ""} – ${stat.label}`,
        page: "home",
      });
    });
    testimonials.forEach((t) => {
      results.push({
        type: "Testimonial",
        title: t.name,
        description: t.quote.substring(0, 120),
        page: "home",
      });
    });

    // 2. Film project page
    results.push({
      type: "Film Project",
      title: "Documentary Storytelling for Public Health and Community Impact",
      description:
        "A project-led body of film work combining interviews, public health communication, youth voice and community documentation.",
      page: "film",
    });
    const selectedWorks = [
      {
        title: "Vacci-Nation",
        description: "A public health film addressing vaccine hesitancy.",
      },
      {
        title: "Young Sutton Voices",
        description: "A youth-centred film exploring autism awareness.",
      },
      {
        title: "Interview with Vanessa McCain",
        description: "Conversation on resilience and advocacy.",
      },
      {
        title: "Interview with Abdurahman Sayed",
        description: "Discussion on Grenfell recovery and faith-based support.",
      },
    ];
    selectedWorks.forEach((work) => {
      results.push({
        type: "Film",
        title: work.title,
        description: work.description,
        page: "film",
      });
    });

    // 3. Research publications
    const publicationsData = [
      {
        title:
          "Leveraging Performative Arts Programmes for Enhancing Skills and Well-Being in Global Majority Youth",
        type: "Book Chapter",
        summary:
          "This peer-reviewed chapter explores the role of public health, creative arts, recruitment and widening participation.",
      },
      {
        title:
          "CSR and Coping with COVID-19 Pandemic in the Global Health Service Institutions: The United Kingdom",
        type: "Book Chapter",
        summary:
          "Investigates how CSR supported the NHS and disadvantaged communities.",
      },
      {
        title:
          "How Human Factors Can Enhance Delivery of Equality, Diversity, and Inclusion",
        type: "Guidance Document",
        summary: "Explores how human factors can enhance EDI delivery.",
      },
      {
        title: "Responding to a Crisis",
        type: "Magazine Article",
        summary: "Explores human factors in civic disaster planning.",
      },
      {
        title: "Our Impact (Quarter 1, 2022)",
        type: "Magazine",
        summary: "Explores health, human factors, and inclusivity.",
      },
      {
        title: "Our Impact (7th Issue)",
        type: "Magazine",
        summary: "Explores social justice, AI ethics, and systemic reform.",
      },
    ];
    publicationsData.forEach((pub) => {
      results.push({
        type: `Publication (${pub.type})`,
        title: pub.title,
        description: pub.summary,
        page: "research",
      });
    });

    // 4. Automation & AI page
    results.push({
      type: "Training & Workshops",
      title: "AI Learning and Team Training",
      description: "Build skills through beginner AI sessions, end-to-end AI solutions, specialist agent workflow training, and discounted group workshops.",
      page: "training",
    });

    const automationItems = [
      {
        title: "End-to-End Workforce Automation",
        description:
          "Power Automate, SharePoint and Power BI integrated ecosystem.",
      },
      {
        title: "Agent Strategy and Development",
        description: "Copilot Studio strategy, custom agent development and knowledge grounding.",
      },
      {
        title: "Workflows across Teams and Copilot",
        description: "Workflow automation, custom actions and integrations across Teams and Copilot.",
      },
      {
        title: "Agent Governance and Evaluation",
        description: "Human oversight, governance controls, agent evaluation and optimisation.",
      },
      {
        title: "Token and Usage Management",
        description: "Evaluate token use, latency, quality, and cost per task.",
      },
    ];
    automationItems.forEach((item) => {
      results.push({
        type: "Automation & AI",
        title: item.title,
        description: item.description,
        page: "automation",
      });
    });

    return results;
  }, [stats, testimonials]);

  // Real‑time search filter
  useEffect(() => {
    const term = searchTerm.trim().toLowerCase();
    if (term.length < 2) {
      setSearchResults([]);
      setShowResults(false);
      setSelectedIndex(-1);
      return;
    }
    const filtered = searchIndex.filter(
      (item) =>
        item.title.toLowerCase().includes(term) ||
        item.description.toLowerCase().includes(term)
    );
    setSearchResults(filtered);
    setShowResults(true);
    setSelectedIndex(-1);
  }, [searchTerm, searchIndex]);

  const handleResultClick = (result) => {
    onNavigate(result.page, pathFromPage(result.page));
    setShowResults(false);
    setSearchTerm("");
    setTimeout(() => {
      if (result.page === "automation") {
        const el = document.getElementById("automation");
        if (el) el.scrollIntoView({ behavior: "smooth" });
      } else if (result.page === "research") {
        const el = document.getElementById("research");
        if (el) el.scrollIntoView({ behavior: "smooth" });
      } else if (result.page === "film") {
        const el = document.getElementById("film");
        if (el) el.scrollIntoView({ behavior: "smooth" });
      } else if (result.page === "home") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }, 100);
  };

  const handleKeyDown = (e) => {
    if (!showResults || searchResults.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % searchResults.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + searchResults.length) % searchResults.length);
    } else if (e.key === "Enter" && selectedIndex >= 0) {
      e.preventDefault();
      handleResultClick(searchResults[selectedIndex]);
    } else if (e.key === "Escape") {
      setShowResults(false);
      setSearchTerm("");
    }
  };

  const handleNewsletterSubmit = async (e) => {
    e.preventDefault();

    const email = newsletterEmail.trim();
    if (!email) {
      setNewsletterStatus("error");
      setNewsletterMessage("Please enter an email address.");
      return;
    }

    setNewsletterStatus("loading");
    setNewsletterMessage("");

    try {
      const response = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to subscribe right now. Please try again.");
      }

      setNewsletterStatus("success");
      setNewsletterMessage("Thanks! You’re subscribed to the ImpactQi newsletter.");
      setNewsletterEmail("");
    } catch (error) {
      setNewsletterStatus("error");
      setNewsletterMessage(error.message || "Something went wrong. Please try again.");
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target)) {
        setShowResults(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const [testimonialIndex, setTestimonialIndex] = useState(0);
  const visibleTestimonials = getVisibleTestimonials(
    testimonials,
    testimonialIndex,
    3
  );
  const autoIntervalRef = useRef(null);
  const [isHovering, setIsHovering] = useState(false);

  const nextTestimonials = () => {
    setTestimonialIndex((prev) => (prev + 3) % testimonials.length);
  };

  const prevTestimonials = () => {
    setTestimonialIndex(
      (prev) => (prev - 3 + testimonials.length) % testimonials.length
    );
  };

  useEffect(() => {
    if (isHovering) {
      if (autoIntervalRef.current) clearInterval(autoIntervalRef.current);
      return;
    }
    autoIntervalRef.current = setInterval(() => {
      nextTestimonials();
    }, 4500);
    return () => clearInterval(autoIntervalRef.current);
  }, [isHovering, testimonials.length]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStartStats(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 }
    );

    if (statsRef.current) observer.observe(statsRef.current);

    return () => observer.disconnect();
  }, []);

  const homeAnimatedBorderStyles = `
    @keyframes rotateGradientHome {
      0% { --angle-home: 0deg; }
      100% { --angle-home: 360deg; }
    }
    @property --angle-home {
      syntax: '<angle>';
      initial-value: 0deg;
      inherits: false;
    }
    .home-animated-card {
      position: relative;
      isolation: isolate;
      overflow: hidden;
      border-radius: 32px;
      box-shadow: 0 18px 45px rgba(0,0,0,0.24);
      background: transparent;
    }
    .home-animated-card::before {
      content: '';
      position: absolute;
      inset: 0;
      padding: 2px;
      border-radius: inherit;
      background: conic-gradient(from var(--angle-home), #60A5FA, #A855F7, #EC4899, #F97316, #60A5FA);
      animation: rotateGradientHome 4s linear infinite;
      -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
      -webkit-mask-composite: xor;
      mask-composite: exclude;
      pointer-events: none;
    }
    .home-animated-card:hover::before {
      filter: blur(3px);
      transition: filter 0.3s ease;
    }
  `;

  return (
    <>
      <style>{homeAnimatedBorderStyles}</style>
      <section
        style={{
          minHeight: "100vh",
          width: "100%",
          padding: device === "mobile" ? "80px 20px 60px" : "120px 80px 100px",
          position: "relative",
          overflow: "hidden",
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: device === "mobile" ? "40px" : "80px",
            left: device === "mobile" ? "-120px" : "-250px",
            width: device === "mobile" ? "320px" : "700px",
            height: device === "mobile" ? "320px" : "700px",
            background:
              "radial-gradient(circle, rgba(0,94,184,0.35) 0%, rgba(0,94,184,0) 70%)",
            filter: device === "mobile" ? "blur(36px)" : "blur(90px)",
            animation: "glow 6s infinite ease-in-out",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: device === "mobile" ? "-120px" : "-250px",
            right: device === "mobile" ? "-120px" : "-250px",
            width: device === "mobile" ? "420px" : "800px",
            height: device === "mobile" ? "420px" : "800px",
            background:
              "radial-gradient(circle, rgba(59,130,246,0.28) 0%, rgba(59,130,246,0) 70%)",
            filter: device === "mobile" ? "blur(48px)" : "blur(90px)",
            animation: "glow 8s infinite ease-in-out",
          }}
        />

        <div
          className="hero-grid"
          style={{
            width: "100%",
            display: "grid",
            gridTemplateColumns: "1.15fr 1fr",
            gap: "90px",
            alignItems: "center",
            position: "relative",
            zIndex: 2,
          }}
        >
          <div>
            <p
              style={{
                color: "#60A5FA",
                letterSpacing: "1px",
                fontWeight: "700",
                marginBottom: "25px",
              }}
            >
              AI • DATA INTELLIGENCE • CREATIVE HEALTH • EQUITY SYSTEMS
            </p>

            <h1
              style={{
                fontSize: "105px",
                lineHeight: "0.95",
                letterSpacing: "-5px",
                marginBottom: "35px",
                maxWidth: "950px",
              }}
            >
              Digital Transformations
              <br />
            </h1>

            <p
              style={{
                color: "#CBD5E1",
                fontSize: "24px",
                lineHeight: "1.9",
                maxWidth: "850px",
                marginBottom: "45px",
              }}
            >
              ImpactQi helps organisations move from fragmented processes to elegant, measurable digital solutions. We combine intelligent automation, evidence-led research, public health storytelling, and capability building to create lasting operational value.
            </p>

            <div ref={searchContainerRef} style={{ position: "relative", width: "100%", maxWidth: "720px", marginBottom: "40px" }}>
              <div style={{ display: "flex", gap: "12px" }}>
                <input
                  type="text"
                  placeholder="Search anything on this site..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onFocus={() => searchTerm.length >= 2 && setShowResults(true)}
                    style={{
                    flex: 1,
                   padding: isMobile ? "16px 18px" : "24px 28px",
                    borderRadius: "20px",
                    border: "1px solid rgba(255,255,255,0.08)",
                    background: "rgba(255,255,255,0.06)",
                    backdropFilter: "blur(12px)",
                    color: "white",
                    fontSize: isMobile ? "15px" : "17px",
                    outline: "none",
                    boxShadow: "0 15px 40px rgba(0,0,0,0.25)",
                  }}
                />
                <button
                  onClick={() => setShowResults(!showResults)}
                  style={{
                    padding: "0 32px",
                    borderRadius: "20px",
                    border: "none",
                    cursor: "pointer",
                    background: "linear-gradient(135deg,#2563EB,#60A5FA)",
                    color: "white",
                    fontWeight: "600",
                    fontSize: "14px",
                    whiteSpace: "nowrap",
                    boxShadow: "0 15px 30px rgba(37,99,235,0.3)",
                  }}
                >
                  Search
                </button>
              </div>

              {showResults && (
                <div
                  style={{
                    position: "absolute",
                    top: "100%",
                    left: 0,
                    right: 0,
                    marginTop: "12px",
                    background: "rgba(7,17,31,0.95)",
                    backdropFilter: "blur(20px)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: "20px",
                    maxHeight: "400px",
                    overflowY: "auto",
                    zIndex: 100,
                    boxShadow: "0 20px 40px rgba(0,0,0,0.4)",
                  }}
                >
                  {searchResults.length === 0 && searchTerm.length >= 2 ? (
                    <div style={{ padding: "20px", color: "#CBD5E1", textAlign: "center" }}>
                      No results found for "{searchTerm}"
                    </div>
                  ) : (
                    searchResults.map((result, idx) => (
                      <div
                        key={idx}
                        onClick={() => handleResultClick(result)}
                        style={{
                          padding: "16px 20px",
                          borderBottom: "1px solid rgba(255,255,255,0.05)",
                          cursor: "pointer",
                          transition: "background 0.2s",
                          background: selectedIndex === idx ? "rgba(96,165,250,0.15)" : "transparent",
                        }}
                        onMouseEnter={() => setSelectedIndex(idx)}
                      >
                        <div style={{ fontSize: "12px", color: "#60A5FA", marginBottom: "4px" }}>
                          {result.type}
                        </div>
                        <div style={{ fontWeight: "600", color: "white" }}>{result.title}</div>
                        <div style={{ fontSize: "13px", color: "#CBD5E1", marginTop: "4px" }}>
                          {result.description.length > 100
                            ? result.description.substring(0, 100) + "…"
                            : result.description}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <div
              style={{
                display: "flex",
                gap: "20px",
                marginBottom: "60px",
                flexWrap: "wrap",
              }}
            >
              <button
                style={primaryButton}
                onClick={() => onNavigate("services", "/services")}
              >
                Book a Strategic Consultation
              </button>
              <button
                style={secondaryButton}
                onClick={() => onNavigate("automation", "/automation")}
              >
                Explore Our Work
              </button>
            </div>
            <TrustBar />
            <div
              ref={statsRef}
              className="stats-grid"
              style={{
                display: "grid",
                gridTemplateColumns:
  device === "mobile"
    ? "1fr"
    : "repeat(3, minmax(0, 1fr))",
                gap: "22px",
                maxWidth: "980px",
                marginTop: "38px",
              }}
            >
              <SequentialStats stats={stats} start={startStats} />
            </div>
          </div>

          <div
            style={{
              position: "relative",
            }}
          >
            <GifDeck />
          </div>
        </div>
      </section>

      <section
        className="ai-readiness-section"
        style={{
          width: "100%",
          padding: device === "mobile" ? "40px 20px 60px" : "60px 80px 80px",
          boxSizing: "border-box",
        }}
      >
        <AIReadinessAssessment
          onConsult={(service) => {
            onNavigate("quote-request", `/request-quote?service=${encodeURIComponent(service)}`);
          }}
        />
      </section>

      <section
        style={{
          width: "100%",
          padding:
  device === "mobile"
    ? "0 20px 80px"
    : "0 80px 120px",
          boxSizing: "border-box",
        }}
      >
        <div
          className="home-animated-card"
          style={{
            background:
              "linear-gradient(135deg, rgba(37,99,235,0.25), rgba(15,23,42,0.95))",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: "40px",
            padding: "80px",
            position: "relative",
            overflow: "hidden",
            backdropFilter: "blur(18px)",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: "-100px",
              right: "-100px",
              width: "350px",
              height: "350px",
              background:
                "radial-gradient(circle, rgba(96,165,250,0.4) 0%, rgba(96,165,250,0) 70%)",
              filter: "blur(40px)",
            }}
          />

          <div
            style={{
              position: "relative",
              zIndex: 2,
              maxWidth: "900px",
            }}
          >
            <p style={sectionTag}>NEWSLETTER</p>

            <h1
              style={{
                fontSize: "64px",
                lineHeight: "1.05",
                letterSpacing: "-2px",
                marginBottom: "30px",
              }}
            >
              Join Our Newsletter
            </h1>

            <p
              style={{
                color: "#CBD5E1",
                lineHeight: "1.9",
                fontSize: "20px",
                marginBottom: "45px",
                maxWidth: "760px",
              }}
            >
              Receive strategic insight, practical AI guidance, research-led perspectives, and curated opportunities across health, education, and digital innovation.
            </p>

            <form
              onSubmit={handleNewsletterSubmit}
              style={{
                display: "flex",
                gap: "20px",
                flexWrap: "wrap",
              }}
            >
              <input
                type="email"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="Enter your email"
                style={{
                  flex: 1,
                  minWidth: "300px",
                  padding: "22px 26px",
                  borderRadius: "16px",
                  border: "1px solid rgba(255,255,255,0.08)",
                  background: "rgba(255,255,255,0.08)",
                  color: "white",
                  fontSize: "16px",
                  outline: "none",
                }}
              />

              <button type="submit" style={{ ...primaryButton, border: "none" }} disabled={newsletterStatus === "loading"}>
                {newsletterStatus === "loading" ? "Subscribing..." : "Subscribe to the Newsletter"}
              </button>
            </form>
            {newsletterMessage ? (
              <p
                style={{
                  marginTop: "14px",
                  color: newsletterStatus === "success" ? "#86EFAC" : "#FCA5A5",
                  fontSize: "15px",
                }}
              >
                {newsletterMessage}
              </p>
            ) : null}
            <button
              type="button"
              onClick={() => onNavigate("members", "/members")}
              style={{
                ...secondaryButton,
                marginTop: "20px",
                padding: "12px 20px",
                fontSize: "14px",
              }}
            >
              Member access? Sign in →
            </button>
          </div>
        </div>
      </section>

      <section
        style={{
          width: "100%",
          padding: "0 80px 140px",
          boxSizing: "border-box",
        }}
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
      >
        <div
          style={{
            marginBottom: "60px",
          }}
        >
          <p style={sectionTag}>TRUSTED ACROSS SYSTEMS</p>
          <h1 style={sectionHeading}>
            Trusted By Communities, Leaders and Strategic Partners
          </h1>
        </div>

        <div
          className="testimonial-slider-wrap"
          style={{
            position: "relative",
          }}
        >
          <div
            className="testimonial-grid"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: "30px",
            }}
          >
            {visibleTestimonials.map((item) => (
              <div
                key={item.name}
                style={{
                  ...testimonialCard,
                  transition: "all 0.4s cubic-bezier(0.2, 0.9, 0.4, 1.1)",
                  transform: "translateY(0)",
                  animation: "fadeCard 0.5s ease-out",
                  position: "relative",
                  overflow: "hidden",
                }}
                className="premium-testimonial-card home-animated-card"
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = "translateY(-8px) scale(1.01)";
                  e.currentTarget.style.borderColor = "rgba(96,165,250,0.3)";
                  e.currentTarget.style.boxShadow = "0 25px 45px rgba(0,0,0,0.3), 0 0 0 1px rgba(96,165,250,0.2)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "translateY(0) scale(1)";
                  e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)";
                  e.currentTarget.style.boxShadow = "0 15px 40px rgba(0,0,0,0.2)";
                }}
              >
                <div style={{ position: "relative", zIndex: 2 }}>
                  <img src={item.image} alt={item.alt} style={avatar} />
                  <h3 style={{ fontSize: "22px", marginBottom: "6px", color: "white" }}>
                    {item.name}
                  </h3>
                  <p style={role}>{item.role}</p>
                  <div style={{ position: "relative", marginTop: "16px" }}>
                    <span
                      style={{
                        fontSize: "70px",
                        position: "absolute",
                        top: "-30px",
                        left: "-15px",
                        opacity: 0.25,
                        color: "#60A5FA",
                        fontFamily: "Georgia, serif",
                        pointerEvents: "none",
                      }}
                    >
                      “
                    </span>
                    <p
                      style={{
                        ...quote,
                        fontSize: "18px",
                        fontWeight: 500,
                        lineHeight: "1.65",
                        color: "#F1F5F9",
                        textShadow: "0 1px 2px rgba(0,0,0,0.2)",
                        transition: "color 0.2s ease, text-shadow 0.2s ease",
                        paddingLeft: "24px",
                        marginTop: "8px",
                      }}
                    >
                      {item.quote}
                    </p>
                  </div>
                </div>
                <div
                  style={{
                    position: "absolute",
                    bottom: 0,
                    left: 0,
                    right: 0,
                    height: "4px",
                    background: "linear-gradient(90deg, #60A5FA, #A855F7, #60A5FA)",
                    backgroundSize: "200% auto",
                    animation: "gradientMove 3s linear infinite",
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      <style>{`
        @keyframes gradientMove {
          0% { background-position: 0% 50%; }
          100% { background-position: 200% 50%; }
        }
        .premium-testimonial-card {
          transition: all 0.4s cubic-bezier(0.2, 0.9, 0.4, 1.1);
        }
        .premium-testimonial-card:hover p {
          color: #FFFFFF;
          text-shadow: 0 0 6px rgba(96,165,250,0.3);
        }
      `}</style>
    </>
  );
}

/* ---------------- SERVICES PAGE ---------------- */

function ServicesPage() {
  const services = [
    {
      title: "AI & Digital Solutions",
      actionLabel: "Explore AI solutions →",
      description: "Design intelligent, scalable systems that reduce friction and unlock operational efficiency.",
      detailedDescription: "We create tailored AI and automation solutions that simplify complex workflows, connect critical systems, and surface real-time insight. By combining Power Automate, SharePoint, Power BI, and intelligent agents, we help organisations modernise delivery with measurable impact.",
      quoteLink: "/request-quote?service=Process%20Automation",
      benefits: [
        "4,160+ annual work hours saved",
        "£91,500+ cost savings achieved",
        "Real-time dashboards and analytics",
        "Seamless integration with existing systems",
      ],
      icon: (
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="7" y="5" width="10" height="10" rx="2" stroke="url(#gradRobot)" strokeWidth="1.5" />
          <circle cx="10" cy="10" r="1.2" fill="url(#gradRobot)" />
          <circle cx="14" cy="10" r="1.2" fill="url(#gradRobot)" />
          <line x1="12" y1="5" x2="12" y2="2" stroke="url(#gradRobot)" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="12" cy="2" r="1" fill="url(#gradRobot)" />
          <rect x="8" y="15" width="8" height="6" rx="1.5" stroke="url(#gradRobot)" strokeWidth="1.5" />
          <line x1="6" y1="16" x2="4" y2="14" stroke="url(#gradRobot)" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="18" y1="16" x2="20" y2="14" stroke="url(#gradRobot)" strokeWidth="1.5" strokeLinecap="round" />
          <defs>
            <linearGradient id="gradRobot" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="100%" stopColor="#A855F7" />
            </linearGradient>
          </defs>
        </svg>
      ),
    },
    {
      title: "Film Production",
      actionLabel: "Discuss a film project →",
      description: "Create compelling visual stories that inform, persuade, and inspire action.",
      detailedDescription: "We develop documentary films, interviews, and campaign content that bring public health, community insight, and social impact to life. Our work is rooted in clarity, credibility, and audience connection, helping organisations communicate with depth and conviction.",
      quoteLink: "/request-quote?service=Other",
      benefits: [
        "Community-centred documentaries and interviews",
        "Multi-camera, 6K raw workflow",
        "Cinematic aerial and drone storytelling",
        "Distribution-ready final deliverables",
      ],
      icon: (
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="2" y="6" width="16" height="12" rx="2" stroke="url(#grad2)" strokeWidth="1.5" />
          <path d="M18 9L22 6V18L18 15" stroke="url(#grad2)" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="8" cy="12" r="2" fill="url(#grad2)" />
          <defs>
            <linearGradient id="grad2" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="100%" stopColor="#A855F7" />
            </linearGradient>
          </defs>
        </svg>
      ),
    },
    {
      title: "Research & Insights",
      actionLabel: "Discuss research →",
      description: "Deliver evidence-led strategies with clarity, rigor, and lasting relevance.",
      detailedDescription: "We deliver high-quality research, evaluation, impact measurement, and strategic reporting for public, private, and third-sector organisations. From programme evaluations and stakeholder research to evidence reviews and policy analysis, we help clients turn insight into confident action.",
      quoteLink: "/request-quote?service=Research%20%26%20Evaluation",
      benefits: [
        "Independent evaluations",
        "Impact & outcomes reporting",
        "Research & data analysis",
        "Actionable recommendations",
      ],
      icon: (
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="3" y="3" width="18" height="18" rx="2" stroke="url(#grad3)" strokeWidth="1.5" />
          <path d="M7 16L10 12L13 15L18 9" stroke="url(#grad3)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M7 12H7.01M17 12H17.01" stroke="url(#grad3)" strokeWidth="2" strokeLinecap="round" />
          <defs>
            <linearGradient id="grad3" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="100%" stopColor="#A855F7" />
            </linearGradient>
          </defs>
        </svg>
      ),
    },
    {
      title: "Training & Workshops",
      actionLabel: "Explore AI training →",
      description: "Build confident teams with practical knowledge and future-ready capability.",
      detailedDescription: "We design bespoke programmes in AI literacy, equality and inclusion, digital skills, and organisational development. Our interactive workshops equip teams with practical tools, strategic thinking, and the confidence to lead meaningful change.",
      quoteLink: "/request-quote?service=AI%20Training",
      benefits: [
        "AI & digital transformation training",
        "EDI & cultural competency development",
        "Interactive workshops & masterclasses",
        "Bespoke learning programmes",
      ],
      icon: (
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 6V4M12 6C13.1046 6 14 6.89543 14 8C14 9.10457 13.1046 10 12 10M12 6C10.8954 6 10 6.89543 10 8C10 9.10457 10.8954 10 12 10M12 10V12M12 12H9M12 12H15M12 12V14M12 14C9.79086 14 8 15.7909 8 18M12 14C14.2091 14 16 15.7909 16 18" stroke="url(#grad4)" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M12 20V22" stroke="url(#grad4)" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="12" cy="12" r="9" stroke="url(#grad4)" strokeWidth="1.5" />
          <defs>
            <linearGradient id="grad4" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="100%" stopColor="#A855F7" />
            </linearGradient>
          </defs>
        </svg>
      ),
    },
  ];

  const animatedBorderStyles = `
    @keyframes rotateGradient {
      0% { --angle: 0deg; }
      100% { --angle: 360deg; }
    }
    @property --angle {
      syntax: '<angle>';
      initial-value: 0deg;
      inherits: false;
    }
    .premium-border-card {
      position: relative;
      background: #0F1622;
      border-radius: 28px;
      transition: transform 0.3s, box-shadow 0.3s;
      isolation: isolate;
    }
    .premium-border-card::before {
      content: '';
      position: absolute;
      inset: -2px;
      border-radius: inherit;
      background: conic-gradient(from var(--angle), #60A5FA, #A855F7, #EC4899, #F97316, #60A5FA);
      animation: rotateGradient 4s linear infinite;
      z-index: -2;
    }
    .premium-border-card::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
      background: #0F1622;
      z-index: -1;
    }
    .premium-border-card:hover::before {
      filter: blur(3px);
      transition: filter 0.3s ease;
    }
  `;

  const primaryButtonLocal = {
    display: "inline-block",
    padding: "12px 24px",
    background: "linear-gradient(135deg, #60A5FA 0%, #A855F7 100%)",
    borderRadius: "40px",
    color: "white",
    fontWeight: 600,
    fontSize: "14px",
    border: "none",
    cursor: "pointer",
    transition: "opacity 0.2s, transform 0.2s",
    opacity: 0.9,
  };
  const serviceDisplayOrder = [
    services[0],
    services[3],
    services[1],
    services[2],
  ];

  return (
    <section
      style={{
        width: "100%",
        minHeight: "100vh",
        padding: "140px 80px 100px",
        background: "#07111F",
        color: "white",
        boxSizing: "border-box",
      }}
    >
      <style>{animatedBorderStyles}</style>
      <div style={{ maxWidth: "1280px", margin: "0 auto" }}>
        <p
          style={{
            color: "#60A5FA",
            textTransform: "uppercase",
            letterSpacing: "1.4px",
            fontWeight: 700,
            marginBottom: "18px",
          }}
        >
          What We Offer
        </p>

        <h1
          style={{
            fontSize: "76px",
            lineHeight: "0.96",
            letterSpacing: "-3px",
            margin: "0 0 20px",
            maxWidth: "980px",
          }}
        >
          Services That Drive Real Impact
        </h1>

        <p
          style={{
            color: "#CBD5E1",
            fontSize: "21px",
            lineHeight: "1.85",
            maxWidth: "780px",
            margin: "0 0 60px",
          }}
        >
          When processes feel fragmented, evidence is difficult to act on, or teams are unsure where AI fits, progress can stall. ImpactQi brings together digital delivery, research and storytelling to help organisations clarify the challenge, shape a practical response and build solutions that strengthen services, support confident decisions and create lasting value.
        </p>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "30px",
            justifyContent: "center",
          }}
        >
          {serviceDisplayOrder.map((service, idx) => (
            <div
              key={idx}
              className="premium-border-card"
              style={{
                flex: "1 1 280px",
                minWidth: "250px",
                padding: "28px",
                display: "flex",
                flexDirection: "column",
              }}
            >
              <div style={{ marginBottom: "24px" }}>{service.icon}</div>
              <h2
                style={{
                  fontSize: "clamp(21px, 1.8vw, 26px)",
                  lineHeight: "1.2",
                  overflowWrap: "anywhere",
                  textWrap: "balance",
                  maxWidth: "100%",
                  marginBottom: "16px",
                  color: "white",
                  letterSpacing: "-1px",
                }}
              >
                {service.title}
              </h2>
              <p
                style={{
                  color: "#60A5FA",
                  fontSize: "18px",
                  marginBottom: "20px",
                  lineHeight: "1.5",
                }}
              >
                {service.description}
              </p>
              <p
                style={{
                  color: "#CBD5E1",
                  fontSize: "16px",
                  lineHeight: "1.8",
                  marginBottom: "24px",
                }}
              >
                {service.detailedDescription}
              </p>
              <div style={{ marginBottom: "24px" }}>
                {service.benefits.map((benefit, i) => (
                  <div
                    key={i}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      marginBottom: "12px",
                    }}
                  >
                    <span
                      style={{
                        width: "6px",
                        height: "6px",
                        borderRadius: "50%",
                        background: "#60A5FA",
                      }}
                    />
                    <span style={{ color: "#E2E8F0", fontSize: "14px" }}>
                      {benefit}
                    </span>
                  </div>
                ))}
              </div>
              <a
                href={service.quoteLink}
                style={{
                  ...primaryButtonLocal,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "100%",
                  minHeight: "48px",
                  boxSizing: "border-box",
                  textAlign: "center",
                  textDecoration: "none",
                  marginTop: "auto",
                }}
              >
                {service.actionLabel}
              </a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- GOVERNANCE PAGE ---------------- */

function GovernancePage() {
  const isMobile = useIsMobile();
  const amenities = [
    {
      title: "Agent Strategy & Risk",
      text: "Define each Copilot Studio agent's purpose, users, permitted tasks, risk level, and the outcomes it is expected to support.",
      type: "framework",
    },
    {
      title: "Knowledge & Access",
      text: "Review knowledge sources, permissions, connectors, and actions so agents use approved information and operate within clear boundaries.",
      type: "audit",
    },
    {
      title: "Evaluation & Monitoring",
      text: "Test groundedness, accuracy, safety, and task completion; monitor usage, latency, and cost as agents and content change.",
      type: "quality",
    },
    {
      title: "Human Oversight",
      text: "Set clear escalation, review, incident, and approval routes so people stay accountable for consequential decisions and actions.",
      type: "change",
    },
  ];

  const GovernanceIcon = ({ type }) => {
    const common = {
      width: 28,
      height: 28,
      viewBox: "0 0 24 24",
      fill: "none",
      xmlns: "http://www.w3.org/2000/svg",
    };

    if (type === "framework") {
      return (
        <svg {...common}>
          <path d="M12 3L4 7V11C4 16 7.5 20.5 12 21C16.5 20.5 20 16 20 11V7L12 3Z" stroke="url(#govGrad)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M8 10L12 13L16 10" stroke="url(#govGrad)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <defs>
            <linearGradient id="govGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="100%" stopColor="#A855F7" />
            </linearGradient>
          </defs>
        </svg>
      );
    }

    if (type === "audit") {
      return (
        <svg {...common}>
          <path d="M6 4H18C19.1 4 20 4.9 20 6V18C20 19.1 19.1 20 18 20H6C4.9 20 4 19.1 4 18V6C4 4.9 4.9 4 6 4Z" stroke="url(#govGrad)" strokeWidth="1.5"/>
          <path d="M8 9H16" stroke="url(#govGrad)" strokeWidth="1.5" strokeLinecap="round"/>
          <path d="M8 13H13" stroke="url(#govGrad)" strokeWidth="1.5" strokeLinecap="round"/>
          <path d="M8 17H12" stroke="url(#govGrad)" strokeWidth="1.5" strokeLinecap="round"/>
          <defs>
            <linearGradient id="govGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="100%" stopColor="#A855F7" />
            </linearGradient>
          </defs>
        </svg>
      );
    }

    if (type === "quality") {
      return (
        <svg {...common}>
          <path d="M12 4L5 7V11C5 15.86 8.74 19.97 12 21C15.26 19.97 19 15.86 19 11V7L12 4Z" stroke="url(#govGrad)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M9.5 12.5L11.5 14.5L15.5 10.5" stroke="url(#govGrad)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <defs>
            <linearGradient id="govGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="100%" stopColor="#A855F7" />
            </linearGradient>
          </defs>
        </svg>
      );
    }

    return (
      <svg {...common}>
        <path d="M4 12H20" stroke="url(#govGrad)" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M12 4L16 8L12 12" stroke="url(#govGrad)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M12 20L16 16L12 12" stroke="url(#govGrad)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        <defs>
          <linearGradient id="govGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="100%" stopColor="#A855F7" />
          </linearGradient>
        </defs>
      </svg>
    );
  };

  const animatedBorderStyles = `
    @keyframes rotateGradient {
      0% { --angle: 0deg; }
      100% { --angle: 360deg; }
    }
    @property --angle {
      syntax: '<angle>';
      initial-value: 0deg;
      inherits: false;
    }
    .premium-border-card {
      position: relative;
      background: #0F1622;
      border-radius: 28px;
      transition: transform 0.3s, box-shadow 0.3s;
      isolation: isolate;
      overflow: visible;
      box-shadow: 0 0 0 1px rgba(255,255,255,0.04), 0 18px 50px rgba(2, 6, 23, 0.38);
    }
    .premium-border-card::before {
      content: '';
      position: absolute;
      inset: -3px;
      border-radius: inherit;
      background: conic-gradient(from var(--angle), rgba(96,165,250,0.98), rgba(168,85,247,0.98), rgba(236,72,153,0.95), rgba(249,115,22,0.9), rgba(96,165,250,0.98));
      animation: rotateGradient 2.2s linear infinite;
      z-index: -2;
      filter: blur(0.3px) saturate(1.2);
    }
    .premium-border-card::after {
      content: '';
      position: absolute;
      inset: 1px;
      border-radius: inherit;
      background: linear-gradient(135deg, rgba(7,17,31,0.96), rgba(15,23,42,0.98));
      z-index: -1;
    }
    .premium-border-card:hover {
      transform: translateY(-3px);
      box-shadow: 0 0 0 1px rgba(96,165,250,0.22), 0 20px 55px rgba(2, 6, 23, 0.5), 0 0 34px rgba(96,165,250,0.16);
    }
    .premium-border-card:hover::before {
      filter: blur(2px) saturate(1.3);
      transition: filter 0.3s ease;
    }
  `;

  return (
    <section
      style={{
        width: "100%",
        minHeight: "100vh",
        padding: isMobile ? "120px 18px 60px" : "140px 80px 100px",
        background: "#07111F",
        color: "white",
        boxSizing: "border-box",
      }}
    >
      <style>{animatedBorderStyles}</style>
      <div style={{ maxWidth: "1280px", margin: "0 auto" }}>
        <p style={{ ...sectionTag, marginBottom: "18px" }}>Governance & Quality</p>
        <div>
          <h1 style={{ fontSize: isMobile ? "42px" : "64px", lineHeight: 1.05, margin: 0, maxWidth: "760px" }}>
            Governance and assurance for Copilot Studio agents
          </h1>
          <p style={{ color: "#CBD5E1", fontSize: "18px", lineHeight: 1.9, maxWidth: "700px", margin: "24px 0 32px" }}>
            We help organisations govern Copilot Studio and custom agents throughout their lifecycle, from strategy and development through release, evaluation and ongoing optimisation. A clear, proportionate approach to knowledge, actions, permissions, human oversight and usage helps agents remain useful, measurable and accountable in real workflows.
          </p>

          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(2, minmax(0, 1fr))", gap: "18px", marginBottom: "36px" }}>
            {amenities.map((item) => (
              <div
                key={item.title}
                className="premium-border-card"
                style={{
                  padding: "24px",
                  borderRadius: "22px",
                  background: "rgba(255,255,255,0.04)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  minHeight: "160px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "14px", marginBottom: "18px" }}>
                  <div style={{ width: 48, height: 48, borderRadius: 14, display: "grid", placeItems: "center", background: "rgba(96,165,250,0.16)", border: "1px solid rgba(96,165,250,0.28)" }}>
                    <GovernanceIcon type={item.type} />
                  </div>
                  <h3 style={{ margin: 0, fontSize: "20px", color: "#F8FAFC" }}>{item.title}</h3>
                </div>
                <p style={{ color: "#CBD5E1", fontSize: "15px", lineHeight: 1.8, margin: 0 }}>{item.text}</p>
              </div>
            ))}
          </div>

         <div
  style={{
    display: "grid",
    gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr",
    columnGap: "12px",
    rowGap: "6px",
    alignItems: "stretch"
  }}
>
            <div className="premium-border-card" style={{ padding: "20px", height: "100%", borderRadius: "28px", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.08)", display: "flex", flexDirection: "column", justifyContent: "flex-start" }}>
              <h3 style={{ fontSize: "24px", margin: 0, color: "#F8FAFC" }}>Agent governance services</h3>
              <div style={{ marginTop: "18px", color: "#CBD5E1", lineHeight: 1.85 }}>
                <div style={{ marginBottom: "12px", display: "flex", justifyContent: "center" }}>
                  <div style={{ borderRadius: "14px", overflow: "hidden", border: "1px solid rgba(255,255,255,0.06)", background: "rgba(2,6,23,0.6)", padding: "0px", width: "100%", height: isMobile ? "180px" : "220px" }}>
                    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#07111F" }}>
                      <img
                        src="/governance-services-illustration.JPG"
                        alt="Illustration showing governance, people and systems"
                        style={{ width: "100%", height: "100%", objectFit: "fill", display: "block", borderRadius: "8px" }}
                      />
                    </div>
                  </div>
                </div>

                <p style={{ margin: 0 }}>We deliver streamlined, practical governance and assurance support for:</p>
                <ul style={{ paddingLeft: "20px", marginTop: "14px" }}>
                  <li>Copilot Studio and agent strategy, roles, and risk assessment</li>
                  <li>Agent instructions, knowledge sources, permissions, and action review</li>
                  <li>Test scenarios for groundedness, accuracy, safety, and task completion</li>
                  <li>Usage, token, latency, and cost monitoring with clear controls</li>
                  <li>Human oversight, escalation, audit trails, and change approvals</li>
                </ul>
              </div>
            </div>

            <div className="premium-border-card" style={{ padding: "20px", height: "100%", borderRadius: "28px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", display: "flex", flexDirection: "column", justifyContent: "flex-start" }}>
              <div>
                <p style={{ color: "#60A5FA", fontWeight: 700, letterSpacing: "1px", marginBottom: "14px" }}>Governance across the agent lifecycle</p>
                <ul style={{ color: "#CBD5E1", paddingLeft: "20px", lineHeight: 1.9, margin: 0 }}>
                  <li>Set agent purpose, intended users, boundaries, and acceptable use before development.</li>
                  <li>Review knowledge sources, permissions, data flows, connectors, and actions.</li>
                  <li>Test representative prompts, expected answers, refusals, and human handoffs before release.</li>
                  <li>Evaluate groundedness, accuracy, safety, accessibility, and successful task completion.</li>
                  <li>Monitor token and usage patterns, latency, and cost, then optimise where appropriate.</li>
                  <li>Maintain change records, version reviews, incident routes, and ongoing assurance.</li>
                </ul>
              </div>

              <div style={{ display: "grid", gap: "12px", marginTop: "12px" }}>
                <div style={{ padding: "20px", borderRadius: "18px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
                  <strong style={{ display: "block", color: "#F8FAFC", marginBottom: "8px" }}>Grounded in trusted knowledge</strong>
                  <span style={{ color: "#CBD5E1" }}>Review content ownership, access permissions, source quality, and how Copilot Studio agents use organisational knowledge.</span>
                </div>
                <div style={{ padding: "20px", borderRadius: "18px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
                  <strong style={{ display: "block", color: "#F8FAFC", marginBottom: "8px" }}>Measured and accountable</strong>
                  <span style={{ color: "#CBD5E1" }}>Keep evidence of testing, approvals, changes, incidents, and usage so teams can understand and improve agent behaviour.</span>
                </div>
              </div>
            </div>

            <div className="premium-border-card" style={{ gridColumn: isMobile ? "auto" : "1 / span 2", padding: "24px", borderRadius: "28px", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", display: "flex", flexDirection: "column" }}>
              <div style={{ marginBottom: "18px" }}>
                <div style={{ borderRadius: "12px", overflow: "hidden", border: "1px solid rgba(255,255,255,0.04)", background: "rgba(2,6,23,0.6)", padding: "6px", width: "100%", height: isMobile ? "220px" : "280px" }}>
                  <img src="/governance-hero.png" alt="Governance illustration" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", borderRadius: "8px" }} />
                </div>
              </div>

              <p style={{ color: "#60A5FA", fontWeight: 700, letterSpacing: "1px", margin: "0 0 12px 0" }}>Assurance for agents in real workflows</p>

              <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "12px" }}>
                <div style={{ padding: "18px", borderRadius: "14px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                  <strong style={{ display: "block", color: "#F8FAFC", marginBottom: "6px" }}>Control what agents can access and do</strong>
                  <span style={{ color: "#CBD5E1" }}>Define access, approved knowledge, connectors, and action permissions. Design boundaries and escalation around the risk and context of each agent.</span>
                </div>

                <div style={{ padding: "18px", borderRadius: "14px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                  <strong style={{ display: "block", color: "#F8FAFC", marginBottom: "6px" }}>Evaluate groundedness and task quality</strong>
                  <span style={{ color: "#CBD5E1" }}>Use representative tests to assess whether Copilot Studio agents use trusted sources, respond appropriately, complete intended tasks, and hand off when needed.</span>
                </div>

                <div style={{ padding: "18px", borderRadius: "14px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                  <strong style={{ display: "block", color: "#F8FAFC", marginBottom: "6px" }}>Manage usage and optimise responsibly</strong>
                  <span style={{ color: "#CBD5E1" }}>Review usage and token consumption, latency, and cost per task, then tune instructions, workflows, and controls to reduce waste without compromising quality.</span>
                </div>

                <div style={{ padding: "18px", borderRadius: "14px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                  <strong style={{ display: "block", color: "#F8FAFC", marginBottom: "6px" }}>Keep people accountable</strong>
                  <span style={{ color: "#CBD5E1" }}>Plan human review, escalation, incident handling and change approval as part of the service from the beginning.</span>
                </div>
              </div>

              <div style={{ marginTop: "12px", display: "flex", justifyContent: isMobile ? "stretch" : "flex-start" }}>
                <a href="/request-quote?service=AI%20Strategy" style={{ ...primaryButton, textDecoration: "none", display: "inline-flex", justifyContent: "center", width: isMobile ? "100%" : "auto", padding: "12px 22px", borderRadius: "40px", boxShadow: "0 12px 28px rgba(37,99,235,0.18), 0 4px 12px rgba(59,130,246,0.08)" }}>
                      Talk through your needs →
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- CONTACT PAGE ---------------- */

function ContactPage() {
  const [formData, setFormData] = useState({ name: "", email: "", message: "" });
  const [submitted, setSubmitted] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const subject = `Website enquiry from ${formData.name || "a visitor"}`;
    const body = [
      `Name: ${formData.name || ""}`,
      `Email: ${formData.email || ""}`,
      "",
      `Message:\n${formData.message || ""}`,
    ].join("\n");

    window.location.href = `mailto:info@impactqi.online?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 5000);
  };

  const assetMapItems = [
    { title: "Who We Are", value: "Impact-led research, film and digital strategy" },
    { title: "Where We Worked", value: "NHS, education, communities and public sector partners" },
    { title: "What We Built", value: "Campaign films, evidence reports and automation systems" },
    { title: "What We Deliver", value: "Insight, storytelling, engagement and service transformation" },
  ];

  const assetMapEmbedUrl = "https://www.google.com/maps?q=London%2C%20United%20Kingdom&z=6&output=embed";

  return (
    <section
      style={{
        width: "100%",
        minHeight: "100vh",
        padding: "140px 80px 100px",
        background: "#07111F",
        color: "white",
        boxSizing: "border-box",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: "-20%",
          right: "-10%",
          width: "600px",
          height: "600px",
          background: "radial-gradient(circle, rgba(96,165,250,0.15), transparent 70%)",
          filter: "blur(80px)",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: "-20%",
          left: "-10%",
          width: "500px",
          height: "500px",
          background: "radial-gradient(circle, rgba(168,85,247,0.15), transparent 70%)",
          filter: "blur(80px)",
          pointerEvents: "none",
        }}
      />

      <div style={{ maxWidth: "1280px", margin: "0 auto", position: "relative", zIndex: 2 }}>
        <div style={{ textAlign: "center", marginBottom: "60px" }}>
          <p
            style={{
              color: "#60A5FA",
              textTransform: "uppercase",
              letterSpacing: "2px",
              fontWeight: 700,
              marginBottom: "18px",
            }}
          >
            Get In Touch
          </p>
          <h1
            style={{
              fontSize: "76px",
              lineHeight: "0.96",
              letterSpacing: "-3px",
              margin: "0 0 20px",
            }}
          >
            Let's Work Together
          </h1>
          <p
            style={{
              color: "#CBD5E1",
              fontSize: "21px",
              lineHeight: "1.85",
              maxWidth: "780px",
              margin: "0 auto",
            }}
          >
            Ready to transform your organisation? Get in touch to discuss how we can help.
          </p>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gap: "32px",
            alignItems: "stretch",
          }}
          className="contact-grid"
        >
          <div style={{ display: "grid", gap: "24px", alignItems: "stretch" }}>
            <div
              style={{
                background: "rgba(255,255,255,0.05)",
                backdropFilter: "blur(16px)",
                borderRadius: "36px",
                border: "1px solid rgba(255,255,255,0.08)",
                padding: "40px",
                transition: "transform 0.3s, box-shadow 0.3s",
                position: "relative",
                overflow: "hidden",
              }}
              className="contact-info-card"
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-6px)";
                e.currentTarget.style.borderColor = "rgba(96,165,250,0.4)";
                e.currentTarget.style.boxShadow = "0 25px 40px rgba(0,0,0,0.3)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)";
                e.currentTarget.style.boxShadow = "none";
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: "4px",
                  background: "linear-gradient(90deg, #60A5FA, #A855F7, #EC4899)",
                }}
              />
              <h2 style={{ fontSize: "28px", marginBottom: "32px", letterSpacing: "-1px" }}>
                Direct Contact
              </h2>
              <div style={{ marginBottom: "28px" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "14px",
                    marginBottom: "20px",
                  }}
                >
                  <div
                    style={{
                      width: "44px",
                      height: "44px",
                      borderRadius: "50%",
                      background: "rgba(96,165,250,0.15)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#60A5FA"
                      strokeWidth="2"
                    >
                      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                      <polyline points="22,6 12,13 2,6" />
                    </svg>
                  </div>
                  <div>
                    <p style={{ color: "#60A5FA", marginBottom: "4px", fontWeight: 600 }}>
                      Email
                    </p>
                    <a
                      href="mailto:info@impactqi.online"
                      style={{ color: "#E2E8F0", textDecoration: "none", fontSize: "18px" }}
                    >
                      info@impactqi.online
                    </a>
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "14px",
                    marginBottom: "20px",
                  }}
                >
                  <div
                    style={{
                      width: "44px",
                      height: "44px",
                      borderRadius: "50%",
                      background: "rgba(96,165,250,0.15)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#60A5FA"
                      strokeWidth="2"
                    >
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                  </div>
                  <div>
                    <p style={{ color: "#60A5FA", marginBottom: "4px", fontWeight: 600 }}>
                      Location
                    </p>
                    <p style={{ color: "#CBD5E1", margin: 0 }}>London, United Kingdom</p>
                  </div>
                </div>
              </div>
              <div>
                <p style={{ color: "#60A5FA", marginBottom: "8px", fontWeight: 600 }}>Follow Us</p>
                <div style={{ display: "flex", gap: "20px", flexWrap: "wrap" }}>
                  <a
                    href="https://www.linkedin.com/company/impactqi/"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: "#CBD5E1", textDecoration: "none", transition: "color 0.2s" }}
                    onMouseEnter={(e) => (e.target.style.color = "#60A5FA")}
                    onMouseLeave={(e) => (e.target.style.color = "#CBD5E1")}
                  >
                    LinkedIn
                  </a>
                  <a
                    href="https://x.com/impact_qi"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: "#CBD5E1", textDecoration: "none", transition: "color 0.2s" }}
                    onMouseEnter={(e) => (e.target.style.color = "#60A5FA")}
                    onMouseLeave={(e) => (e.target.style.color = "#CBD5E1")}
                  >
                    X
                  </a>
                  <a
                    href="https://www.instagram.com/impact_qi"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: "#CBD5E1", textDecoration: "none", transition: "color 0.2s" }}
                    onMouseEnter={(e) => (e.target.style.color = "#60A5FA")}
                    onMouseLeave={(e) => (e.target.style.color = "#CBD5E1")}
                  >
                    Instagram
                  </a>
                </div>
              </div>
            </div>

            <div
              style={{
                background: "linear-gradient(135deg, rgba(96,165,250,0.1), rgba(168,85,247,0.1))",
                borderRadius: "36px",
                border: "1px solid rgba(255,255,255,0.08)",
                padding: "32px",
                textAlign: "center",
                transition: "transform 0.3s",
              }}
              className="quote-card"
              onMouseEnter={(e) => (e.currentTarget.style.transform = "translateY(-6px)")}
              onMouseLeave={(e) => (e.currentTarget.style.transform = "translateY(0)")}
            >
              <h3 style={{ fontSize: "24px", marginBottom: "12px" }}>Let’s talk about your project</h3>
              <p style={{ color: "#CBD5E1", marginBottom: "24px" }}>
                Have a question or an early idea? Share a few details and we can talk through what might work. No pressure to have everything figured out.
              </p>
              <a
                href="/request-quote"
                style={{
                  ...primaryButton,
                  textDecoration: "none",
                  display: "inline-block",
                  padding: "14px 32px",
                }}
              >
                Start a conversation →
              </a>
            </div>

            <div
              style={{
                background: "rgba(255,255,255,0.05)",
                backdropFilter: "blur(16px)",
                borderRadius: "36px",
                border: "1px solid rgba(255,255,255,0.08)",
                padding: "40px",
              }}
            >
              <h2 style={{ fontSize: "28px", marginBottom: "20px", letterSpacing: "-1px" }}>
                Where to Find Us
              </h2>
              <div
                style={{
                  height: "320px",
                  borderRadius: "24px",
                  overflow: "hidden",
                  border: "1px solid rgba(255,255,255,0.08)",
                }}
              >
                <iframe
                  title="Google Map embed"
                  src={assetMapEmbedUrl}
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            </div>
          </div>

          <div style={{ display: "grid", gap: "24px", alignItems: "stretch" }}>
            <div
              style={{
                background: "rgba(255,255,255,0.05)",
                backdropFilter: "blur(16px)",
                borderRadius: "36px",
                border: "1px solid rgba(255,255,255,0.08)",
                padding: "40px",
                marginBottom: "32px",
                transition: "transform 0.3s",
                position: "relative",
                overflow: "hidden",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-6px)";
                e.currentTarget.style.borderColor = "rgba(96,165,250,0.4)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)";
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: "4px",
                  background: "linear-gradient(90deg, #A855F7, #60A5FA, #EC4899)",
                }}
              />
              <h2 style={{ fontSize: "28px", marginBottom: "16px", letterSpacing: "-1px" }}>
                Book a Free Consultation
              </h2>
              <p style={{ color: "#CBD5E1", marginBottom: "28px", lineHeight: "1.8" }}>
                Schedule a 30‑minute discovery call to discuss your needs and explore how we can help.
              </p>
              <a
                href="https://calendly.com/ourimpactldn/30min"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  ...secondaryButton,
                  textDecoration: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "12px",
                  padding: "16px 32px",
                  background: "linear-gradient(135deg, #2563EB, #60A5FA)",
                  border: "none",
                }}
              >
                <span>Book Your Slot</span>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </a>
            </div>

            <div
              style={{
                background: "rgba(255,255,255,0.05)",
                backdropFilter: "blur(16px)",
                borderRadius: "36px",
                border: "1px solid rgba(255,255,255,0.08)",
                padding: "40px",
              }}
            >
              <h2 style={{ fontSize: "28px", marginBottom: "24px", letterSpacing: "-1px" }}>
                Send a Message
              </h2>
              {submitted ? (
                <div
                  style={{
                    background: "rgba(96,165,250,0.2)",
                    padding: "20px",
                    borderRadius: "20px",
                    textAlign: "center",
                  }}
                >
                  <p style={{ color: "#60A5FA", marginBottom: "8px" }}>✓ Message sent!</p>
                  <p style={{ color: "#CBD5E1" }}>We'll get back to you within 24 hours.</p>
                </div>
              ) : (
                <form onSubmit={handleSubmit}>
                  <div style={{ marginBottom: "24px" }}>
                    <label
                      style={{
                        display: "block",
                        marginBottom: "8px",
                        color: "#93C5FD",
                        fontWeight: 500,
                      }}
                    >
                      Name
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      required
                      style={{
                        width: "100%",
                        padding: "14px 18px",
                        borderRadius: "16px",
                        border: "1px solid rgba(255,255,255,0.08)",
                        background: "rgba(255,255,255,0.04)",
                        color: "white",
                        fontSize: "16px",
                        outline: "none",
                        transition: "border 0.2s",
                      }}
                      onFocus={(e) => (e.target.style.borderColor = "#60A5FA")}
                      onBlur={(e) => (e.target.style.borderColor = "rgba(255,255,255,0.08)")}
                    />
                  </div>
                  <div style={{ marginBottom: "24px" }}>
                    <label
                      style={{
                        display: "block",
                        marginBottom: "8px",
                        color: "#93C5FD",
                        fontWeight: 500,
                      }}
                    >
                      Email
                    </label>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      required
                      style={{
                        width: "100%",
                        padding: "14px 18px",
                        borderRadius: "16px",
                        border: "1px solid rgba(255,255,255,0.08)",
                        background: "rgba(255,255,255,0.04)",
                        color: "white",
                        fontSize: "16px",
                        outline: "none",
                        transition: "border 0.2s",
                      }}
                      onFocus={(e) => (e.target.style.borderColor = "#60A5FA")}
                      onBlur={(e) => (e.target.style.borderColor = "rgba(255,255,255,0.08)")}
                    />
                  </div>
                  <div style={{ marginBottom: "28px" }}>
                    <label
                      style={{
                        display: "block",
                        marginBottom: "8px",
                        color: "#93C5FD",
                        fontWeight: 500,
                      }}
                    >
                      Message
                    </label>
                    <textarea
                      name="message"
                      rows="4"
                      value={formData.message}
                      onChange={handleChange}
                      required
                      style={{
                        width: "100%",
                        padding: "14px 18px",
                        borderRadius: "16px",
                        border: "1px solid rgba(255,255,255,0.08)",
                        background: "rgba(255,255,255,0.04)",
                        color: "white",
                        fontSize: "16px",
                        outline: "none",
                        fontFamily: "inherit",
                        resize: "vertical",
                      }}
                      onFocus={(e) => (e.target.style.borderColor = "#60A5FA")}
                      onBlur={(e) => (e.target.style.borderColor = "rgba(255,255,255,0.08)")}
                    />
                  </div>
                  <button
                    type="submit"
                    style={{
                      ...primaryButton,
                      width: "100%",
                      padding: "16px",
                      fontSize: "16px",
                      fontWeight: "bold",
                      cursor: "pointer",
                    }}
                  >
                    Send Message →
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .contact-info-card:hover, .quote-card:hover, .contact-card:hover {
          transform: translateY(-6px);
          box-shadow: 0 25px 40px rgba(0,0,0,0.3);
          border-color: rgba(96,165,250,0.3);
        }
      `}</style>
    </section>
  );
}

/* ---------------- FLOATING CHAT WIDGET ---------------- */

function ChatWidget() {
  return <Chatbot />;
}

/* ---------------- APP ---------------- */
const mobileMenuItem = {
  width: "100%",
  padding: "13px 15px",
  textAlign: "left",
  background: "rgba(255,255,255,0.035)",
  border: "1px solid rgba(255,255,255,0.07)",
  borderRadius: "12px",
  color: "#E2E8F0",
  cursor: "pointer",
  fontSize: "15px",
  fontWeight: 600,
  transition: "background 160ms ease, border-color 160ms ease, color 160ms ease",
};
const mobileNavigationItems = [
  { page: "home", label: "Home" },
  { page: "about", label: "About" },
  { page: "services", label: "Services" },
  { page: "contact", label: "Contact" },
  { page: "automation", label: "Automation & AI" },
  { page: "training", label: "AI Training" },
  { page: "governance", label: "Governance & Quality" },
  { page: "film", label: "Film Project" },
  { page: "research", label: "Research" },
  { page: "health-intelligence", label: "Health Intelligence" },
  { page: "intelligence", label: "Health & Research Intelligence" },
  { page: "terms", label: "Terms" },
  { page: "members", label: "Member Access" },
];

function SiteFooter() {
  return (
    <footer className="site-footer">
      <style>{`
        .site-footer { padding: 38px clamp(20px, 5vw, 72px) 20px; border-top: 1px solid rgba(147,197,253,.12); background: #050D18; color: #CBD5E1; }
        .site-footer-inner { width: min(1240px, 100%); margin: 0 auto; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: start; gap: 30px 48px; }
        .site-footer-brand strong { display: block; color: #F8FAFC; font-size: 16px; }
        .site-footer-tagline { display: block; margin-top: 6px; color: #94A3B8; font-size: 13px; line-height: 1.6; }
        .site-footer-nav { display: grid; grid-template-columns: repeat(2, max-content); gap: 14px 36px; }
        .site-footer-link { color: #CBD5E1; font-size: 14px; line-height: 1.6; text-decoration: none; transition: color 160ms ease; }
        .site-footer-link:hover, .site-footer-link:focus-visible { color: #93C5FD; }
        .site-footer-bottom { grid-column: 1 / -1; padding-top: 16px; border-top: 1px solid rgba(147,197,253,.1); color: #64748B; font-size: 12px; }
        @media (max-width: 640px) {
          .site-footer { padding-top: 30px; }
          .site-footer-inner { grid-template-columns: 1fr; gap: 22px; }
          .site-footer-nav { width: 100%; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 20px; }
          .site-footer-bottom { grid-column: 1; }
        }
      `}</style>
      <div className="site-footer-inner">
        <div className="site-footer-brand">
          <strong>ImpactQi</strong>
          <span className="site-footer-tagline">Research-led insight. Human-centred transformation.</span>
        </div>
        <nav className="site-footer-nav" aria-label="Footer">
          <a className="site-footer-link" href="/services">Services</a>
          <a className="site-footer-link" href="/contact">Contact</a>
          <a className="site-footer-link" href="/terms-and-conditions">Terms &amp; Conditions</a>
          <a className="site-footer-link" href="mailto:info@impactqi.online">info@impactqi.online</a>
        </nav>
        <div className="site-footer-bottom">
          © {new Date().getFullYear()} ImpactQi. All rights reserved.
        </div>
      </div>
    </footer>
  );
}

/* ---------------- ROUTE CONFIG ---------------- */

const ROUTES = [
  { path: "/", page: "home", title: "ImpactQi | AI Automation, Research & Creative Digital Transformation", description: "ImpactQi helps organisations unlock intelligent automation, evidence-based research, documentary storytelling, and workforce capability building through strategic digital transformation." },
  { path: "/about", page: "about", title: "About | ImpactQi", description: "About ImpactQi: research-led insight and human-centred digital transformation for public health, education and community organisations." },
  { path: "/services", page: "services", title: "Services | ImpactQi", description: "ImpactQi services: AI & digital solutions, film production, research & insights, and training & workshops." },
  { path: "/contact", page: "contact", title: "Contact | ImpactQi", description: "Get in touch with ImpactQi for AI automation, research, film and training enquiries." },
  { path: "/research", page: "research", title: "Research | ImpactQi", description: "Published public health research and evidence from ImpactQi." },
  { path: "/health-intelligence", page: "health-intelligence", title: "Health Intelligence | ImpactQi", description: "Published OHID health statistics and linked research evidence." },
  { path: "/intelligence", page: "intelligence", title: "Intelligence | ImpactQi", description: "Unified health and research intelligence dashboard." },
  { path: "/automation", page: "automation", title: "Automation & AI | ImpactQi", description: "Intelligent automation and AI agent solutions for service delivery." },
  { path: "/training", page: "training", title: "AI Training | ImpactQi", description: "AI literacy, equality and inclusion, and digital skills training." },
  { path: "/governance", page: "governance", title: "Governance & Quality | ImpactQi", description: "Governance, quality and assurance frameworks for AI and digital services." },
  { path: "/film", page: "film", title: "Film Project | ImpactQi", description: "Documentary storytelling for public health and community impact." },
  { path: "/members", page: "members", title: "Member Access | ImpactQi", description: "ImpactQi member account and subscription management.", noIndex: true },
  { path: "/membership", page: "members", title: "Membership | ImpactQi", description: "ImpactQi membership plans and benefits.", noIndex: true },
  { path: "/admin/quotes", page: "admin-quotes", title: "Admin Quotes | ImpactQi", description: "Quote request administration.", noIndex: true },
  { path: "/request-quote", page: "quote-request", title: "Request a Quote | ImpactQi", description: "Request a quote for ImpactQi services." },
  { path: "/book-consultation", page: "book-consultation", title: "Book a Consultation | ImpactQi", description: "Book a consultation with ImpactQi." },
  { path: "/terms", page: "terms", title: "Terms and Conditions | ImpactQi", description: "ImpactQi terms and conditions." },
  { path: "/terms-and-conditions", page: "terms", title: "Terms and Conditions | ImpactQi", description: "ImpactQi terms and conditions." },
];

function pageFromPathname(pathname) {
  const exact = ROUTES.find((route) => route.path === pathname);
  if (exact) return exact.page;
  if (pathname === "/members" || pathname.startsWith("/member")) return "members";
  if (pathname.startsWith("/film/")) return "film";
  if (pathname.startsWith("/research/")) return "research";
  if (pathname === "/terms" || pathname === "/terms-and-conditions") return "terms";
  return null;
}

function pathFromPage(page) {
  const route = ROUTES.find((route) => route.page === page);
  return route ? route.path : "/";
}

function routeForPage(page) {
  return ROUTES.find((route) => route.page === page) || ROUTES[0];
}

function setPageMeta(page) {
  if (page === "not-found") {
    document.title = "Page not found | ImpactQi";
    const desc = "The page you're looking for isn't available.";
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "description";
      document.head.appendChild(meta);
    }
    meta.content = desc;
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = window.location.origin + "/";
    for (const name of ["og:title", "twitter:title"]) {
      let el = document.querySelector(`meta[property="${name}"],meta[name="${name}"]`);
      if (!el) {
        el = document.createElement("meta");
        el.setAttribute(name.startsWith("og") ? "property" : "name", name);
        document.head.appendChild(el);
      }
      el.content = "Page not found | ImpactQi";
    }
    for (const name of ["og:description", "twitter:description"]) {
      let el = document.querySelector(`meta[property="${name}"],meta[name="${name}"]`);
      if (!el) {
        el = document.createElement("meta");
        el.setAttribute(name.startsWith("og") ? "property" : "name", name);
        document.head.appendChild(el);
      }
      el.content = desc;
    }
    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement("meta");
      robots.name = "robots";
      document.head.appendChild(robots);
    }
    robots.content = "noindex, nofollow";
    return;
  }
  const route = routeForPage(page);
  document.title = route.title;

  let meta = document.querySelector('meta[name="description"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "description";
    document.head.appendChild(meta);
  }
  meta.content = route.description;

  let canonical = document.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement("link");
    canonical.rel = "canonical";
    document.head.appendChild(canonical);
  }
  canonical.href = window.location.origin + pathFromPage(page);

  for (const name of ["og:title", "twitter:title"]) {
    let el = document.querySelector(`meta[property="${name}"],meta[name="${name}"]`);
    if (!el) {
      el = document.createElement("meta");
      el.setAttribute(name.startsWith("og") ? "property" : "name", name);
      document.head.appendChild(el);
    }
    el.content = route.title;
  }
  for (const name of ["og:description", "twitter:description"]) {
    let el = document.querySelector(`meta[property="${name}"],meta[name="${name}"]`);
    if (!el) {
      el = document.createElement("meta");
      el.setAttribute(name.startsWith("og") ? "property" : "name", name);
      document.head.appendChild(el);
    }
    el.content = route.description;
  }

  const robots = document.querySelector('meta[name="robots"]');
  if (route.noIndex) {
    if (!robots) {
      const r = document.createElement("meta");
      r.name = "robots";
      document.head.appendChild(r);
      r.content = "noindex, nofollow";
    } else {
      robots.content = "noindex, nofollow";
    }
  } else if (robots) {
    robots.remove();
  }
}

function NotFound() {
  return (
    <section
      style={{
        width: "100%",
        minHeight: "100vh",
        padding: "140px 80px 100px",
        background: "#07111F",
        color: "white",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
      }}
    >
      <h1 style={{ fontSize: "56px", margin: "0 0 16px", letterSpacing: "-1px", color: "white" }}>Page not found</h1>
      <p style={{ color: "#CBD5E1", fontSize: "18px", maxWidth: "560px", margin: "0 0 32px" }}>
        The page you're looking for isn't available. Check the URL or return to the homepage.
      </p>
      <a href="/" style={{ ...primaryButton, textDecoration: "none", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
        Return to homepage
      </a>
    </section>
  );
}

function AboutPage() {
  return (
    <section
      style={{
        width: "100%",
        minHeight: "100vh",
        padding: "140px 80px 100px",
        background: "#07111F",
        color: "white",
        boxSizing: "border-box",
      }}
    >
      <div style={{ maxWidth: "900px", margin: "0 auto" }}>
        <p style={{ color: "#60A5FA", textTransform: "uppercase", letterSpacing: "1.4px", fontWeight: 700, marginBottom: "18px" }}>About</p>
        <h1 style={{ fontSize: "56px", lineHeight: "1.1", letterSpacing: "-2px", margin: "0 0 24px", maxWidth: "700px" }}>About ImpactQi</h1>
        <p style={{ color: "#CBD5E1", fontSize: "18px", lineHeight: "1.8", maxWidth: "700px", margin: "0 0 32px" }}>
          ImpactQi helps organisations unlock intelligent automation, evidence-based research, documentary storytelling, and workforce capability building through strategic digital transformation.
        </p>
        <p style={{ color: "#CBD5E1", fontSize: "18px", lineHeight: "1.8", maxWidth: "700px", margin: 0 }}>
          We work with public health, education and community partners to design AI and automation solutions, deliver research and evaluation, produce campaign films, and build workforce capability. Each project is grounded in clarity, credibility and audience connection.
        </p>
        <div style={{ marginTop: "48px", display: "flex", gap: "16px", flexWrap: "wrap" }}>
          <a href="/services" style={{ ...primaryButton, textDecoration: "none", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>Explore services →</a>
          <a href="/" style={{ ...secondaryButton, textDecoration: "none", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>Back to homepage</a>
        </div>
      </div>
    </section>
  );
}

export default function App() {
  const [activePage, setActivePage] = useState(() => pageFromPathname(window.location.pathname) || "home");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isMobile = useIsMobile();
  const mobileMenuRef = useRef(null);

  const lastFocusedRef = useRef(null);

  const navigateTo = (page, to) => {
    if (to !== window.location.pathname) window.history.pushState({}, "", to);
    setActivePage(page);
  };

  useEffect(() => {
    setPageMeta(activePage);
  }, [activePage]);

  useEffect(() => {
    const onPop = () => {
      const next = pageFromPathname(window.location.pathname);
      if (next !== null) setActivePage(next);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (["quote-request", "book-consultation", "admin-quotes"].includes(activePage)) return;
  }, [activePage]);

  useEffect(() => {
    const pathname = window.location.pathname;
    const filmMatch = pathname.match(/^\/film\/([^/]+)/);
    const researchMatch = pathname.match(/^\/research\/([^/]+)/);
    if (!filmMatch && !researchMatch) return;

    let cancelled = false;
    const kind = filmMatch ? "film" : "research";
    const slug = (filmMatch || researchMatch)[1];
    if (isFreeContent(kind, slug)) return;

    const protectDirectLink = async () => {
      let subscriptionStatus = null;
      if (supabase) {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData.session?.user) {
          const { data: profile } = await supabase
            .from("member_profiles")
            .select("subscription_status")
            .eq("id", sessionData.session.user.id)
            .maybeSingle();
          subscriptionStatus = profile?.subscription_status;
        }
      }
      if (!cancelled && subscriptionStatus !== "active") {
        window.location.replace(memberSignUpUrl(pathname));
      }
    };
    protectDirectLink();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    if (mobileMenuOpen) {
      lastFocusedRef.current = document.activeElement;
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", onKey);
      // focus first focusable element in menu after open
      setTimeout(() => {
        const el = mobileMenuRef.current?.querySelector('button, a, [tabindex]:not([tabindex="-1"])');
        el?.focus();
      }, 80);
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      if (lastFocusedRef.current?.isConnected) lastFocusedRef.current.focus();
    };
  }, [mobileMenuOpen]);

  // focus trap inside mobile menu
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const el = mobileMenuRef.current;
    if (!el) return;
    const focusable = el.querySelectorAll('button, a, [tabindex]:not([tabindex="-1"])');
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const onKey = (e) => {
      if (e.key === 'Tab') {
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault(); last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault(); first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);
  const navItemStyle = (page) => ({
    color: activePage === page ? "#93C5FD" : "#CBD5E1",
    textDecoration: "none",
    fontWeight: "600",
    fontSize: "16px",
  });

  const navButtonReset = {
    background: "transparent",
    border: "none",
    padding: 0,
    cursor: "pointer",
  };

  return (
    <div
      style={{
        fontFamily: "'Inter', sans-serif",
        background: "#07111F",
        color: "white",
        width: "100%",
        minHeight: "100vh",
        paddingTop: isMobile ? "96px" : undefined,
        overflowX: "hidden",
      }}
    >
      <style>
        {`
          @keyframes glow {
            0%, 100% { transform: scale(1); opacity: 1; }
            50% { transform: scale(1.08); opacity: 0.82; }
          }

          @keyframes float {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-14px); }
          }

          @keyframes fadeCard {
            from {
              opacity: 0;
              transform: translateY(12px);
            }
            to {
              opacity: 1;
              transform: translateY(0);
            }
          }

          @keyframes panelBorderFlow {
            0% { background-position: 0% 50%; }
            50% { background-position: 100% 50%; }
            100% { background-position: 0% 50%; }
          }

          @keyframes statPulse {
            0% {
              transform: scale(1);
              box-shadow: 0 0 0 1px rgba(96,165,250,0.12), 0 0 0 rgba(96,165,250,0);
            }
            50% {
              transform: scale(1.015);
              box-shadow: 0 0 0 1px rgba(96,165,250,0.18), 0 0 28px rgba(96,165,250,0.14);
            }
            100% {
              transform: scale(1);
              box-shadow: 0 0 0 1px rgba(96,165,250,0.12), 0 0 0 rgba(96,165,250,0);
            }
          }

          input::placeholder {
            color: #94A3B8;
          }

          @media (max-width: 1200px) {
            .hero-grid,
            .research-feature-grid,
            .featured-publication-inner,
            .film-project-overview,
            .film-collage-grid,
            .film-process-grid,
            .automation-before-after-grid,
            .automation-feature-grid,
            .automation-capability-grid,
            .automation-gallery-grid,
            .workflow-carousel-grid,
            .contact-grid {
              grid-template-columns: 1fr !important;
              gap: 32px !important;
            }

            .publication-grid {
              grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            }
          }

          @media (max-width: 1100px) {
            .stats-grid {
              grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            }

            .testimonial-grid {
              grid-template-columns: 1fr !important;
            }
          }

          @media (max-width: 900px) {
            .film-works-grid {
              grid-template-columns: 1fr !important;
            }
          }

          @media (max-width: 768px) {
            .main-nav {
              display: none !important;
            }

            .publication-grid {
              grid-template-columns: 1fr !important;
            }

            .testimonial-slider-wrap {
              padding: 0 14px !important;
            }
            /* Mobile heading adjustments to avoid clipping and reduce size */
            h1 {
              font-size: 36px !important;
              line-height: 1.06 !important;
            }
            h2 {
              font-size: 22px !important;
            }
            h1, h2 {
              scroll-margin-top: 110px;
            }
            @keyframes slideInPanel {
              from { transform: translateX(24px); opacity: 0; }
              to { transform: translateX(0); opacity: 1; }
            }
          }

          @media (max-width: 680px) {
            .stats-grid {
              grid-template-columns: 1fr !important;
            }
          }
        `}
      </style>

      <nav
        style={{
          position: "fixed",
          top: 0,
          width: "100%",
          zIndex: 100,
          padding: isMobile ? "16px 18px" : "18px 32px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          background: "rgba(7,17,31,0.7)",
          backdropFilter: "blur(20px)",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
          boxSizing: "border-box",
        }}
      >
        <button
          type="button"
          className={isMobile ? "mobile-brand-menu-toggle" : undefined}
          aria-label={isMobile ? (mobileMenuOpen ? "Close navigation menu" : "Open navigation menu") : "Go to Home"}
          aria-expanded={isMobile ? mobileMenuOpen : undefined}
          aria-controls={isMobile ? "mobile-site-navigation" : undefined}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "18px",
            padding: 0,
            border: "none",
            background: "transparent",
            color: "inherit",
            cursor: "pointer",
            transform: "none",
          }}
          onClick={() => {
            if (isMobile) {
              setMobileMenuOpen((open) => !open);
            } else {
              navigateTo("home", "/");
            }
          }}
        >
          <img
            src="/logo.png"
            alt="ImpactQi logo"
            style={{
              width: "62px",
              height: "62px",
              objectFit: "contain",
            }}
          />
          <span
            style={{
              fontSize: "30px",
              fontWeight: "800",
              letterSpacing: "-1px",
              whiteSpace: "nowrap",
            }}
          >
            ImpactQi
          </span>
          {isMobile && (
            <span
              aria-hidden="true"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 3,
                width: 15,
                marginLeft: 2,
                opacity: 0.8,
              }}
            >
              <span style={{ height: 2, borderRadius: 2, background: "#93C5FD" }} />
              <span style={{ height: 2, borderRadius: 2, background: "#93C5FD" }} />
              <span style={{ height: 2, borderRadius: 2, background: "#93C5FD" }} />
            </span>
          )}
        </button>
        {isMobile && (
          <button
            type="button"
            className="mobile-menu-toggle"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-site-navigation"
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            <span />
            <span />
            <span />
          </button>
        )}
        
{!isMobile && (
  <div
    className="main-nav"
    style={{
      display: "flex",
      gap: "12px",
    }}
  >
          <button onClick={() => navigateTo("home", "/")} style={navButtonReset}>
            <span style={navItemStyle("home")}>Home</span>
          </button>
          <button onClick={() => navigateTo("about", "/about")} style={navButtonReset}>
            <span style={navItemStyle("about")}>About</span>
          </button>
          <button onClick={() => navigateTo("services", "/services")} style={navButtonReset}>
            <span style={navItemStyle("services")}>Services</span>
          </button>
          <button onClick={() => navigateTo("contact", "/contact")} style={navButtonReset}>
            <span style={navItemStyle("contact")}>Contact</span>
          </button>
          <button onClick={() => navigateTo("automation", "/automation")} style={navButtonReset}>
            <span style={navItemStyle("automation")}>Automation & AI</span>
          </button>
          <button onClick={() => navigateTo("training", "/training")} style={navButtonReset}>
            <span style={navItemStyle("training")}>AI Training</span>
          </button>
          <button onClick={() => navigateTo("governance", "/governance")} style={navButtonReset}>
            <span style={navItemStyle("governance")}>Governance & Quality</span>
          </button>
          <button onClick={() => navigateTo("film", "/film")} style={navButtonReset}>
            <span style={navItemStyle("film")}>Film Project</span>
          </button>
          <button onClick={() => navigateTo("research", "/research")} style={navButtonReset}>
            <span style={navItemStyle("research")}>Research</span>
          </button>
          <button onClick={() => navigateTo("health-intelligence", "/health-intelligence")} style={navButtonReset}>
            <span style={navItemStyle("health-intelligence")}>Health Intelligence</span>
          </button>
          <button onClick={() => navigateTo("intelligence", "/intelligence")} style={navButtonReset}>
            <span style={navItemStyle("intelligence")}>Intelligence</span>
          </button>
          <button onClick={() => navigateTo("terms", "/terms")} style={navButtonReset}>
            <span style={navItemStyle("terms")}>Terms</span>
          </button>
          <button onClick={() => navigateTo("members", "/members")} style={navButtonReset}>
            <span style={navItemStyle("members")}>Member Access</span>
          </button>
  </div>
)}
      </nav>

      {isMobile && mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          ref={mobileMenuRef}
          style={{
            position: "fixed",
            top: "96px",
            right: 0,
            bottom: 0,
            left: 0,
            zIndex: 9999,
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "center",
            background: "rgba(2,6,23,0.12)",
            backdropFilter: "blur(4px)",
            animation: "fadeIn 220ms ease",
            paddingTop: "8px",
          }}
          onClick={(e) => {
            if (e.target === mobileMenuRef.current) setMobileMenuOpen(false);
          }}
        >
          <div
                id="mobile-site-navigation"
                aria-label="Mobile navigation"
                style={{
                  width: "min(440px, calc(100% - 24px))",
                  marginTop: 0,
              background: "linear-gradient(180deg, rgba(12,18,28,0.98), rgba(8,14,22,0.99))",
                  boxShadow: "0 24px 60px rgba(2,6,23,0.5)",
                  border: "1px solid rgba(147,197,253,0.16)",
                  padding: "16px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  borderRadius: 18,
                  maxHeight: "calc(100vh - 100px)",
                  overflow: "auto",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "2px 4px 8px" }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 18 }}>Explore ImpactQi</div>
                    <div style={{ fontSize: 12, color: "#94A3B8", marginTop: 3 }}>Choose a page to visit</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Close navigation menu"
                    style={{ width: 40, height: 40, borderRadius: 12, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.05)", color: "#E2E8F0", fontSize: 20, cursor: "pointer" }}
                  >
                    ×
                  </button>
                </div>

                <nav aria-label="Main" style={{ display: "grid", gap: 7, marginTop: 4 }}>
                  {mobileNavigationItems.map(({ page, label }) => (
                    <button
                      key={page}
                      type="button"
                      aria-current={activePage === page ? "page" : undefined}
                      onClick={() => { navigateTo(page, pathFromPage(page)); setMobileMenuOpen(false); }}
                      style={{
                        ...mobileMenuItem,
                        ...(activePage === page ? {
                          background: "rgba(96,165,250,0.12)",
                          borderColor: "rgba(96,165,250,0.35)",
                          color: "#BFDBFE",
                        } : {}),
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </nav>

                <div style={{ marginTop: 6, display: "grid", gap: 9 }}>
                  <a href="/request-quote" style={{ ...primaryButton, textDecoration: "none", display: "inline-flex", justifyContent: "center", padding: "13px 18px" }}>Start a conversation</a>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      window.dispatchEvent(new Event("impactqi:open-chat"));
                    }}
                    style={{ ...secondaryButton, display: "inline-flex", justifyContent: "center", padding: "13px 18px" }}
                  >
                    Help & Support
                  </button>
                </div>
              </div>
          </div>
              )}

      {activePage === "not-found" ? (
        <NotFound />
      ) : activePage === "quote-request" ? (
        <QuoteRequestPage />
      ) : activePage === "book-consultation" ? (
        <BookConsultationPage />
      ) : activePage === "admin-quotes" ? (
        <AdminQuotesPage />
      ) : activePage === "about" ? (
        <AboutPage />
      ) : activePage === "research" ? (
        <ResearchPage />
      ) : activePage === "health-intelligence" ? (
        <HealthIntelligencePage />
      ) : activePage === "intelligence" ? (
        <UnifiedIntelligenceDashboard />
      ) : activePage === "film" ? (
        <FilmProjectsPage />
      ) : activePage === "automation" ? (
        <AutomationAIPage />
      ) : activePage === "training" ? (
        <TrainingPage />
      ) : activePage === "governance" ? (
        <GovernancePage />
      ) : activePage === "services" ? (
        <ServicesPage />
      ) : activePage === "members" ? (
        <MembersPage onNavigate={navigateTo} />
      ) : activePage === "terms" ? (
        <TermsPage />
      ) : activePage === "contact" ? (
        <ContactPage />
      ) : (
        <HomePage onNavigate={navigateTo} />
      )}

      <SiteFooter />
      <ChatWidget />
    </div>
  );
}
