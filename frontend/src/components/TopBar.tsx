import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { message } from 'antd';

interface TopBarProps {
  title?: string;
  showBack?: boolean;
}

export default function TopBar({ title, showBack }: TopBarProps) {
  const navigate = useNavigate();
  const { user, logout, communityName } = useAuth();

  const handleLogout = () => {
    logout();
    navigate('/login');
    message.success('Logged out successfully');
  };

  return (
    <div className="top-bar">
      {showBack ? (
        <div className="icon-btn" onClick={() => navigate(-1)} title="Go back">
          ←
        </div>
      ) : (
        <div className="top-bar-logo">{communityName}</div>
      )}

      <div className="top-bar-title">{title || ''}</div>

      <div className="top-bar-actions">
        {/* Switch to Admin Dashboard if user is admin/staff */}
        {['SUPER_ADMIN', 'ADMIN', 'TREASURER', 'AUDITOR', 'TECHNICIAN', 'SECURITY'].includes(user?.role || '') && (
          <div className="icon-btn" title="Admin Dashboard" onClick={() => navigate('/admin')} style={{ fontSize: '15px' }}>
            ⚙️
          </div>
        )}

        <div className="icon-btn" title="Notifications" style={{ position: 'relative' }}>
          🔔
          <span style={{
            position: 'absolute', top: 6, right: 6, width: 8, height: 8,
            background: 'var(--status-danger)', borderRadius: '50%'
          }} />
        </div>

        <div
          className="icon-btn"
          title={user?.full_name || 'Profile'}
          onClick={() => navigate('/profile')}
          style={{
            background: 'var(--gradient-brand)',
            color: 'white',
            fontWeight: 700,
            fontSize: '0.9rem',
            border: 'none',
          }}
        >
          {user?.full_name?.charAt(0).toUpperCase() || '?'}
        </div>

        <div className="icon-btn" title="Logout" onClick={handleLogout} style={{ fontSize: '15px' }}>
          🚪
        </div>
      </div>
    </div>
  );
}
