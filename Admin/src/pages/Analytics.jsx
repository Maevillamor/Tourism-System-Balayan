import { useCallback, useEffect, useRef, useState } from 'react';
import { getAppointmentSummary } from '../api.js';
import AppointmentSummary from '../components/AppointmentSummary.jsx';
import TrendsSection from '../components/TrendsSection.jsx';
import SurveySummary from '../components/SurveySummary.jsx';
import SurveyCharts from '../components/SurveyCharts.jsx';
import SurveySuggestions from '../components/SurveySuggestions.jsx';
import '../analytics.css';

const PERIODS = [
  { key: 'daily', label: 'Daily' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
];

const pad = (n) => String(n).padStart(2, '0');

const toKey = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const fromKey = (key) => new Date(`${key}T00:00:00`);

const shiftDate = (key, period, direction) => {
  const date = fromKey(key);
  if (period === 'daily') date.setDate(date.getDate() + direction);
  else if (period === 'weekly') date.setDate(date.getDate() + direction * 7);
  else date.setMonth(date.getMonth() + direction, 1);
  return toKey(date);
};

export default function Analytics() {
  const [date, setDate] = useState(() => toKey(new Date()));
  const [period, setPeriod] = useState('daily');
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const latestRequest = useRef(0); 
  const loadSummary = useCallback(async () => {
    if (!date) {
      setSummary(null);
      setError('Please choose a date.');
      setLoading(false);
      return;
    }

    const requestId = ++latestRequest.current;
    setLoading(true);
    setError('');

    try {
      const data = await getAppointmentSummary(date);
      if (requestId !== latestRequest.current) return;
      setSummary(data);
    } catch (e) {
      if (requestId !== latestRequest.current) return;
      setSummary(null);
      setError(e.message || 'Unable to load the appointment summary.');
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  return (
    <div className="analytics-page">
      <div className="analytics-page-title">
        <h1>Analytics</h1>
        <p className="sub">Appointment statistics and client satisfaction results.</p>
      </div>

      <div className="analytics-heading analytics-appointments-heading">
        <div>
          <span className="analytics-eyebrow">Appointments</span>
          <h2>Appointment summary</h2>
          <p className="sub">Appointment totals per status, by day, week or month.</p>
        </div>

        <div className="analytics-period-switch" role="tablist" aria-label="Summary period">
          {PERIODS.map((item) => (
            <button
              type="button"
              role="tab"
              aria-selected={period === item.key}
              key={item.key}
              className={period === item.key ? 'active' : ''}
              onClick={() => setPeriod(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="analytics-controls">
        <div className="analytics-date-nav">
          <button
            type="button"
            aria-label="Previous"
            onClick={() => date && setDate(shiftDate(date, period, -1))}
          >
            ‹
          </button>

          <input
            type="date"
            aria-label="Select date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />

          <button
            type="button"
            aria-label="Next"
            onClick={() => date && setDate(shiftDate(date, period, 1))}
          >
            ›
          </button>

          <button
            type="button"
            className="analytics-today"
            onClick={() => setDate(toKey(new Date()))}
          >
            Today
          </button>
        </div>

        <button
          type="button"
          className="btn btn-light btn-sm"
          onClick={loadSummary}
          disabled={loading}
        >
          {loading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div className="alert" role="alert">
          {error}
          {date && (
            <button type="button" className="analytics-retry" onClick={loadSummary}>
              Try again
            </button>
          )}
        </div>
      )}

      {loading && !summary && (
        <div className="card analytics-state">Loading appointment summary...</div>
      )}

      {summary && (
        <div className={loading ? 'analytics-refreshing' : undefined}>
          <AppointmentSummary summary={summary} period={period} />
        </div>
      )}
      
      <TrendsSection />
      <SurveySummary />
      <SurveyCharts />
      <SurveySuggestions />
    </div>
  );
}
