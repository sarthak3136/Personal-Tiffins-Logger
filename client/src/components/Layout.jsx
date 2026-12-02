import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../auth';
import Mark from './Mark';

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="shell">
      <header className="topbar">
        <Link to="/" className="brand">
          <Mark />
          <span>Tiffin Log</span>
        </Link>
        <div className="topbar-user">
          <span>{user.name}</span>
          <button type="button" className="btn secondary" onClick={logout}>Sign out</button>
        </div>
      </header>
      <Outlet />
    </div>
  );
}
