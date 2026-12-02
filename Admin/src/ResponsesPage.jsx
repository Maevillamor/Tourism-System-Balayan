import { useCallback, useEffect, useState } from "react";
import { CLIENT_TYPES, RESPONSE_TYPES, SCALE, SQD } from "./surveyData.js";
import { API_BASE } from "./config.js";
import { session } from "./api.js";
import { useAuth } from "./auth.jsx";
import "./responseModal.css";

const NO_FILTERS = { from: "", to: "", service: "", clientType: "", responseType: "" };

const CC_QUESTIONS = [
  ["CC1", "cc1", "Which of the following best describes your awareness of a CC?"],
  ["CC2", "cc2", "If aware of CC (answered 1–3 in CC1), would you say that the CC of this office was…?"],
  ["CC3", "cc3", "If aware of CC (answered codes 1–3 in CC1), how much did the CC help you in your transaction?"],
];

const formatDate = (v) => {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString("en-PH");
};

const toQuery = (filters) => {
  const q = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => v && q.set(k, v));
  const s = q.toString();
  return s ? `?${s}` : "";
};

export default function ResponsesPage() {
  const { logout } = useAuth();
  const [draft, setDraft] = useState(NO_FILTERS);
  const [applied, setApplied] = useState(NO_FILTERS);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [serviceOptions, setServiceOptions] = useState([]);

  const headers = { Authorization: `Bearer ${session.get()?.token || ""}` };

  const load = useCallback(async (filters) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/survey-responses${toQuery(filters)}`, {
        headers: { Authorization: `Bearer ${session.get()?.token || ""}` },
      });
      if (res.status === 401) return logout();
      const result = await res.json();
      if (!result.success) throw new Error(result.message);
      setRows(result.data);
    } catch (err) {
      setRows([]);
      setError(err.message || "Hindi makakonekta sa server. Siguraduhing tumatakbo ang backend.");
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => { load(applied); }, [applied, load]);

  // Listahan ng services para sa picker
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/survey-responses/services`, {
          headers: { Authorization: `Bearer ${session.get()?.token || ""}` },
        });
        const result = await res.json();
        if (active && result.success) setServiceOptions(result.data);
      } catch {
        if (active) setServiceOptions([]);
      }
    })();
    return () => { active = false; };
  }, []);

  const setField = (key, value) => setDraft((d) => ({ ...d, [key]: value }));

  const applyFilters = (e) => {
    e.preventDefault();
    setApplied(draft);
  };

  const clearFilters = () => {
    setDraft(NO_FILTERS);
    setApplied(NO_FILTERS);
  };

  const openDetail = async (id) => {
    setDetailLoading(true);
    setSelected({ id });
    try {
      const res = await fetch(`${API_BASE}/survey-responses/${id}`, { headers });
      if (res.status === 401) { setSelected(null); return logout(); }
      const result = await res.json();
      if (!result.success) throw new Error(result.message);
      setSelected(result.data);
    } catch (err) {
      setSelected(null);
      alert(err.message || "Hindi makuha ang detalye ng sagot.");
    } finally {
      setDetailLoading(false);
    }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const res = await fetch(`${API_BASE}/survey-responses/export${toQuery(applied)}`, { headers });
      if (res.status === 401) return logout();
      if (!res.ok) throw new Error("Hindi na-export ang mga sagot.");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "survey-responses.csv";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(err.message);
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") setSelected(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const hasFilters = Object.values(applied).some(Boolean);

  return (
    <>
      <section className="hero">
        <div className="container">
          <h1>Survey responses</h1>
          <p className="hero-text">
            Review the Client Satisfaction Measurement (CSM) responses submitted by clients.
          </p>
        </div>
      </section>

      <main className="container" id="responses">
        <form className="card" onSubmit={applyFilters}>
          <div className="filters">
            <div className="field">
              <label className="label" htmlFor="f-from">Date from</label>
              <input id="f-from" type="date" className="input" value={draft.from}
                onChange={(e) => setField("from", e.target.value)} />
            </div>
            <div className="field">
              <label className="label" htmlFor="f-to">Date to</label>
              <input id="f-to" type="date" className="input" value={draft.to}
                onChange={(e) => setField("to", e.target.value)} />
            </div>
            <div className="field">
              <label className="label" htmlFor="f-service">Service</label>
              <select id="f-service" className="input" value={draft.service}
                onChange={(e) => setField("service", e.target.value)}>
                <option value="">All services</option>
                {serviceOptions.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="f-client">Client type</label>
              <select id="f-client" className="input" value={draft.clientType}
                onChange={(e) => setField("clientType", e.target.value)}>
                <option value="">All</option>
                {CLIENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="f-response-type">Response type</label>
              <select id="f-response-type" className="input" value={draft.responseType}
                onChange={(e) => setField("responseType", e.target.value)}>
                <option value="">All</option>
                {RESPONSE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <div className="submit-row">
            <button type="submit" className="btn btn-primary">Apply filters</button>
            <button type="button" className="btn btn-light" onClick={clearFilters}>Clear</button>
            <button type="button" className="btn btn-light push-right" onClick={exportCsv}
              disabled={exporting || loading || rows.length === 0}>
              {exporting ? "Exporting…" : "Export CSV"}
            </button>
          </div>
        </form>
        <section className="card">
          <h2 className="section-title">
            Responses
            {!loading && !error && <span className="section-number">{rows.length} found</span>}
          </h2>

          {loading && <p className="state-box" role="status">Loading responses…</p>}
          {!loading && error && <p className="state-box state-error" role="alert">{error}</p>}
          {!loading && !error && rows.length === 0 && (
            <p className="state-box">
              {hasFilters ? "No responses match these filters." : "No survey responses yet."}
            </p>
          )}

          {!loading && !error && rows.length > 0 && (
            <div className="table-wrap">
              <table className="ratings list-table">
                <thead>
                  <tr>
                    <th>ID</th><th>Date</th><th>Response type</th><th>Client type</th><th>Service</th><th>SQD0</th><th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td>{r.id}</td>
                      <td>{formatDate(r.survey_date)}</td>
                      <td>{r.response_type || "—"}</td>
                      <td>{r.client_type || "—"}</td>
                      <td>{r.service || "—"}</td>
                      <td>{r.sqd0 === null || r.sqd0 === undefined ? "—" : SCALE[r.sqd0]?.join(" ")}</td>
                      <td>
                        <button type="button" className="btn btn-light btn-sm" onClick={() => openDetail(r.id)}>
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        {selected && (
          <div className="rv-backdrop" onClick={() => setSelected(null)}>
            <section className="rv-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
              <header className="rv-head">
                <h2>Survey response #{selected.id}</h2>
                <button type="button" className="btn btn-light btn-sm" onClick={() => setSelected(null)}>Close</button>
              </header>

              {detailLoading ? (
                <p className="state-box" role="status">Loading details…</p>
              ) : (
                <div className="rv-body">
                  <h3>Client information</h3>
                  <dl className="detail-grid">
                    <div><dt>Response type</dt><dd>{selected.response_type || "—"}</dd></div>
                    <div><dt>Client type</dt><dd>{selected.client_type || "—"}</dd></div>
                    <div><dt>Date</dt><dd>{formatDate(selected.survey_date)}</dd></div>
                    <div><dt>Sex</dt><dd>{selected.sex || "—"}</dd></div>
                    <div><dt>Age</dt><dd>{selected.age ?? "—"}</dd></div>
                    <div><dt>Region</dt><dd>{selected.region || "—"}</dd></div>
                    <div><dt>Service availed</dt><dd>{selected.service || "—"}</dd></div>
                  </dl>

                  <h3>Citizen’s Charter</h3>
                  {CC_QUESTIONS.map(([label, key, question]) => (
                    <div key={key} className="rv-qa">
                      <p><b>{label}</b> {question}</p>
                      <p className="rv-answer">{selected[key] || "—"}</p>
                    </div>
                  ))}

                  <h3>Service Quality Dimensions</h3>
                  <div className="table-wrap">
                    <table className="ratings list-table">
                      <thead><tr><th>Item</th><th>Statement</th><th>Answer</th></tr></thead>
                      <tbody>
                        {SQD.map((text, i) => {
                          const v = selected[`sqd${i}`];
                          return (
                            <tr key={i}>
                              <td className="sqd-id">SQD{i}</td>
                              <td>{text}</td>
                              <td>{v === null || v === undefined ? "—" : SCALE[v]?.join(" ")}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <h3>Suggestions</h3>
                  <p className="rv-suggestion">{selected.suggestions || "No suggestion given."}</p>
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </>
  );
}
