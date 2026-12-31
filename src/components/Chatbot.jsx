import { useEffect, useRef, useState } from "react";

const quickPrompts = [
  "What AI support do you offer?",
  "What training could help my team?",
  "How can you help with research?",
  "What do I get with membership?",
];

const contactEmail = "info@impactqi.online";

function createWelcomeMessage(text = "Hello, I’m the ImpactQi assistant. I can help you explore AI and automation, training, research and evaluation, film and storytelling, and membership. Ask a quick question or tell me what you are hoping to achieve. If you would prefer to speak with someone, I can help with that too.") {
  return { role: "bot", text, timestamp: Date.now() };
}

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState(() => [createWelcomeMessage()]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const requestIdRef = useRef(0);
  const requestControllerRef = useRef(null);

  useEffect(() => {
    try {
      window.localStorage.removeItem("impactqi-chat");
    } catch (error) {
      console.warn("Could not remove older saved chatbot history from this browser:", error);
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    if (isOpen) {
      const timeoutId = window.setTimeout(() => inputRef.current?.focus(), 180);
      return () => window.clearTimeout(timeoutId);
    }
  }, [isOpen]);

  useEffect(() => {
    const openChat = () => setIsOpen(true);
    window.addEventListener("impactqi:open-chat", openChat);
    return () => window.removeEventListener("impactqi:open-chat", openChat);
  }, []);

  const closeChat = () => {
    requestIdRef.current += 1;
    requestControllerRef.current?.abort();
    requestControllerRef.current = null;
    setMessages([createWelcomeMessage()]);
    setInput("");
    setLoading(false);
    setIsOpen(false);
  };

  const sendMessage = async (overrideText) => {
    const currentText = (overrideText ?? input).trim();
    if (!currentText || loading) return;

    setMessages((prev) => [
      ...prev,
      { role: "user", text: currentText, timestamp: Date.now() },
    ]);
    setInput("");
    setLoading(true);
    const history = messages
      .filter((message) => message.role === "user" || message.role === "bot")
      .slice(-8)
      .map((message) => ({
        role: message.role === "bot" ? "assistant" : "user",
        content: message.text,
      }));
    const requestId = ++requestIdRef.current;
    const controller = new AbortController();
    requestControllerRef.current = controller;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: currentText, history }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const message = typeof data.error === "string" && data.error.trim()
          ? data.error
          : "I’m sorry, I could not reply just now. Please try again, or email the ImpactQi team and someone will be happy to help.";
        const error = new Error(message);
        error.userFacing = true;
        throw error;
      }

      const data = await res.json();
      if (requestId !== requestIdRef.current) return;
      setMessages((prev) => [
        ...prev,
        {
          role: "bot",
          text: data.reply || "I’m here to help. Ask a question about our work, or tell me what you would like to explore.",
          escalate: Boolean(data.escalate),
          timestamp: Date.now(),
        },
      ]);
    } catch (error) {
      if (error.name === "AbortError" || requestId !== requestIdRef.current) return;
      setMessages((prev) => [
        ...prev,
        {
          role: "bot",
          text: error.userFacing
            ? error.message
            : "I’m sorry, I could not reply just now. Please try again, or email the ImpactQi team and someone will be happy to help.",
          escalate: true,
          timestamp: Date.now(),
        },
      ]);
    } finally {
      if (requestId === requestIdRef.current) {
        requestControllerRef.current = null;
        setLoading(false);
      }
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      sendMessage();
    }
    if (event.key === "Escape") {
      closeChat();
    }
  };

  const clearChat = () => {
    setMessages([
      {
        role: "bot",
        text: "Chat cleared. What would you like to explore? I can help with AI and automation, training, research, film, membership, or contacting the team.",
        timestamp: Date.now(),
      },
    ]);
  };

  const formatTime = (timestamp) =>
    new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  function linkify(text) {
    if (!text) return null;
    const parts = text.split(/(https?:\/\/[^\s]+|mailto:[^\s]+|\/(?:request-quote|members)(?:\?[^\s]*)?)/gi);
    return parts.map((part, i) => {
      if (!part) return null;
      if (part.match(/^(https?:\/\/|mailto:)/i) || part.startsWith("/request-quote")) {
        try {
          const urlObj = part.startsWith("/") ? null : new URL(part);
          const label = part.toLowerCase().startsWith("mailto:")
            ? "Email the ImpactQi team"
            : part.startsWith("/request-quote") ? "Start a conversation"
              : part.startsWith("/members") ? "Open Member Access"
                : null;
          return (
            <a key={i} href={part} target={urlObj && !label ? "_blank" : undefined} rel={urlObj && !label ? "noopener noreferrer" : undefined} aria-label={label || part} style={{ color: "#93C5FD", textDecoration: "underline" }}>
              {label || part}
            </a>
          );
        } catch {
          return (
            <a key={i} href={part} target="_blank" rel="noopener noreferrer" style={{ color: "#93C5FD", textDecoration: "underline" }}>
              {part}
            </a>
          );
        }
      }
      return <span key={i}>{part}</span>;
    });
  }

  const buildEscalationHref = (context = []) => {
    const subject = "ImpactQi chatbot enquiry";
    const conversation = context
      .filter((message) => message.role === "user" || message.role === "bot")
      .slice(-6)
      .map((message) => {
        const label = message.role === "user" ? "Visitor" : "ImpactQi assistant";
        const excerpt = message.text.replace(/\s+/g, " ").slice(0, 400);
        return `${label}: ${excerpt}`;
      })
      .join("\n");
    const body = conversation
      ? `Hello ImpactQi team,\n\nI would like some help following this conversation:\n\n${conversation}\n\nThank you.`
      : "Hello ImpactQi team,\n\nI would like to speak with someone about your services.\n\nThank you.";
    return `mailto:${contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <div className="chatbot-widget" style={{ position: "fixed", bottom: 20, right: 20, zIndex: 1100 }}>
      <button
        type="button"
        className="chatbot-toggle"
        onClick={() => isOpen ? closeChat() : setIsOpen(true)}
        aria-label={isOpen ? "Close ImpactQi assistant chat" : "Open ImpactQi assistant chat"}
        aria-expanded={isOpen}
        aria-controls="impactqi-chat-panel"
        style={{
          border: "1px solid rgba(147,197,253,0.24)",
          background: "linear-gradient(135deg, rgba(15,23,42,0.98), rgba(30,41,59,0.98))",
          boxShadow: "0 10px 28px rgba(2,6,23,0.46), 0 0 18px rgba(96,165,250,0.12)",
          display: "flex",
          alignItems: "center",
          gap: 12,
          padding: "10px 14px 10px 10px",
          borderRadius: "999px",
          cursor: "pointer",
          color: "white",
          transition: "box-shadow 180ms ease, border-color 180ms ease, transform 180ms ease",
        }}
      >
        <img
          src="/impactqi-assistant.png"
          alt=""
          width="58"
          height="58"
          style={{ width: 58, height: 58, objectFit: "contain", filter: "drop-shadow(0 3px 8px rgba(96,165,250,0.14))" }}
        />
        <div className="chatbot-toggle-label" style={{ textAlign: "left", lineHeight: 1.2 }}>
          <div style={{ fontWeight: 800, fontSize: 14 }}>ImpactQi</div>
          <div style={{ fontSize: 11, opacity: 0.9 }}>Ask me anything</div>
        </div>
      </button>

      {isOpen && (
        <div
          id="impactqi-chat-panel"
          role="dialog"
          aria-label="ImpactQi assistant"
          style={{
            position: "absolute",
            right: 0,
            bottom: 74,
            width: "min(420px, calc(100vw - 24px))",
            maxHeight: "min(640px, calc(100vh - 24px))",
            background: "rgba(7, 17, 31, 0.97)",
            border: "1px solid rgba(96, 165, 250, 0.3)",
            borderRadius: 24,
            overflow: "hidden",
            boxShadow: "0 24px 60px rgba(0, 0, 0, 0.45)",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div style={{ padding: "14px 16px", background: "rgba(37, 99, 235, 0.16)", borderBottom: "1px solid rgba(255,255,255,0.1)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div style={{ fontWeight: 700, color: "#E0F2FE" }}>ImpactQi assistant</div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" onClick={clearChat} style={{ background: "transparent", border: "none", color: "#CBD5E1", cursor: "pointer", fontSize: 15 }} aria-label="Clear chat">🗑️</button>
              <button type="button" onClick={closeChat} style={{ background: "transparent", border: "none", color: "#CBD5E1", cursor: "pointer", fontSize: 18 }} aria-label="Close chat">✕</button>
            </div>
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: 14, display: "flex", flexDirection: "column", gap: 10, background: "linear-gradient(180deg, rgba(10,18,34,0.95), rgba(7,17,31,1))" }}>
            {messages.map((message, index) => (
              <div key={`${message.role}-${index}`} style={{ display: "flex", justifyContent: message.role === "user" ? "flex-end" : "flex-start" }}>
                <div style={{ maxWidth: "88%" }}>
                  <div
                    style={{
                      padding: "10px 12px",
                      borderRadius: 16,
                      background: message.role === "user" ? "linear-gradient(135deg, #2563EB, #60A5FA)" : "rgba(255,255,255,0.08)",
                      color: "#F8FAFC",
                      fontSize: 14,
                      lineHeight: 1.5,
                      whiteSpace: "pre-wrap",
                    }}
                  >
                    {linkify(message.text) || message.text}
                  </div>
                  {message.role === "bot" && message.escalate && (
                    <a
                      href={buildEscalationHref(messages.slice(0, index + 1))}
                      style={{
                        display: "inline-block",
                        margin: "8px 4px 0",
                        padding: "7px 10px",
                        border: "1px solid rgba(147,197,253,0.35)",
                        borderRadius: 999,
                        color: "#BFDBFE",
                        fontSize: 12,
                        textDecoration: "none",
                      }}
                    >
                      Email the team with this conversation
                    </a>
                  )}
                  <div style={{ fontSize: 11, color: "#64748B", marginTop: 4, textAlign: message.role === "user" ? "right" : "left" }}>{message.timestamp ? formatTime(message.timestamp) : ""}</div>
                </div>
              </div>
            ))}

            {!loading && messages.length <= 1 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    style={{ padding: "8px 10px", borderRadius: 999, border: "1px solid rgba(96,165,250,0.25)", background: "rgba(255,255,255,0.05)", color: "#E2E8F0", cursor: "pointer", fontSize: 12 }}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {loading && (
              <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#93C5FD", fontSize: 13 }}>
                <span style={{ width: 8, height: 8, borderRadius: 999, background: "#93C5FD", display: "inline-block", animation: "pulse 1s ease-in-out infinite" }} />
                Thinking...
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div style={{ padding: 12, borderTop: "1px solid rgba(255,255,255,0.1)", background: "rgba(0,0,0,0.2)" }}>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                ref={inputRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about our work, services, or projects..."
                aria-label="Message the ImpactQi assistant"
                style={{ flex: 1, borderRadius: 999, border: "1px solid rgba(255,255,255,0.16)", background: "rgba(255,255,255,0.05)", color: "#F8FAFC", padding: "10px 12px", outline: "none", fontSize: 14 }}
              />
              <button
                type="button"
                onClick={() => sendMessage()}
                disabled={loading}
                aria-label="Send message"
                style={{ border: "none", borderRadius: 999, padding: "10px 14px", background: "linear-gradient(135deg, #2563EB, #60A5FA)", color: "white", cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1 }}
              >
                Send
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 0.4; transform: scale(0.9); }
          50% { opacity: 1; transform: scale(1.1); }
        }
        @media (max-width: 480px) {
          .chatbot-widget { bottom: 12px !important; right: 12px !important; }
          .chatbot-toggle { padding: 5px !important; }
          .chatbot-toggle-label { display: none; }
          #impactqi-chat-panel { width: min(420px, calc(100vw - 48px)) !important; }
        }
      `}</style>
    </div>
  );
}
