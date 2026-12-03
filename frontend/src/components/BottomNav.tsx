import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface NavItem {
  path: string;
  icon: string;
  label: string;
  badge?: number;
}

interface BottomNavProps {
  stats?: { open_tickets?: number; pending_visitors?: number; pending_dues_count?: number };
}

export default function BottomNav({ stats }: BottomNavProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const navItems: NavItem[] = [
    { path: '/', icon: '🏠', label: 'Home' },
    { path: '/tickets', icon: '🔧', label: 'Tickets', badge: stats?.open_tickets },
    { path: '/visitors', icon: '🚪', label: 'Visitors', badge: stats?.pending_visitors },
    { path: '/payments', icon: '💳', label: 'Pay', badge: stats?.pending_dues_count },
    { path: '/amenities', icon: '🏊', label: 'Amenities' },
    { path: '/notices', icon: '📢', label: 'Notices' },
  ];

  return (
    <nav className="bottom-nav">
      {navItems.map(item => (
        <div
          key={item.path}
          className={`bottom-nav-item ${location.pathname === item.path ? 'active' : ''}`}
          onClick={() => navigate(item.path)}
        >
          <div className="bottom-nav-icon">
            {item.icon}
            {item.badge && item.badge > 0 ? (
              <span className="nav-badge">{item.badge > 9 ? '9+' : item.badge}</span>
            ) : null}
          </div>
          <span className="bottom-nav-label">{item.label}</span>
        </div>
      ))}
    </nav>
  );
}
