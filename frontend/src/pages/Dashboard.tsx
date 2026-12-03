import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Progress, Spin, message } from 'antd';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import TopBar from '../components/TopBar';
import BottomNav from '../components/BottomNav';

const QUICK_ACTIONS = [
  { icon: '🔧', label: 'Raise Ticket', path: '/raise-ticket', color: '#6366F1', bg: 'rgba(99,102,241,0.15)' },
  { icon: '🚪', label: 'Visitors', path: '/visitors', color: '#00C6A2', bg: 'rgba(0,198,162,0.12)' },
  { icon: '💳', label: 'Pay Dues', path: '/payments', color: '#F59E0B', bg: 'rgba(245,158,11,0.12)' },
  { icon: '🏊', label: 'Book', path: '/amenities', color: '#3B82F6', bg: 'rgba(59,130,246,0.12)' },
  { icon: '📢', label: 'Notices', path: '/notices', color: '#A855F7', bg: 'rgba(168,85,247,0.12)' },
  { icon: '📈', label: 'Finances', path: '/finances', color: '#10B981', bg: 'rgba(16,185,129,0.12)' },
  { icon: '💧', label: 'Water', path: '/water', color: '#06B6D4', bg: 'rgba(6,182,212,0.12)' },
  { icon: '📁', label: 'Docs', path: '/documents', color: '#14B8A6', bg: 'rgba(20,184,166,0.12)' },
  { icon: '👤', label: 'Profile', path: '/profile', color: '#EC4899', bg: 'rgba(236,72,153,0.12)' },
];

const CATEGORY_ICONS: Record<string, string> = {
  HVAC: '❄️', Plumbing: '🔩', Electrical: '⚡', Painting: '🎨',
  Carpentry: '🪚', General: '🔧', Security: '🔒', Housekeeping: '🧹',
};

const PRIORITY_COLOR: Record<string, string> = {
  Low: 'var(--status-success)', Medium: 'var(--status-warning)',
  High: 'var(--status-danger)', Urgent: '#DC2626',
};

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good Morning';
  if (h < 17) return 'Good Afternoon';
  return 'Good Evening';
}

