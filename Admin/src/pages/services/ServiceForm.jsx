// [Breakdown 1.2.1] Add / edit a service: operating days, hours, slot length, capacity and break time
import { DAYS } from './serviceUtils';

function TimeField({ label, optional, value, onChange, required }) {
  return (
    <label className="services-field">
      {label} {optional && <small>(Optional)</small>}
      <input type="time" value={value} onChange={(e) => onChange(e.target.value)} required={required} />
    </label>
  );
}

export default function ServiceForm({
  form,
  editingId,
  saving,
  cardRef,
  nameInputRef,
  onField,
  onToggleDay,
  onSubmit,
  onClose,
}) {
  return (
    <section className="services-form-card" ref={cardRef}>
      <div className="services-section-heading">
        <div>
          <h2>{editingId ? 'Edit Service' : 'Add New Service'}</h2>
          <p>Set the service schedule and booking capacity.</p>
        </div>
        <button type="button" className="services-close-btn" onClick={onClose}>
          Close
        </button>
      </div>

      <form onSubmit={onSubmit}>
        <div className="services-form-grid">
          <label className="services-field full">
            Service Name
            <input
              ref={nameInputRef}
              type="text"
              value={form.name}
              onChange={(e) => onField('name', e.target.value)}
              placeholder="e.g. Beach Tour"
              maxLength={100}
              required
            />
          </label>

          <div className="services-field full">
            <span>Operating Days</span>
            <div className="services-days">
              {DAYS.map((day) => (
                <label key={day.value} className="services-day-option">
                  <input
                    type="checkbox"
                    checked={form.operating_days.includes(day.value)}
                    onChange={() => onToggleDay(day.value)}
                  />
                  {day.label.slice(0, 3)}
                </label>
              ))}
            </div>
          </div>

          <TimeField label="Opening Time" value={form.open_time} onChange={(v) => onField('open_time', v)} required />
          <TimeField label="Closing Time" value={form.close_time} onChange={(v) => onField('close_time', v)} required />

          <label className="services-field">
            Appointment Duration (minutes)
            <input
              type="number"
              min="1"
              max="1440"
              value={form.slot_minutes}
              onChange={(e) => onField('slot_minutes', e.target.value)}
              required
            />
          </label>

          <label className="services-field">
            Slot Capacity
            <input
              type="number"
              min="1"
              value={form.capacity}
              onChange={(e) => onField('capacity', e.target.value)}
              required
            />
          </label>

          <TimeField label="Break Start" optional value={form.break_start} onChange={(v) => onField('break_start', v)} />
          <TimeField label="Break End" optional value={form.break_end} onChange={(v) => onField('break_end', v)} />

          <label className="services-field">
            Initial Status
            <select value={form.active} onChange={(e) => onField('active', Number(e.target.value))}>
              <option value={1}>Active</option>
              <option value={0}>Inactive</option>
            </select>
          </label>
        </div>

        <div className="services-form-actions">
          <button type="button" className="services-secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="services-primary-btn" disabled={saving}>
            {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Service'}
          </button>
        </div>
      </form>
    </section>
  );
}
