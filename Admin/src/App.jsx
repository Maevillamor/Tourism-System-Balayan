import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Appointments from './pages/Appointments.jsx';
import Schedule from './pages/Schedule.jsx';
import ServicesAccessGate from './components/ServicesAccessGate.jsx';
import SurveyQR from './pages/SurveyQR.jsx';
import ResponsesPage from './ResponsesPage.jsx';
import Analytics from './pages/Analytics.jsx';

// [Breakdown 1.3.1] Implement personnel authentication and role-based access
// Frontend: route guard: redirects to /login when signed out and away from pages the role cannot use
function RequireAuth({ roles, children }) {
  const { admin, checking } = useAuth();
  if (checking) return <p className="center-note">Checking your session...</p>;
  if (!admin) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(admin.role)) return <Navigate to="/appointments" replace />;
  return children;
}

// [Breakdown 1.3.1] Implement personnel authentication and role-based access
// Frontend: routes: /appointments and /schedule for Admin and Staff; /services requires Admin verification
// [Breakdown 1.2.1] Implement service and availability setup
// Frontend: /services
// [Breakdown 1.2.2] Implement appointment review, approval, and confirmation
// Frontend: /appointments
// [Breakdown 1.2.3] Implement appointment schedule monitoring
// Frontend: /schedule
export default function App() {
  const { admin } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={admin ? <Navigate to="/appointments" replace /> : <Login />} />
      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        <Route path="/appointments" element={<Appointments />} />
        <Route path="/schedule" element={<Schedule />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/survey-qr" element={<SurveyQR />} />
        <Route path="/survey-responses" element={<ResponsesPage />} />

        <Route
          path="/services"
          element={<RequireAuth roles={['Admin']}><ServicesAccessGate /></RequireAuth>}
        />
      </Route>
      <Route path="*" element={<Navigate to="/appointments" replace />} />
    </Routes>
  );
}
