import { useEffect, useMemo, useRef, useState } from "react";

const roiStyles = `
  @keyframes rotateGradient {
    0% { --angle: 0deg; }
    100% { --angle: 360deg; }
  }
  @property --angle {
    syntax: '<angle>';
    initial-value: 0deg;
    inherits: false;
  }
  .premium-border-card.roi-calculator {
    position: relative;
    border-radius: 40px;
    padding: 50px;
    overflow: hidden;
    backdropFilter: blur(18px);
    width: 100%;
    box-sizing: border-box;
    background: linear-gradient(135deg, rgba(37,99,235,0.25), rgba(15,23,42,0.95));
  }
  .premium-border-card.roi-calculator::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    border-radius: 40px;
    padding: 2px;
    background: conic-gradient(from var(--angle), #60A5FA, #2563EB, #07111F, #60A5FA);
    animation: rotateGradient 4s linear infinite;
    z-index: -1;
    -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
    -webkit-mask-composite: destination-out;
    mask-composite: exclude;
  }
  .premium-border-card.roi-calculator::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 40px;
    background: linear-gradient(135deg, rgba(37,99,235,0.25), rgba(15,23,42,0.95));
    z-index: -2;
  }
  .roi-slider-group { margin-bottom: 28px; }
  .roi-slider-label { color: #F8FAFC; font-weight: 700; font-size: 14px; margin-bottom: 10px; display: flex; justify-content: space-between; }
  .roi-slider-value { color: #60A5FA; font-weight: 800; }
  .roi-slider { width: 100%; height: 8px; border-radius: 5px; background: rgba(96,165,250,0.1); outline: none; -webkit-appearance: none; appearance: none; cursor: pointer; }
  .roi-slider::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 20px; height: 20px; border-radius: 50%; background: linear-gradient(135deg, #60A5FA, #2563EB); cursor: pointer; box-shadow: 0 4px 12px rgba(96,165,250,0.4); }
  .roi-slider::-moz-range-thumb { width: 20px; height: 20px; border-radius: 50%; background: linear-gradient(135deg, #60A5FA, #2563EB); cursor: pointer; border: none; box-shadow: 0 4px 12px rgba(96,165,250,0.4); }
  .roi-kpi-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 24px; margin: 40px 0; }
  .roi-kpi-card { position: relative; background: linear-gradient(135deg, rgba(37,99,235,0.1), rgba(15,23,42,0.6)); border: 1px solid rgba(96,165,250,0.2); border-radius: 24px; padding: 28px; overflow: hidden; }
  .roi-kpi-card::before { content: ''; position: absolute; top: -50%; right: -50%; width: 200px; height: 200px; background: radial-gradient(circle, rgba(96,165,250,0.1), transparent); border-radius: 50%; }
  .roi-kpi-value { position: relative; z-index: 1; font-size: 42px; font-weight: 800; background: linear-gradient(135deg, #60A5FA, #2563EB); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; margin-bottom: 8px; }
  .roi-kpi-label { position: relative; z-index: 1; color: #CBD5E1; font-size: 13px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }
  .roi-cta-btn { padding: 14px 24px; border-radius: 40px; background: linear-gradient(135deg, #60A5FA, #2563EB); color: white; border: none; cursor: pointer; font-weight: 700; font-size: 15px; transition: all 200ms ease; width: 100%; }
  .roi-cta-btn:hover { transform: translateY(-2px); box-shadow: 0 12px 32px rgba(96,165,250,0.4); }
  .roi-cta-btn:active { transform: translateY(0); }
  @media (max-width: 768px) {
    .premium-border-card.roi-calculator { padding: 28px; }
    .roi-kpi-grid { grid-template-columns: 1fr; gap: 16px; }
    .roi-kpi-value { font-size: 28px; }
    .roi-cta-btn { padding: 12px 18px; font-size: 13px; }
  }
`;

