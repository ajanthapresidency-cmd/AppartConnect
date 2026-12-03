import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { message } from 'antd';

interface SidebarItem {
  path: string;
  icon: string;
  label: string;
  section?: string;
}

const NAV_ITEMS: SidebarItem[] = [
  { path: '/', icon: '👈', label: 'Back to Home', section: 'Navigation' },
  { path: '/admin', icon: '📊', label: 'Dashboard', section: 'Overview' },
  { path: '/admin/tickets', icon: '🔧', label: 'All Tickets', section: 'Operations' },
  { path: '/admin/visitors', icon: '🚪', label: 'Visitor Logs' },
  { path: '/admin/owners', icon: '🏠', label: 'Owners & Flats', section: 'People' },
  { path: '/admin/users', icon: '👥', label: 'All Users' },
  { path: '/admin/expenses', icon: '💰', label: 'Expenses', section: 'Finance' },
  { path: '/admin/payments', icon: '💳', label: 'All Payments' },
  { path: '/admin/yearly', icon: '📈', label: 'Yearly Statement' },
  { path: '/admin/water', icon: '💧', label: 'Water Mgmt', section: 'Utilities' },
  { path: '/admin/notices', icon: '📢', label: 'Notices' },
  { path: '/admin/amenities', icon: '🏊', label: 'Amenities' },
];

interface AdminLayoutProps {
  children: React.ReactNode;
  title?: string;
}

export default function AdminLayout({ children, title }: AdminLayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, communityName } = useAuth();

  const handleLogout = () => {
    logout();
    navigate('/login');
    message.success('Logged out');
  };

  let lastSection = '';

  return (
    <div className="app-layout">
      {/* Sidebar */}
      <aside className="admin-sidebar">
        <div className="admin-logo">
          {communityName}
          <span className="admin-logo-sub">Admin Panel</span>
        </div>

        <nav style={{ flex: 1, padding: '8px 0' }}>
          {NAV_ITEMS.map(item => {
            const showSection = item.section && item.section !== lastSection;
            if (item.section) lastSection = item.section;
            return (
              <div key={item.path}>
                {showSection && (
                  <div className="sidebar-section-label">{item.section}</div>
                )}
                <div
                  className={`sidebar-nav-item ${location.pathname === item.path ? 'active' : ''}`}
                  onClick={() => navigate(item.path)}
                >
                  <span className="sidebar-nav-icon">{item.icon}</span>
                  {item.label}
                </div>
              </div>
            );
          })}
        </nav>

        {/* User info at bottom */}
        <div style={{
          padding: '16px', borderTop: '1px solid var(--border-subtle)',
          display: 'flex', alignItems: 'center', gap: 12,
        }}>
          <div style={{
            width: 36, height: 36, borderRadius: '50%',
            background: 'var(--gradient-brand)', display: 'flex',
            alignItems: 'center', justifyContent: 'center',
            fontWeight: 700, color: 'white', fontSize: '0.9rem', flexShrink: 0,
          }}>
            {user?.full_name?.charAt(0)}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.85rem' }}
              className="truncate">{user?.full_name}</div>
            <div className="text-xs text-muted">{user?.role?.replace('_', ' ')}</div>
          </div>
          <div className="icon-btn" onClick={handleLogout} title="Logout" style={{ fontSize: '14px' }}>🚪</div>
        </div>
      </aside>

      {/* Main */}
      <div className="main-content">
        <div style={{
          height: 56, background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)',
          display: 'flex', alignItems: 'center', padding: '0 24px', gap: 16,
          position: 'sticky', top: 0, zIndex: 50,
        }}>
          <div style={{ flex: 1, fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>{title}</div>
          <div className="icon-btn" title="Go to resident view" onClick={() => navigate('/')} style={{ fontSize: '14px' }}>
            🏠
          </div>
        </div>
        <div className="page-content-admin">{children}</div>
      </div>
    </div>
  );
}
