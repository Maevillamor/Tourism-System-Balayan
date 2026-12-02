import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import Logo from './Logo.jsx';
import AttendanceAlerts from './AttendanceAlerts.jsx';

// [Breakdown 1.3.1] Implement personnel authentication and role-based access
// Frontend: role-based navigation: each link lists the roles allowed to see it
const NAV = [
  { to: '/appointments', label: 'Requests', roles: ['Admin', 'Staff'] },
  { to: '/schedule', label: 'Schedule', roles: ['Admin', 'Staff'] },
  { to: '/analytics', label: 'Analytics', roles: ['Admin', 'Staff'] },
  { to: '/survey-qr', label: 'Survey QR', roles: ['Admin', 'Staff'] },
  { to: '/survey-responses', label: 'Survey Responses', roles: ['Admin', 'Staff'] },
  { to: '/services', label: 'Services & availability', roles: ['Admin'] },
];

const ROLE_LABEL = { Admin: 'Office Admin', Staff: 'Office Staff' };

export default function Layout() {
  const { admin, logout } = useAuth();
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <Logo size={36} />
          <div>
            <strong>Visit Balayan</strong>
            <span>Admin and Staff Portal</span>
          </div>
        </div>

        <nav aria-label="Staff navigation">
          {NAV.filter((n) => n.roles.includes(admin.role)).map((n) => (
            <NavLink key={n.to} to={n.to} className={({ isActive }) => (isActive ? 'active' : '')}>
              <span>{n.label}</span>
              {n.pill && <em className="pill">{n.pill}</em>}
            </NavLink>
          ))}
        </nav>

        <div className="who">
          <b>{admin.fullName || admin.name}</b>
          <span>{ROLE_LABEL[admin.role] || admin.role}</span>
          <button type="button" className="linklike" onClick={logout}>Sign out</button>
        </div>
      </aside>

      <main className="content">
        <Outlet />
      </main>

      <AttendanceAlerts />
    </div>
  );
}
