// [Breakdown 1.2.1] Blocked dates: add, filter by service, and remove (with confirmation)
import { useEffect, useState } from 'react';
import { getBlockedDates, createBlockedDate, deleteBlockedDate } from '../../api';
import { getErrorMessage } from './serviceUtils';

function RemoveDialog({ item, busy, onCancel, onConfirm }) {
  return (
    <div className="confirm-modal-overlay">
      <div className="confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="remove-blocked-title">
        <div className="confirm-modal-icon">!</div>
        <h2 id="remove-blocked-title">Remove Blocked Date</h2>
        <p>Are you sure you want to remove this blocked date?</p>

        <div className="confirm-modal-details">
          <strong>{String(item.date).slice(0, 10)}</strong>
          <span>{item.service_name || item.service || 'Selected service'}</span>
          {item.label && <span>{item.label}</span>}
        </div>

        <div className="confirm-modal-actions">
          <button type="button" className="confirm-modal-cancel" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="confirm-modal-submit" onClick={onConfirm} disabled={busy}>
            {busy ? 'Removing...' : 'Yes, remove'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ServiceOptions({ services }) {
  return services.map((service) => (
    <option key={service.id} value={service.id}>
      {service.name}
    </option>
  ));
}

export default function BlockedDates({ services, accessToken, onError, onNotice }) {
  const [items, setItems] = useState([]);
  const [serviceId, setServiceId] = useState('');
  const [filterId, setFilterId] = useState(''); // list filter, separate from the add form's service
  const [date, setDate] = useState('');
  const [label, setLabel] = useState('');
  const [adding, setAdding] = useState(false);
  const [confirmItem, setConfirmItem] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function load(id = filterId) {
    const data = await getBlockedDates(id, accessToken);
    setItems(Array.isArray(data) ? data : []);
  }

  useEffect(() => {
    let active = true;
    getBlockedDates('', accessToken)
      .then((data) => { if (active) setItems(Array.isArray(data) ? data : []); })
      .catch((err) => { if (active) onError(getErrorMessage(err)); });
    return () => { active = false; };
    // onError is a state setter from the parent; reload only when the session changes
  }, [accessToken]);

  const reset = () => {
    onError('');
    onNotice('');
  };

  async function handleFilter(id) {
    setFilterId(id);
    try {
      await load(id);
    } catch (err) {
      onError(getErrorMessage(err));
    }
  }

  async function handleAdd(event) {
    event.preventDefault();
    reset();

    if (!serviceId || !date) {
      onError('Please select a service and blocked date.');
      return;
    }

    setAdding(true);
    try {
      await createBlockedDate({ service_id: Number(serviceId), date, label: label.trim() }, accessToken);
      setDate('');
      setLabel('');
      await load();
      onNotice('Blocked date added successfully.');
    } catch (err) {
      onError(getErrorMessage(err));
    } finally {
      setAdding(false);
    }
  }

  async function handleRemove() {
    if (!confirmItem || deleting) return;
    const item = confirmItem;

    setDeleting(true);
    setConfirmItem(null);
    reset();

    try {
      await deleteBlockedDate(item.id, accessToken);
      await load();
      onNotice('Blocked date removed successfully.');
    } catch (err) {
      onError(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="services-blocked-card">
      {confirmItem && (
        <RemoveDialog
          item={confirmItem}
          busy={deleting}
          onCancel={() => setConfirmItem(null)}
          onConfirm={handleRemove}
        />
      )}

      <div className="services-section-heading">
        <div>
          <h2>Blocked Dates</h2>
          <p>Prevent bookings on selected dates for a specific service.</p>
        </div>
      </div>

      <form className="services-blocked-form" onSubmit={handleAdd}>
        <label className="services-field">
          Service
          <select value={serviceId} onChange={(e) => setServiceId(e.target.value)} required>
            <option value="">Select service</option>
            <ServiceOptions services={services} />
          </select>
        </label>

        <label className="services-field">
          Date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>

        <label className="services-field">
          Reason / Label <small>(Optional)</small>
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. Maintenance"
            maxLength={60}
          />
        </label>

        <button type="submit" className="services-primary-btn" disabled={adding}>
          {adding ? 'Adding...' : 'Add Blocked Date'}
        </button>
      </form>

      <div className="services-blocked-filter">
        <label className="services-field">
          Filter by Service
          <select value={filterId} onChange={(e) => handleFilter(e.target.value)}>
            <option value="">All Services</option>
            <ServiceOptions services={services} />
          </select>
        </label>
      </div>

      {items.length === 0 ? (
        <div className="services-empty">No blocked dates found.</div>
      ) : (
        <div className="services-blocked-list">
          {items.map((item) => (
            <div className="services-blocked-item" key={item.id}>
              <div>
                <strong>{String(item.date).slice(0, 10)}</strong>
                <span>{item.service_name || 'Service'}</span>
                {item.label && <small>{item.label}</small>}
              </div>
              <button type="button" onClick={() => { reset(); setConfirmItem(item); }}>
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