export default function ROICalculator({ onAutomation }) {
  const [employees, setEmployees] = useState(100);
  const [adminHours, setAdminHours] = useState(8);
  const [hourlyRate, setHourlyRate] = useState(22);
  const [automationRate, setAutomationRate] = useState(10);
  const [implementationCost, setImplementationCost] = useState(15000);

  const [displayValues, setDisplayValues] = useState({
    hoursSaved: 0,
    annualValue: 0,
    roi: 0,
    paybackMonths: 0,
  });
  const displayValuesRef = useRef(displayValues);

  const calculations = useMemo(() => {
    const annualHoursSaved = Math.round(
      employees * adminHours * 52 * (automationRate / 100)
    );
    // This is the estimated value of released staff capacity, not guaranteed cash savings.
    const annualCapacityValue = Math.round(annualHoursSaved * hourlyRate);
    const roiPercentage =
      ((annualCapacityValue - implementationCost) / implementationCost) * 100;
    const paybackMonths = annualCapacityValue
      ? (implementationCost / annualCapacityValue) * 12
      : 0;

    return {
      hoursSaved: annualHoursSaved,
      annualValue: annualCapacityValue,
      roi: Number(roiPercentage.toFixed(1)),
      paybackMonths: Number(paybackMonths.toFixed(1)),
    };
  }, [employees, adminHours, hourlyRate, automationRate, implementationCost]);

  useEffect(() => {
    const animationDuration = 800;
    const steps = 30;
    const stepDuration = animationDuration / steps;

    const intervals = [];

    for (const key of Object.keys(calculations)) {
      const target = calculations[key];
      const start = displayValuesRef.current[key];
      const diff = target - start;
      const precision = key === "roi" || key === "paybackMonths" ? 1 : 0;
      const multiplier = 10 ** precision;

      for (let i = 1; i <= steps; i++) {
        intervals.push(
          setTimeout(() => {
            const nextValues = {
              ...displayValuesRef.current,
              [key]:
                Math.round((start + (diff * i) / steps) * multiplier) /
                multiplier,
            };
            displayValuesRef.current = nextValues;
            setDisplayValues(nextValues);
          }, stepDuration * i)
        );
      }
    }

    return () => intervals.forEach(clearTimeout);
  }, [calculations]);

  const formatCurrency = (value) => `£${value.toLocaleString()}`;
  return (
    <div style={{ width: "100%", display: "flex", flexDirection: "column" }}>
      <style>{roiStyles}</style>
      <div className="premium-border-card roi-calculator" style={{ width: "100%" }}>
        <div style={{ position: "relative", zIndex: 1 }}>
          <p
            style={{
              color: "#60A5FA",
              textTransform: "uppercase",
              fontWeight: 800,
              letterSpacing: "1px",
              margin: "0 0 12px 0",
            }}
          >
            Premium Tool
          </p>
          <h2
            style={{
              margin: "0 0 12px",
              fontSize: "64px",
              color: "#F8FAFC",
            }}
          >
            ROI Calculator
          </h2>
          <p
            style={{
              color: "#CBD5E1",
              margin: "0 0 32px 0",
              fontSize: "15px",
              lineHeight: "1.6",
            }}
          >
            Estimate the annual staff capacity released by automation and compare its value with a one-off implementation cost. Adjust the assumptions below to explore a scenario.
          </p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 40,
              marginBottom: 32,
            }}
          >
            <div>
              <div className="roi-slider-group">
                <div className="roi-slider-label">
                  <span>Employees Affected</span>
                  <span className="roi-slider-value">{employees}</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="500"
                  value={employees}
                  onChange={(e) => setEmployees(Number(e.target.value))}
                  className="roi-slider"
                />
              </div>

              <div className="roi-slider-group">
                <div className="roi-slider-label">
                  <span>Admin Hours per Employee / Week</span>
                  <span className="roi-slider-value">{adminHours}</span>
                </div>
                <input
                  type="range"
                  min="2"
                  max="20"
                  value={adminHours}
                  onChange={(e) => setAdminHours(Number(e.target.value))}
                  className="roi-slider"
                />
              </div>

              <div className="roi-slider-group">
                <div className="roi-slider-label">
                  <span>Hourly Employment Cost (£)</span>
                  <span className="roi-slider-value">£{hourlyRate}</span>
                </div>
                <input
                  type="range"
                  min="15"
                  max="80"
                  step="1"
                  value={hourlyRate}
                  onChange={(e) => setHourlyRate(Number(e.target.value))}
                  className="roi-slider"
                />
              </div>

              <div className="roi-slider-group">
                <div className="roi-slider-label">
                  <span>Admin Time Released by Automation</span>
                  <span className="roi-slider-value">{automationRate}%</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="80"
                  step="5"
                  value={automationRate}
                  onChange={(e) => setAutomationRate(Number(e.target.value))}
                  className="roi-slider"
                />
              </div>

              <div className="roi-slider-group">
                <div className="roi-slider-label">
                  <span>One-off Implementation Cost</span>
                  <span className="roi-slider-value">{formatCurrency(implementationCost)}</span>
                </div>
                <input
                  type="range"
                  min="5000"
                  max="100000"
                  step="5000"
                  value={implementationCost}
                  onChange={(e) => setImplementationCost(Number(e.target.value))}
                  className="roi-slider"
                />
              </div>
            </div>

            <div className="roi-kpi-grid">
              <div className="roi-kpi-card">
                <div className="roi-kpi-value">
                  {displayValues.hoursSaved.toLocaleString()}
                </div>
                <div className="roi-kpi-label">Annual Hours Saved</div>
              </div>

              <div className="roi-kpi-card">
                <div className="roi-kpi-value">
                  {formatCurrency(displayValues.annualValue)}
                </div>
                <div className="roi-kpi-label">Annual Capacity Value</div>
              </div>

              <div className="roi-kpi-card">
                <div className="roi-kpi-value">{displayValues.roi}%</div>
                <div className="roi-kpi-label">Year-one Net ROI</div>
              </div>

              <div className="roi-kpi-card">
                <div className="roi-kpi-value">{displayValues.paybackMonths} mo</div>
                <div className="roi-kpi-label">Estimated Payback</div>
              </div>
            </div>
          </div>

          <p style={{ color: "#94A3B8", fontSize: "13px", lineHeight: 1.6, margin: "0 0 24px" }}>
            Estimate only: based on 52 working weeks and assumes the selected share of admin time is released. Capacity value is not guaranteed cash savings; ROI excludes ongoing costs, taxes and other benefits.
          </p>

          <button
            className="roi-cta-btn"
            onClick={() => {
              if (onAutomation) onAutomation();
              else window.location.href = "#contact";
            }}
          >
            Discuss Your Automation Opportunity
          </button>
        </div>
      </div>
    </div>
  );
}
