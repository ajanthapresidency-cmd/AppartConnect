import React, { useEffect, useState } from 'react';
import { Progress, Spin, Tabs, message, Modal, Empty, Select, Button } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import TopBar from '../components/TopBar';
import BottomNav from '../components/BottomNav';

const CATEGORY_ICONS: Record<string, string> = {
  HVAC: '❄️', Plumbing: '🔩', Electrical: '⚡', Painting: '🎨',
  Carpentry: '🪚', General: '🔧', Security: '🔒', Housekeeping: '🧹',
};

const CATEGORY_COLORS: Record<string, string> = {
  HVAC: 'rgba(59,130,246,0.15)', Plumbing: 'rgba(6,182,212,0.15)',
  Electrical: 'rgba(245,158,11,0.15)', Painting: 'rgba(168,85,247,0.15)',
  Carpentry: 'rgba(16,185,129,0.15)', General: 'rgba(99,102,241,0.15)',
  Security: 'rgba(239,68,68,0.15)', Housekeeping: 'rgba(0,198,162,0.15)',
};

const STATUS_TABS = ['All', 'Open', 'In Progress', 'Escalated', 'Resolved', 'Closed'];

function getBadgeClass(status: string) {
  const map: Record<string, string> = {
    'Open': 'badge-open', 'In Progress': 'badge-inprogress', 'Assigned': 'badge-assigned',
    'Escalated': 'badge-urgent', 'Resolved': 'badge-resolved', 'Closed': 'badge-closed',
  };
  return map[status] || 'badge-general';
}

