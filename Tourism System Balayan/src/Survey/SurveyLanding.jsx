import { useEffect, useState } from "react";
import { resolveSurveyLink } from "./api.js";
import SurveyForm from "./SurveyForm.jsx";

// 2.1.2 Implement survey access through QR scan (Frontend)
const MESSAGES = {
  invalid: { icon: "!", tone: "is-error", title: "Invalid survey link",
    text: "This survey link is not valid. Please scan the QR code again, or ask the office for a new one." },
  expired: { icon: "!", tone: "is-warn", title: "This link has expired",
    text: "The survey link you scanned is no longer active. Please ask the office for a new QR code." },
  used: { icon: "✓", tone: "is-ok", title: "Survey already submitted",
    text: "This survey link has already been used. Thank you for your feedback!" },
  network: { icon: "!", tone: "is-warn", title: "Can't connect",
    text: "We couldn't reach the server. Please check your connection and try again." },
};

const fmtDate = (d) => {
  if (!d) return "";
  const dt = new Date(`${String(d).slice(0, 10)}T00:00:00`);
  return Number.isNaN(dt.getTime())
    ? d
    : dt.toLocaleDateString("en-PH", { year: "numeric", month: "long", day: "numeric" });
};

// Ang header (logo at menu) ay galing sa App (HomeNav), kaya nilalaman na lang ang nandito.
export function Shell({ children, wide = false }) {
  return (
    <div className={`landing${wide ? " landing-form" : ""}`}>
      <div className="landing-wrap">{children}</div>
    </div>
  );
}

export default function SurveyLanding({ token, onDone }) {
  const [state, setState] = useState({ status: "loading" }); // loading | ready | blocked
  const [started, setStarted] = useState(false);
  const [done, setDone] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    resolveSurveyLink(token)
      .then((info) => !cancelled && setState({ status: "ready", info }))
      .catch((err) => !cancelled && setState({ status: "blocked", reason: err.reason || "invalid" }));
    return () => { cancelled = true; };
  }, [token, attempt]);

  if (state.status === "loading") {
    return (
      <Shell>
        <div className="landing-card landing-status" role="status" aria-live="polite">
          <div className="landing-spinner" />
          <p>Checking your survey link…</p>
        </div>
      </Shell>
    );
  }

  if (state.status === "blocked") {
    const m = MESSAGES[state.reason] || MESSAGES.invalid;
    return (
      <Shell>
        <div className="landing-card landing-status" role="alert">
          <div className={`landing-icon ${m.tone}`} aria-hidden="true">{m.icon}</div>
          <h2>{m.title}</h2>
          <p>{m.text}</p>
          {state.reason === "network" && (
            <button type="button" className="btn btn-primary"
              onClick={() => { setState({ status: "loading" }); setAttempt((n) => n + 1); }}>
              Try again
            </button>
          )}
        </div>
      </Shell>
    );
  }

  if (done) {
    return (
      <Shell wide>
        <div className="landing-card landing-status" role="status">
          <div className="landing-icon is-ok" aria-hidden="true">✓</div>
          <h2>Thank you!</h2>
          <p>Your feedback has been submitted. It helps us serve you better.</p>
        </div>
      </Shell>
    );
  }

  const { info } = state;

  if (started) {
    return (
      <Shell wide>
        <SurveyForm
          token={token}
          hideHero
          initial={{ service: info.service || "", date: info.date ? String(info.date).slice(0, 10) : "" }}
          onSubmitted={() => { setDone(true); onDone?.(); }}
        />
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="landing-card">
        <h1>Help us serve you better.</h1>
        <p>
          This Client Satisfaction Measurement (CSM) tracks the customer experience of government
          offices. Your feedback on your recently concluded transaction will help this office
          provide a better service. It only takes a few minutes.
        </p>

        {(info.service || info.date) && (
          <dl className="landing-details">
            {info.service && <div><dt>Service availed</dt><dd>{info.service}</dd></div>}
            {info.date && <div><dt>Date</dt><dd>{fmtDate(info.date)}</dd></div>}
          </dl>
        )}

        <p className="confidential">
          <strong>Confidentiality notice:</strong> Personal information shared will be kept
          confidential and you always have the option to not answer this form.
        </p>

        <button type="button" className="btn btn-primary" onClick={() => setStarted(true)}>
          Start survey
        </button>
      </div>
    </Shell>
  );
}