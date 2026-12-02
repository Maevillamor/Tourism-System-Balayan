// Shared helpers for the Services & Availability page (1.2.1)

export const DAYS = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
];

export const emptyForm = {
  name: '',
  operating_days: [1, 2, 3, 4, 5, 6],
  open_time: '08:00',
  close_time: '17:00',
  slot_minutes: 60,
  capacity: 10,
  break_start: '',
  break_end: '',
  active: 1,
};

export function getErrorMessage(error) {
  if (error?.errors) {
    if (Array.isArray(error.errors)) {
      return error.errors.map((item) => item.message || item).join(', ');
    }
    return typeof error.errors === 'string'
      ? error.errors
      : JSON.stringify(error.errors);
  }

  return error?.message || 'Something went wrong.';
}

export function formatDays(days) {
  if (!days?.length) return 'No operating days';

  return days
    .map((day) => DAYS.find((item) => item.value === Number(day))?.label)
    .filter(Boolean)
    .join(', ');
}

export function normalizeService(service) {
  let days = service.operating_days;

  if (typeof days === 'string') {
    try {
      days = JSON.parse(days);
    } catch {
      days = days.split(',').map(Number);
    }
  }

  return {
    ...service,
    operating_days: Array.isArray(days) ? days.map(Number) : [],
  };
}

// Service row -> form values ('HH:MM' times, '' for no break)
export function serviceToForm(service) {
  const hhmm = (value) => (value ? String(value).slice(0, 5) : '');
  return {
    name: service.name || '',
    operating_days: service.operating_days || [],
    open_time: hhmm(service.open_time),
    close_time: hhmm(service.close_time),
    slot_minutes: service.slot_minutes ?? 60,
    capacity: service.capacity ?? 10,
    break_start: hhmm(service.break_start),
    break_end: hhmm(service.break_end),
    active: Number(service.active) === 1 ? 1 : 0,
  };
}

// Returns an error message, or '' when the form can be saved
export function validateServiceForm(form) {
  if (!form.name.trim()) return 'Please enter a service name.';
  if (form.operating_days.length === 0) return 'Please select at least one operating day.';
  if (form.break_start && !form.break_end) return 'Please enter the end time of the break.';
  if (!form.break_start && form.break_end) return 'Please enter the start time of the break.';
  return '';
}

export function toServicePayload(form) {
  return {
    ...form,
    name: form.name.trim(),
    slot_minutes: Number(form.slot_minutes),
    capacity: Number(form.capacity),
    operating_days: [...form.operating_days].sort((a, b) => a - b),
    break_start: form.break_start || null,
    break_end: form.break_end || null,
  };
}