function getBadgeClass(status: string) {
  const map: Record<string, string> = {
    'Open': 'badge-open', 'In Progress': 'badge-inprogress', 'Assigned': 'badge-assigned',
    'Escalated': 'badge-urgent', 'Resolved': 'badge-resolved', 'Closed': 'badge-closed',
    'Pending': 'badge-pending', 'Approved': 'badge-approved', 'Denied': 'badge-denied',
  };
  return map[status] || 'badge-general';
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { user, flat } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [tickets, setTickets] = useState<any[]>([]);
  const [visitors, setVisitors] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [statsRes, ticketsRes, visitorsRes, settingsRes] = await Promise.all([
        api.get('/dashboard/stats'),
        api.get('/tickets?status=Open'),
        api.get('/visitors?status=Pending'),
        api.get('/system/settings'),
      ]);
      setStats(statsRes.data);
      setTickets(ticketsRes.data.slice(0, 3));
      setVisitors(visitorsRes.data.slice(0, 3));
      setSettings(settingsRes.data);
    } catch { /* ignore */ } finally {
      setLoading(false);
    }
  };

  const handleQuickAction = (action: any) => {
    if (action.path === '/raise-ticket' && settings && !settings.enable_tickets) {
      message.warning("Helpdesk ticket submissions are currently disabled by the administration.");
      return;
    }
    if (action.path === '/visitors' && settings && !settings.enable_visitors) {
      message.warning("Visitor pass registrations are currently disabled by the administration.");
      return;
    }
    if (action.path === '/amenities' && settings && !settings.enable_amenities) {
      message.warning("Amenity bookings are currently disabled by the administration.");
      return;
    }
    if (action.path === '/finances' && settings && !settings.enable_finances) {
      message.warning("Financial statements and expense records are restricted by the administration.");
      return;
    }
    navigate(action.path);
  };

  const handleVisitorAction = async (id: string, action: 'approve' | 'deny') => {
    try {
      await api.put(`/visitors/${id}/action`, { action });
      message.success(`Visitor ${action}d`);
      setVisitors(v => v.filter(vis => vis.id !== id));
      fetchData();
    } catch {
      message.error('Action failed');
    }
  };

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
      <Spin size="large" />
    </div>
  );

  const scoreVal = stats?.society_score ?? 80;
  const flatLabel = flat ? `${flat.block_name || ''} - Flat ${flat.flat_number}` : 'Resident';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <TopBar />
      <div className="page-content animate-in">

        {/* Greeting Hero */}
        <div className="greeting-card animate-in">
          <div className="greeting-name">👋 {getGreeting()}, {user?.full_name?.split(' ')[0] || 'Resident'}!</div>
          <div className="greeting-flat">🏢 {flatLabel}</div>
          <div className="greeting-time">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        </div>

        {/* Stats Strip */}
        <div className="stats-strip animate-in">
          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'rgba(59,130,246,0.15)' }}>🔧</div>
            <div>
              <div className="stat-value">{stats?.open_tickets ?? 0}</div>
              <div className="stat-label">Open Tickets</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'rgba(245,158,11,0.15)' }}>🚪</div>
            <div>
              <div className="stat-value">{stats?.pending_visitors ?? 0}</div>
              <div className="stat-label">Visitors</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'rgba(239,68,68,0.15)' }}>💳</div>
            <div>
              <div className="stat-value">{stats?.pending_dues_count ?? 0}</div>
              <div className="stat-label">Pending Dues</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'rgba(0,198,162,0.15)' }}>⭐</div>
            <div>
              <div className="stat-value">{scoreVal}</div>
              <div className="stat-label">Score</div>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="section-header animate-in">
          <div className="section-title">Quick Actions</div>
        </div>
        <div className="quick-grid animate-in" style={{ marginBottom: 24 }}>
          {QUICK_ACTIONS.map(action => (
            <div key={action.path} className="quick-action" onClick={() => handleQuickAction(action)}>
              <div className="quick-action-icon" style={{ background: action.bg, color: action.color }}>
                {action.icon}
              </div>
              <div className="quick-action-label">{action.label}</div>
            </div>
          ))}
        </div>

        {/* Active Tickets */}
        {tickets.length > 0 && (
          <>
            <div className="section-header animate-in">
              <div className="section-title">🔧 Active Tickets</div>
              <span className="section-link" onClick={() => navigate('/tickets')}>View All</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24 }}>
              {tickets.map(ticket => (
                <div key={ticket.id} className="ticket-card animate-in" onClick={() => navigate('/tickets')}>
                  <div className="ticket-card-header">
                    <div className="ticket-category-icon" style={{ background: 'rgba(99,102,241,0.12)', color: 'var(--brand-indigo)' }}>
                      {CATEGORY_ICONS[ticket.category] || '🔧'}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div className="ticket-title">{ticket.title}</div>
                      <div className="ticket-meta">#{ticket.ticket_number} · {ticket.location || 'Common Area'}</div>
                    </div>
                    <div>
                      <span className={`badge ${getBadgeClass(ticket.status)}`}>{ticket.status}</span>
                    </div>
                  </div>
                  <div className="ticket-progress">
                    <Progress percent={ticket.progress || 0} showInfo={false} size="small" strokeColor="var(--brand-teal)" trailColor="var(--bg-elevated)" />
                  </div>
                  <div className="ticket-footer">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {ticket.assigned_to ? (
                        <>
                          <div className="tech-avatar">{ticket.assigned_to.full_name?.charAt(0) || 'T'}</div>
                          <span className="text-xs text-muted">{ticket.assigned_to.full_name}</span>
                        </>
                      ) : (
                        <span className="text-xs text-muted">Unassigned</span>
                      )}
                    </div>
                    <span className={`priority-${ticket.priority?.toLowerCase()}`} style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                      {ticket.priority}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Pending Visitor Approvals */}
        {visitors.length > 0 && (
          <>
            <div className="section-header animate-in">
              <div className="section-title">🚪 Visitor Approvals</div>
              <span className="section-link" onClick={() => navigate('/visitors')}>View All</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24 }}>
              {visitors.map(v => (
                <div key={v.id} className="visitor-card animate-in">
                  <div className="flex items-center gap-12 mb-16">
                    <div className="visitor-avatar">{v.visitor_name?.charAt(0).toUpperCase()}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{v.visitor_name}</div>
                      <div className="text-xs text-muted">{v.purpose || 'Guest'} · {v.visitor_phone || 'No phone'}</div>
                      <div className="text-xs text-muted">{v.expected_arrival ? new Date(v.expected_arrival).toLocaleString('en-IN') : 'Now'}</div>
                    </div>
                    <span className="badge badge-pending">Pending</span>
                  </div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button className="visitor-action-btn btn-allow" onClick={() => handleVisitorAction(v.id, 'approve')}>✅ Allow</button>
                    <button className="visitor-action-btn btn-deny" onClick={() => handleVisitorAction(v.id, 'deny')}>❌ Deny</button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Society Health */}
        <div className="section-header animate-in">
          <div className="section-title">🏘️ Society Health</div>
        </div>
        <div className="society-score-card animate-in" style={{ marginBottom: 24 }}>
          <div className="score-circle" style={{ '--score': scoreVal } as React.CSSProperties}>
            <div className="score-value">{scoreVal}</div>
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>
              {scoreVal >= 80 ? '🟢 Excellent' : scoreVal >= 60 ? '🟡 Good' : '🔴 Needs Attention'}
            </div>
            <div className="text-sm text-muted" style={{ marginTop: 4 }}>
              {stats?.occupied_flats ?? 0} of {stats?.total_flats ?? 0} flats occupied
            </div>
            <div className="text-xs text-muted" style={{ marginTop: 4 }}>
              {stats?.open_tickets ?? 0} open maintenance requests
            </div>
          </div>
        </div>

      </div>
      <BottomNav stats={stats} />
    </div>
  );
}
