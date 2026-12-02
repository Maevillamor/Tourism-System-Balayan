import { useCallback, useEffect, useState } from 'react';
import { getAppointments, recordAttendance } from '../api.js';
import '../attendanceAlerts.css';

const MAX_VISIBLE = 4;
const LOOKBACK_DAYS = 7;
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const REFRESH_MS = 30000;
const TICK_MS = 10000;

const startOf = (item) => {
  const date = String(item.date || '').slice(0, 10);
  const time = String(item.time || '').slice(0, 5);
  return new Date(`${date}T${time}:00`);
};

const timeText = (item) =>
  startOf(item).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

const dateText = (item) =>
  startOf(item).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

const CHOICES = [
  { value: 'Arrived', className: 'att-arrived' },
  { value: 'Late', className: 'att-late' },
  { value: 'No-show', className: 'att-noshow' },
];

const AttendanceAlerts = () => {
  const [appointments, setAppointments] = useState([]);
  const [now, setNow] = useState(() => new Date());
  const [busyId, setBusyId] = useState(null);
  const [errors, setErrors] = useState({});

  // Confirmed appointments lang mula sa nakaraang linggo hanggang ngayon (hindi na lahat).
  const load = useCallback(async () => {
    if (document.hidden) return; // huwag mag-poll kapag nakatago ang tab
    const today = new Date();
    const from = new Date(today);
    from.setDate(from.getDate() - LOOKBACK_DAYS);
    try {
      const data = await getAppointments({ status: 'Confirmed', from: dayKey(from), to: dayKey(today) });
      setAppointments(Array.isArray(data) ? data : []);
    } catch {
      return;
    }
  }, []);

  useEffect(() => {
    load();
    const refresh = setInterval(load, REFRESH_MS);
    const tick = setInterval(() => setNow(new Date()), TICK_MS);
    const onVisible = () => { if (!document.hidden) { setNow(new Date()); load(); } };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('appointments-changed', load);

    return () => {
      clearInterval(refresh);
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('appointments-changed', load);
    };
  }, [load]);

  const due = appointments
    .filter((item) => {
      const start = startOf(item);
      return (
        item.status === 'Confirmed' &&
        !item.attendance &&
        !Number.isNaN(start.getTime()) &&
        start <= now
      );
    })
    .sort((a, b) => startOf(a) - startOf(b));

  const visible = due.slice(0, MAX_VISIBLE);
  const hidden = due.length - visible.length;

  const choose = async (item, value) => {
    setBusyId(item.id);
    setErrors((current) => ({ ...current, [item.id]: '' }));

    try {
      await recordAttendance(item.reference, value);
      setAppointments((list) => list.filter((entry) => entry.id !== item.id));
      window.dispatchEvent(new Event('appointments-changed'));
    } catch (e) {
      setErrors((current) => ({
        ...current,
        [item.id]: e.message || 'Unable to save. Please try again.',
      }));
    } finally {
      setBusyId(null);
    }
  };

  if (due.length === 0) return null;

  return (
    <div className="attendance-stack" role="region" aria-label="Attendance check">
      {hidden > 0 && <p className="attendance-more">+{hidden} more waiting for an answer</p>}

      {visible.map((item) => (
        <article key={item.id} className="attendance-card" role="alert">
          <div className="attendance-head">
            <strong>Did the visitor arrive?</strong>
            <span>{timeText(item)}</span>
          </div>

          <p className="attendance-name">{item.full_name}</p>
          <p className="attendance-meta">
            {item.service_name} · {dateText(item)} · {item.reference} · {item.status}
          </p>

          {errors[item.id] && <p className="attendance-error">{errors[item.id]}</p>}

          <div className="attendance-actions">
            {CHOICES.map((choice) => (
              <button
                key={choice.value}
                type="button"
                className={choice.className}
                disabled={busyId === item.id}
                onClick={() => choose(item, choice.value)}
              >
                {choice.value}
              </button>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
};

export default AttendanceAlerts;
