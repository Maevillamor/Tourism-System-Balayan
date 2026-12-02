import { API_BASE } from './config.js';

const BASE = API_BASE;
const KEY = 'tourism_admin_session';

export const session = {
  get() {
    try { return JSON.parse(sessionStorage.getItem(KEY)) || null; } catch { return null; }
  },
  set(value) {
    try { sessionStorage.setItem(KEY, JSON.stringify(value)); } catch { return; }
  },
  clear() {
    try { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); } catch { return; }
  },
};

const navigation = performance.getEntriesByType('navigation')[0];
if (!navigation || navigation.type !== 'reload') session.clear();

export async function request(path, { method = 'GET', body, token } = {}) {
  const s = session.get();
  const authToken = token === undefined ? s?.token : token;
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    const err = new Error('Cannot reach the server. Please check that the backend is running.');
    err.network = true;
    throw err;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || 'Something went wrong.');
    err.status = res.status;
    err.errors = data.errors;
    throw err;
  }
  return data;
}

export const adminLogin = (username, password) =>
  request('/admin/login', { method: 'POST', body: { username, password }, token: null });

export const verifyServicesAccess = (password) =>
  request('/admin/services/access', { method: 'POST', body: { password } });

export const adminMe = () => request('/admin/me');

// Filters: status (o comma list), date, from, to, serviceId
export const getAppointments = (filters = {}) => {
  const params = new URLSearchParams();
  ['status', 'date', 'from', 'to', 'serviceId'].forEach((key) => {
    if (filters[key]) params.set(key, filters[key]);
  });
  const query = params.toString();

  return request(
    `/admin/appointments${query ? `?${query}` : ''}`
  );
};


export const confirmAppointment = (reference) =>
  request(
    `/admin/appointments/${encodeURIComponent(reference)}/confirm`,
    { method: 'PATCH' }
  );


export const declineAppointment = (reference, remarks) =>
  request(
    `/admin/appointments/${encodeURIComponent(reference)}/decline`,
    {
      method: 'PATCH',
      body: { remarks },
    }
  );


export const updateAppointmentOutcome = (reference, outcome) =>
  request(
    `/admin/appointments/${encodeURIComponent(reference)}/outcome`,
    {
      method: 'PATCH',
      body: { outcome },
    }
  );

  
export const getServices = (token) => request('/admin/services', { token });

export const createService = (data, token) =>
  request('/admin/services', { method: 'POST', body: data, token });

export const updateService = (id, data, token) =>
  request(`/admin/services/${id}`, { method: 'PUT', body: data, token });

export const changeServiceStatus = (id, active, token) =>
  request(`/admin/services/${id}/status`, {
    method: 'PATCH',
    body: { active },
    token,
  });


export const getBlockedDates = (serviceId = '', token) => {
  const query = serviceId
    ? `?serviceId=${encodeURIComponent(serviceId)}`
    : '';
  return request(`/admin/blocked-dates${query}`, { token });
};

export const createBlockedDate = (data, token) =>
  request('/admin/blocked-dates', { method: 'POST', body: data, token });

export const deleteBlockedDate = (id, token) =>
  request(`/admin/blocked-dates/${id}`, { method: 'DELETE', token });

export const getSurveyLinkOffice = () => request('/admin/survey-links/office');

export const getSurveyLinkForAppointment = (reference) =>
  request(`/admin/survey-links/appointments/${encodeURIComponent(reference)}`);

export const getAppointmentSummary = (date) =>
  request(`/admin/analytics/appointment-summary${date ? `?date=${encodeURIComponent(date)}` : ''}`);

export const getAppointmentTrends = (from, to) => {
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  const query = params.toString();
  return request(`/admin/analytics/appointment-trends${query ? `?${query}` : ''}`);
};

export const getSurveySummary = (filters = {}) => {
  const params = new URLSearchParams();
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.service) params.set('service', filters.service);
  const query = params.toString();
  return request(`/admin/analytics/survey-summary${query ? `?${query}` : ''}`);
};

export const getSurveyResults = (filters = {}) => {
  const params = new URLSearchParams();
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.service) params.set('service', filters.service);
  const query = params.toString();
  return request(`/admin/analytics/survey-results${query ? `?${query}` : ''}`);
};

export const getSurveySuggestions = (filters = {}) => {
  const params = new URLSearchParams();
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.search) params.set('search', filters.search);
  const query = params.toString();
  return request(`/admin/analytics/survey-suggestions${query ? `?${query}` : ''}`);
};

export const recordAttendance = (reference, attendance) =>
  request(
    `/admin/appointments/${encodeURIComponent(reference)}/attendance`,
    { method: 'PATCH', body: { attendance } }
  );
