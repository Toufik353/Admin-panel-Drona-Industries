import {
  Activity, Award, BarChart3, LayoutDashboard, LogOut, Menu as MenuIcon, Settings, ShieldCheck, ShoppingCart, Tags, UserPlus, Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { api } from '../lib/api';
import { BRAND } from '../lib/constants';
import { initials } from '../lib/format';
import { useFetch } from '../lib/hooks';
import type { OrderSummary } from '../lib/types';
import { Button } from './ui';

export function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark" aria-hidden>{BRAND.company[0]}</span>
      <div>
        <div className="brand-name">{BRAND.company}</div>
        <div className="brand-sub">{BRAND.product}</div>
      </div>
    </div>
  );
}

export function Layout() {
  const { admin, logout } = useAuth();
  const [navOpen, setNavOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => setNavOpen(false), [location.pathname]);
  // Counts of what is waiting for an admin, refreshed as they move around.
  const work = useFetch(() => api<OrderSummary>('/admin/orders/summary'), [location.pathname]);
  // "Dealers" stays highlighted on profile and edit pages, but not on the add-dealer page.
  const dealersActive = location.pathname.startsWith('/dealers') && location.pathname !== '/dealers/new';

  const signOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className={`shell ${navOpen ? 'nav-open' : ''}`}>
      <aside className="sidebar" aria-label="Main navigation">
        <Brand />
        <nav className="nav">
          <NavLink to="/" end><LayoutDashboard /> Dashboard</NavLink>
          <div className="nav-label">Dealer network</div>
          <NavLink to="/dealers" className={() => (dealersActive ? 'active' : '')}><Users /> Dealers</NavLink>
          <NavLink to="/dealers/new"><UserPlus /> Add new dealer</NavLink>
          <NavLink to="/activity"><Activity /> Dealer activity</NavLink>
          <div className="nav-label">Business</div>
          <NavLink to="/orders"><ShoppingCart /> Orders {!!work.data?.toConfirm && <span className="count">{work.data.toConfirm}</span>}</NavLink>
          <NavLink to="/price-lists"><Tags /> Price lists</NavLink>
          <NavLink to="/rewards"><Award /> Levels &amp; benefits {!!work.data?.benefitRequests && <span className="count">{work.data.benefitRequests}</span>}</NavLink>
          <NavLink to="/reports"><BarChart3 /> Reports &amp; analytics</NavLink>
          <div className="nav-label">Administration</div>
          {admin?.role === 'owner' && <NavLink to="/admin-users"><ShieldCheck /> Admin users</NavLink>}
          <NavLink to="/settings"><Settings /> Settings</NavLink>
        </nav>
        <div className="sidebar-foot nav">
          <button type="button" onClick={signOut}><LogOut /> Log out</button>
        </div>
      </aside>
      <button type="button" className="scrim" aria-label="Close navigation" onClick={() => setNavOpen(false)} />

      <div className="main">
        <header className="topbar">
          <Button className="menu-btn" variant="ghost" icon={<MenuIcon />} aria-label="Open navigation" onClick={() => setNavOpen(true)} />
          <span className="topbar-title">Owner Admin Portal</span>
          <span className="topbar-spacer" />
          <button type="button" className="user-chip" onClick={() => navigate('/settings')} aria-label="Account settings">
            <span className="avatar dark">{initials(admin?.name ?? '')}</span>
            <span className="who">
              <b>{admin?.name}</b>
              <span>{admin?.role}</span>
            </span>
          </button>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
