import { useEffect, useMemo, useRef, useState } from 'react';
import { getServices, createService, updateService, changeServiceStatus } from '../api';
import ServiceForm from './services/ServiceForm';
import ServiceList from './services/ServiceList';
import BlockedDates from './services/BlockedDates';
import {
  emptyForm,
  getErrorMessage,
  normalizeService,
  serviceToForm,
  toServicePayload,
  validateServiceForm,
} from './services/serviceUtils';

// [Breakdown 1.2.1] Implement service and availability setup
// Frontend: manage services (add, edit, activate/deactivate), operating days, hours, slot length, capacity, break time and blocked dates, with validation and feedback
export default function Services({ accessToken }) {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const formCardRef = useRef(null);
  const nameInputRef = useRef(null);

  const activeCount = useMemo(
    () => services.filter((service) => Number(service.active) === 1).length,
    [services]
  );

  async function loadServices() {
    const data = await getServices(accessToken);
    setServices((Array.isArray(data) ? data : []).map(normalizeService));
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getServices(accessToken)
      .then((data) => {
        if (active) setServices((Array.isArray(data) ? data : []).map(normalizeService));
      })
      .catch((err) => { if (active) setError(getErrorMessage(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accessToken]);

  useEffect(() => {
    if (!showForm) return;
    formCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    nameInputRef.current?.focus({ preventScroll: true });
  }, [showForm, editingId]);

  function clearMessages() {
    setError('');
    setNotice('');
  }

  function openAddForm() {
    setEditingId(null);
    setForm({ ...emptyForm, operating_days: [...emptyForm.operating_days] });
    clearMessages();
    setShowForm(true);
  }

  function openEditForm(service) {
    setEditingId(service.id);
    setForm(serviceToForm(service));
    clearMessages();
    setShowForm(true);
  }

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function toggleDay(day) {
    setForm((current) => {
      const exists = current.operating_days.includes(day);
      return {
        ...current,
        operating_days: exists
          ? current.operating_days.filter((item) => item !== day)
          : [...current.operating_days, day].sort((a, b) => a - b),
      };
    });
  }

  // Create or update a service
  async function handleSave(event) {
    event.preventDefault();
    clearMessages();

    const problem = validateServiceForm(form);
    if (problem) {
      setError(problem);
      return;
    }

    setSaving(true);
    try {
      const payload = toServicePayload(form);
      if (editingId) {
        await updateService(editingId, payload, accessToken);
        setNotice('Service updated successfully.');
      } else {
        await createService(payload, accessToken);
        setNotice('Service created successfully.');
      }
      setShowForm(false);
      await loadServices();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  // Deactivate / reactivate a service
  async function handleStatusChange(service) {
    const nextStatus = Number(service.active) === 1 ? 0 : 1;
    const action = nextStatus ? 'activate' : 'deactivate';

    if (!window.confirm(`Are you sure you want to ${action} "${service.name}"?`)) {
      return;
    }

    clearMessages();
    try {
      await changeServiceStatus(service.id, nextStatus, accessToken);
      await loadServices();
      setNotice(`Service ${nextStatus ? 'activated' : 'deactivated'} successfully.`);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  return (
    <div className="services-page">
      <div className="services-heading">
        <div>
          <h1>Services &amp; Availability</h1>
          <p className="sub">
            Manage bookable services, operating hours, capacity, and blocked dates.
          </p>
        </div>

        <button className="services-primary-btn" onClick={openAddForm}>
          + Add Service
        </button>
      </div>

      {error && <div className="services-alert error">{error}</div>}
      {notice && <div className="services-alert success">{notice}</div>}

      <div className="services-summary">
        <div className="services-summary-card">
          <span>Total Services</span>
          <strong>{services.length}</strong>
        </div>
        <div className="services-summary-card">
          <span>Active Services</span>
          <strong>{activeCount}</strong>
        </div>
        <div className="services-summary-card">
          <span>Inactive Services</span>
          <strong>{services.length - activeCount}</strong>
        </div>
      </div>

      {showForm && (
        <ServiceForm
          form={form}
          editingId={editingId}
          saving={saving}
          cardRef={formCardRef}
          nameInputRef={nameInputRef}
          onField={updateField}
          onToggleDay={toggleDay}
          onSubmit={handleSave}
          onClose={() => setShowForm(false)}
        />
      )}

      <ServiceList
        services={services}
        loading={loading}
        onEdit={openEditForm}
        onToggleStatus={handleStatusChange}
      />

      <BlockedDates
        services={services}
        accessToken={accessToken}
        onError={setError}
        onNotice={setNotice}
      />
    </div>
  );
}
