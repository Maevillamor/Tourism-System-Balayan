import { useState } from 'react';
import { fmtTime, shortDate } from '../utils.js';

// [Breakdown 1.1.1] Implement appointment request submission
// Frontend: confirmation screen showing the reference number (copy button) and request summary
// TODO [Breakdown 1.1.1]: the text says a confirmation will be sent by SMS/email, but no notification is implemented in the backend yet.
export default function Confirmation({ form, result, onNew, onTrack }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(result.reference); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
  };
  const Item = ({ k, v }) => <div className="item"><small>{k}</small><b>{v}</b></div>;

  return (
    <div className="card done-card">
      <div className="done-top">
        <div className="check">✓</div>
        <h1>Your request has been submitted</h1>
        <p className="sub">The Tourism Office will review it and update you. Save your reference number to track, reschedule or cancel.</p>
      </div>
      <div className="refbar">
        <div><small>Reference number</small><strong>{result.reference}</strong></div>
        <div className="refactions">
          <button className="btn ghost" onClick={copy}>{copied ? 'Copied' : 'Copy number'}</button>
          <span className="badge pending">● Status: Pending</span>
        </div>
      </div>
      <div className="done-body">
        <h2>Appointment summary</h2>
        <div className="three">
          <Item k="Name" v={form.fullName} />
          <Item k="Visitor type" v={form.visitorType} />
          <Item k="Service" v={form.serviceName} />
        </div>
        <Item k="Requested date & time" v={`${shortDate(form.date)} · ${fmtTime(form.time)}`} />
        <p className="notice">Please bring valid ID and supporting documents on your visit.</p>
      </div>
      <div className="actions foot">
        <button className="btn outline" onClick={onNew}>Book another appointment</button>
        <button className="btn primary" onClick={() => onTrack(result.reference)}>Track this appointment</button>
      </div>
    </div>
  );
}
