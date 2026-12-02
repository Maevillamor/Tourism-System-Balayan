export const CLIENT_URL = import.meta.env.VITE_CLIENT_URL || 'http://localhost:5173';

// Iisang API address para sa buong admin app. VITE_API_URL ang gamitin (VITE_API_BASE
// ay tinatanggap pa rin para sa lumang .env). Default: backend sa port 3001 ng parehong host.
export const DEFAULT_API_BASE = `${window.location.protocol}//${window.location.hostname}:3001/api`;
export const API_BASE = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE || DEFAULT_API_BASE;
