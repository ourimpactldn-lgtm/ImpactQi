import { useEffect } from "react";

const CALENDLY_URL = "https://calendly.com/ourimpactldn/30min";

export default function CalendlyEmbed() {
  useEffect(() => {
    const stylesheetHref = "https://assets.calendly.com/assets/external/widget.css";
    const scriptSrc = "https://assets.calendly.com/assets/external/widget.js";
    if (!document.querySelector(`link[href="${stylesheetHref}"]`)) {
      const stylesheet = document.createElement("link");
      stylesheet.rel = "stylesheet";
      stylesheet.href = stylesheetHref;
      document.head.appendChild(stylesheet);
    }
    if (!document.querySelector(`script[src="${scriptSrc}"]`)) {
      const script = document.createElement("script");
      script.src = scriptSrc;
      script.async = true;
      document.body.appendChild(script);
    }
  }, []);

  return (
    <div
      className="calendly-inline-widget"
      data-url={CALENDLY_URL}
      style={{ minWidth: "320px", height: "760px" }}
      aria-label="Calendly discovery call booking calendar"
    />
  );
}
