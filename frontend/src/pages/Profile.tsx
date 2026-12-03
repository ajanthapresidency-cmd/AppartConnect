import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { message } from 'antd';
import TopBar from '../components/TopBar';
import BottomNav from '../components/BottomNav';
import { useAppTheme } from '../context/ThemeContext';

export default function Profile() {
  const { user, flat, logout } = useAuth();
  const { themeChoice, setThemeChoice } = useAppTheme();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
    message.success('Logged out successfully');
  };

  const roleColors: Record<string, string> = {
    SUPER_ADMIN: 'var(--status-danger)', ADMIN: 'var(--brand-indigo)',
    OWNER: 'var(--brand-teal)', TENANT: 'var(--status-info)',
    TECHNICIAN: 'var(--status-warning)', SECURITY: 'var(--status-danger)',
    TREASURER: 'var(--status-success)',
  };
  const roleColor = roleColors[user?.role || ''] || 'var(--text-muted)';

  const infoItems = [
    { icon: '📱', label: 'Phone', value: user?.phone_number || '-' },
    { icon: '📧', label: 'Email', value: user?.email || '-' },
    { icon: '🏢', label: 'Flat', value: flat ? `${flat.block_name} - ${flat.flat_number}` : 'Not Assigned' },
    { icon: '👤', label: 'Role', value: user?.role?.replace('_', ' ') || '-' },
  ];

  const menuItems = [
    { icon: '🔧', label: 'My Tickets', path: '/tickets' },
    { icon: '🚪', label: 'Visitor History', path: '/visitors' },
    { icon: '💳', label: 'Payment History', path: '/payments' },
    { icon: '📅', label: 'My Bookings', path: '/amenities' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <TopBar title="My Profile" showBack />
      <div className="page-content">

        {/* Avatar */}
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{
            width: 96, height: 96, borderRadius: '50%',
            background: 'var(--gradient-brand)', display: 'flex',
            alignItems: 'center', justifyContent: 'center',
            fontSize: '2.5rem', fontWeight: 800, color: 'white',
            margin: '0 auto', boxShadow: 'var(--shadow-brand)',
          }}>
            {user?.full_name?.charAt(0).toUpperCase() || '?'}
          </div>
          <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: 12 }}>
            {user?.full_name || 'Resident'}
          </div>
          <span style={{
            display: 'inline-block', marginTop: 6,
            padding: '4px 14px', borderRadius: 'var(--radius-full)',
            background: `${roleColor}22`, color: roleColor,
            fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em',
          }}>
            {user?.role?.replace('_', ' ') || 'Resident'}
          </span>
        </div>

        {/* Info Cards */}
        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', overflow: 'hidden', marginBottom: 20 }}>
          {infoItems.map((item, i) => (
            <div key={i} style={{
              display: 'flex', alignItems: 'center', gap: 16,
              padding: '16px 20px',
              borderBottom: i < infoItems.length - 1 ? '1px solid var(--border-subtle)' : 'none',
            }}>
              <span style={{ fontSize: '1.2rem', width: 28, textAlign: 'center' }}>{item.icon}</span>
              <div>
                <div className="text-xs text-muted">{item.label}</div>
                <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>{item.value}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Quick Menu */}
        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', overflow: 'hidden', marginBottom: 20 }}>
          {menuItems.map((item, i) => (
            <div key={i} onClick={() => navigate(item.path)} style={{
              display: 'flex', alignItems: 'center', gap: 16, padding: '16px 20px',
              borderBottom: i < menuItems.length - 1 ? '1px solid var(--border-subtle)' : 'none',
              cursor: 'pointer', transition: 'background 0.2s',
            }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-card-hover)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
              <span style={{ fontSize: '1.2rem', width: 28, textAlign: 'center' }}>{item.icon}</span>
              <span style={{ fontWeight: 600, color: 'var(--text-secondary)', flex: 1 }}>{item.label}</span>
              <span style={{ color: 'var(--text-muted)' }}>›</span>
            </div>
          ))}
        </div>

        {/* App Theme Selector */}
        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: '16px 20px', marginBottom: 20 }}>
          <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
            🎨 <span>App Appearance</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 10 }}>
            <select
              value={themeChoice}
              onChange={(e) => setThemeChoice(e.target.value as any)}
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-base)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-primary)',
                fontWeight: 600,
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              <option value="dark-teal">Dark Teal (Default)</option>
              <option value="midnight-blue">Midnight Blue</option>
              <option value="emerald-forest">Emerald Forest</option>
              <option value="sunset-purple">Sunset Purple</option>
              <option value="light-teal">Light Teal</option>
            </select>
          </div>
        </div>

        {/* Logout */}
        <button className="btn-danger" style={{ width: '100%', marginTop: 8 }} onClick={handleLogout}>
          🚪 Logout
        </button>

        <div className="text-xs text-muted" style={{ textAlign: 'center', marginTop: 24 }}>
          ApartConnect v2.0 · © {new Date().getFullYear()}
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