export default function Tickets() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('All');
  const [assignModal, setAssignModal] = useState<{ open: boolean; ticketId: string }>({ open: false, ticketId: '' });
  const [technicians, setTechnicians] = useState<any[]>([]);
  const [selectedTech, setSelectedTech] = useState<string>('');

  const isAdmin = ['SUPER_ADMIN', 'ADMIN'].includes(user?.role || '');
  const isTech = user?.role === 'TECHNICIAN';

  useEffect(() => {
    fetchTickets();
    if (isAdmin) fetchTechnicians();
  }, [activeTab]);

  const fetchTickets = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (activeTab !== 'All') params.status = activeTab;
      const res = await api.get('/tickets', { params });
      setTickets(res.data);
    } catch { /* ignore */ } finally {
      setLoading(false);
    }
  };

  const fetchTechnicians = async () => {
    try {
      const res = await api.get('/users?role=TECHNICIAN');
      setTechnicians(res.data);
    } catch { /* ignore */ }
  };

  const handleEscalate = async (ticketId: string) => {
    try {
      await api.post(`/tickets/${ticketId}/escalate`);
      message.success('Ticket escalated');
      fetchTickets();
    } catch { message.error('Failed to escalate'); }
  };

  const handleAssign = async () => {
    if (!selectedTech) { message.error('Select a technician'); return; }
    try {
      await api.put(`/tickets/${assignModal.ticketId}`, { assigned_to: selectedTech });
      message.success('Technician assigned');
      setAssignModal({ open: false, ticketId: '' });
      fetchTickets();
    } catch { message.error('Failed to assign'); }
  };

  const handleStatusUpdate = async (ticketId: string, newStatus: string) => {
    try {
      await api.put(`/tickets/${ticketId}`, { status: newStatus });
      message.success('Status updated');
      fetchTickets();
    } catch { message.error('Update failed'); }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <TopBar title="Maintenance Tickets" showBack />
      <div className="page-content">

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 8, overflow: 'auto', paddingBottom: 4, marginBottom: 20, scrollbarWidth: 'none' }}>
          {STATUS_TABS.map(tab => (
            <div
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: '8px 16px', borderRadius: 'var(--radius-full)', cursor: 'pointer',
                fontSize: '0.85rem', fontWeight: 600, whiteSpace: 'nowrap', transition: 'all 0.2s',
                background: activeTab === tab ? 'var(--brand-teal-dim)' : 'var(--bg-card)',
                color: activeTab === tab ? 'var(--brand-teal)' : 'var(--text-muted)',
                border: `1px solid ${activeTab === tab ? 'var(--brand-teal)' : 'var(--border-subtle)'}`,
              }}
            >
              {tab}
            </div>
          ))}
        </div>

        {/* Raise Button */}
        <div style={{ marginBottom: 20 }}>
          <button className="btn-primary" style={{ width: '100%' }} onClick={() => navigate('/raise-ticket')}>
            + Raise New Ticket
          </button>
        </div>

        {/* Ticket List */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}><Spin size="large" /></div>
        ) : tickets.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">🎉</div>
            <div className="empty-title">No tickets found</div>
            <div className="empty-desc">All clear! No {activeTab.toLowerCase()} tickets.</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {tickets.map(ticket => (
              <div key={ticket.id} className="ticket-card animate-in">
                <div className="ticket-card-header">
                  <div className="ticket-category-icon" style={{ background: CATEGORY_COLORS[ticket.category] || 'var(--bg-elevated)' }}>
                    {CATEGORY_ICONS[ticket.category] || '🔧'}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div className="ticket-title">{ticket.title}</div>
                    <div className="ticket-meta">
                      #{ticket.ticket_number}
                      {ticket.flat_number && ` · Flat ${ticket.block_name}-${ticket.flat_number}`}
                      {ticket.location && ` · ${ticket.location}`}
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
                    <span className={`badge ${getBadgeClass(ticket.status)}`}>{ticket.status}</span>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: ticket.priority === 'Urgent' || ticket.priority === 'High' ? 'var(--status-danger)' : ticket.priority === 'Medium' ? 'var(--status-warning)' : 'var(--status-success)' }}>
                      {ticket.priority}
                    </span>
                  </div>
                </div>

                {ticket.description && (
                  <div className="text-sm text-secondary" style={{ marginBottom: 12, lineHeight: 1.5 }}>
                    {ticket.description.length > 100 ? ticket.description.slice(0, 100) + '…' : ticket.description}
                  </div>
                )}

                <div className="ticket-progress">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span className="text-xs text-muted">Progress</span>
                    <span className="text-xs text-brand">{ticket.progress || 0}%</span>
                  </div>
                  <Progress percent={ticket.progress || 0} showInfo={false} size="small" strokeColor="var(--brand-teal)" trailColor="var(--bg-elevated)" />
                </div>

                <div className="ticket-footer">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {ticket.assigned_to ? (
                      <>
                        <div className="tech-avatar">{ticket.assigned_to.full_name?.charAt(0)}</div>
                        <span className="text-xs text-muted">{ticket.assigned_to.full_name}</span>
                      </>
                    ) : (
                      <span className="text-xs" style={{ color: 'var(--status-warning)' }}>⚠️ Unassigned</span>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {/* Escalate for residents with open/unassigned tickets */}
                    {!isAdmin && !isTech && !ticket.assigned_to && ticket.status === 'Open' && (
                      <button className="btn-danger" style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                        onClick={() => handleEscalate(ticket.id)}>
                        🚨 Escalate
                      </button>
                    )}
                    {/* Admin: Assign */}
                    {isAdmin && !ticket.assigned_to && (
                      <button className="btn-secondary" style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                        onClick={() => setAssignModal({ open: true, ticketId: ticket.id })}>
                        Assign Tech
                      </button>
                    )}
                    {/* Tech: Update Status */}
                    {isTech && ticket.status !== 'Resolved' && ticket.status !== 'Closed' && (
                      <button className="btn-secondary" style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                        onClick={() => {
                          const next = ticket.status === 'Assigned' ? 'In Progress' : 'Resolved';
                          handleStatusUpdate(ticket.id, next);
                        }}>
                        {ticket.status === 'Assigned' ? 'Start Work' : 'Mark Resolved'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="text-xs text-muted" style={{ marginTop: 8 }}>
                  🕒 {new Date(ticket.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Assign Modal */}
      <Modal
        open={assignModal.open}
        title="Assign Technician"
        onCancel={() => setAssignModal({ open: false, ticketId: '' })}
        onOk={handleAssign}
        okText="Assign"
        style={{ top: '30%' }}
      >
        <div style={{ marginTop: 16 }}>
          <label className="form-label">Select Technician</label>
          <Select
            style={{ width: '100%', marginTop: 8 }}
            placeholder="Choose a technician"
            onChange={v => setSelectedTech(v)}
            options={technicians.map(t => ({ label: t.full_name, value: t.id }))}
          />
        </div>
      </Modal>

      <BottomNav />
    </div>
  );
}
