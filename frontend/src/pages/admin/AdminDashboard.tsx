import React, { useEffect, useState } from 'react';
import { api } from '../../api/client';
import AdminLayout from '../../components/AdminLayout';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Spin, Switch, message, Modal, Form, Input, Button, Select } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const COLORS = ['#00C6A2', '#6366F1', '#F59E0B', '#EF4444', '#A855F7', '#3B82F6'];

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { updateCommunityName } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [tickets, setTickets] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [editProfileModal, setEditProfileModal] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [sRes, tRes, eRes, settingsRes] = await Promise.all([
        api.get('/dashboard/stats'),
        api.get('/tickets'),
        api.get('/expenses'),
        api.get('/system/settings'),
      ]);
      setStats(sRes.data);
      setTickets(tRes.data);
      setExpenses(eRes.data);
      setSettings(settingsRes.data);
      form.setFieldsValue(settingsRes.data);
    } catch { /* ignore */ } finally { setLoading(false); }
  };

  const handleToggle = async (key: string, checked: boolean) => {
    try {
      const updated = { ...settings, [key]: checked };
      await api.put('/system/settings', { [key]: checked });
      setSettings(updated);
      message.success('Setting updated successfully!');
    } catch {
      message.error('Failed to update settings');
    }
  };

  const handleUpdateProfile = async (values: any) => {
    try {
      const res = await api.put('/system/settings', values);
      setSettings(res.data);
      if (values.name) {
        updateCommunityName(values.name);
      }
      message.success("Community profile updated successfully!");
      setEditProfileModal(false);
    } catch {
      message.error("Failed to update community settings");
    }
  };

  // Ticket status distribution
  const ticketStatusData = ['Open', 'In Progress', 'Assigned', 'Resolved', 'Closed', 'Escalated'].map(s => ({
    name: s, value: tickets.filter(t => t.status === s).length,
  })).filter(d => d.value > 0);

  // Expense by category
  const expenseCategoryData = Object.entries(
    expenses.reduce((acc: Record<string, number>, e: any) => {
      acc[e.category] = (acc[e.category] || 0) + e.amount; return acc;
    }, {})
  ).map(([name, value]) => ({ name, value })).sort((a, b) => (b.value as number) - (a.value as number)).slice(0, 6);

  const totalExpenses = expenses.reduce((s: number, e: any) => s + e.amount, 0);

  if (loading) return (
    <AdminLayout title="Dashboard">
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <Spin size="large" />
      </div>
    </AdminLayout>
  );

  const kpiItems = [
    { icon: '🏢', label: 'Total Flats', value: stats?.total_flats ?? 0, color: '#6366F1', bg: 'rgba(99,102,241,0.15)' },
    { icon: '👥', label: 'Occupied', value: stats?.occupied_flats ?? 0, color: '#00C6A2', bg: 'rgba(0,198,162,0.12)' },
    { icon: '🔧', label: 'Open Tickets', value: stats?.open_tickets ?? 0, color: '#F59E0B', bg: 'rgba(245,158,11,0.12)' },
    { icon: '🚪', label: 'Pending Visitors', value: stats?.pending_visitors ?? 0, color: '#3B82F6', bg: 'rgba(59,130,246,0.12)' },
    { icon: '💰', label: 'Total Expenses', value: `₹${totalExpenses.toLocaleString('en-IN')}`, color: '#EF4444', bg: 'rgba(239,68,68,0.12)' },
    { icon: '⭐', label: 'Society Score', value: stats?.society_score ?? 80, color: '#10B981', bg: 'rgba(16,185,129,0.12)' },
  ];

  return (
    <AdminLayout title="Society Dashboard">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
          {settings?.name || 'ApartConnect'} {settings?.city ? `· ${settings.city}` : ''}
        </div>
        <Button 
          type="primary" 
          onClick={() => {
            if (settings) {
              form.setFieldsValue(settings);
            }
            setEditProfileModal(true);
          }}
          style={{ background: 'var(--gradient-brand)', border: 'none', display: 'flex', alignItems: 'center', gap: 6 }}
        >
          <span>🏢</span> Edit Society Info
        </Button>
      </div>

      {/* KPI Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 24 }}>
        {kpiItems.map(k => (
          <div key={k.label} className="stat-card animate-in">
            <div className="stat-icon" style={{ background: k.bg, color: k.color }}>{k.icon}</div>
            <div>
              <div className="stat-value" style={{ color: k.color }}>{k.value}</div>
              <div className="stat-label">{k.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid-2" style={{ marginBottom: 24 }}>
        {/* Ticket Status Pie */}
        <div className="glass-card" style={{ padding: 20 }}>
          <div className="section-title" style={{ marginBottom: 16 }}>🔧 Ticket Status</div>
          {ticketStatusData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={ticketStatusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, value }) => `${name}: ${value}`}>
                  {ticketStatusData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-strong)', borderRadius: 8, color: 'var(--text-primary)' }} />
              </PieChart>
            </ResponsiveContainer>
          ) : <div className="empty-state" style={{ padding: 40 }}><div className="empty-desc">No ticket data</div></div>}
        </div>

        {/* Expense by Category Bar */}
        <div className="glass-card" style={{ padding: 20 }}>
          <div className="section-title" style={{ marginBottom: 16 }}>💰 Expenses by Category</div>
          {expenseCategoryData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={expenseCategoryData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                <XAxis type="number" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickFormatter={v => `₹${(v/1000).toFixed(0)}K`} />
                <YAxis dataKey="name" type="category" width={80} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <Tooltip contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-strong)', borderRadius: 8 }} formatter={(v: any) => [`₹${v.toLocaleString('en-IN')}`, 'Amount']} />
                <Bar dataKey="value" fill="#00C6A2" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <div className="empty-state" style={{ padding: 40 }}><div className="empty-desc">No expense data</div></div>}
        </div>
      </div>

      {/* Operations Controls */}
      <div className="glass-card animate-in" style={{ padding: 20, marginBottom: 24 }}>
        <div className="section-title" style={{ marginBottom: 16 }}>⚙️ Resident Operations Controls</div>
        <div className="grid-3" style={{ gap: 16 }}>
          {[
            { label: '🚪 Visitor Gate Passes', key: 'enable_visitors', desc: 'Pre-approvals & OTP pass generation' },
            { label: '🔧 Helpdesk Tickets', key: 'enable_tickets', desc: 'Raising and managing maintenance logs' },
            { label: '🏊 Facility Bookings', key: 'enable_amenities', desc: 'Reserving clubhouse and sports assets' },
            { label: '📈 Finance Sheets', key: 'enable_finances', desc: 'Allow residents to see financial sheets & statements' },
          ].map(op => (
            <div key={op.key} className="flex items-center justify-between" style={{ padding: '16px', background: 'var(--bg-elevated)', borderRadius: 8, border: '1px solid var(--border-subtle)' }}>
              <div style={{ marginRight: 12 }}>
                <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.875rem' }}>{op.label}</div>
                <div className="text-xs text-muted" style={{ marginTop: 2 }}>{op.desc}</div>
              </div>
              <Switch 
                checked={settings ? settings[op.key] : true} 
                onChange={(checked) => handleToggle(op.key, checked)}
                loading={!settings}
              />
            </div>
          ))}
        </div>
        <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.875rem' }}>🔑 OTP Verification Channel</div>
            <div className="text-xs text-muted" style={{ marginTop: 2 }}>Currently routing verification codes via: <strong style={{ color: 'var(--brand-teal)' }}>{settings?.otp_channel || 'SMS'}</strong></div>
          </div>
          <Button onClick={() => {
            if (settings) form.setFieldsValue(settings);
            setEditProfileModal(true);
          }} size="small" type="dashed">Change Channel</Button>
        </div>
      </div>

      {/* Recent Tickets */}
      <div className="glass-card" style={{ padding: 20, marginBottom: 24 }}>
        <div className="flex items-center justify-between" style={{ marginBottom: 16 }}>
          <div className="section-title">🔧 Recent Tickets</div>
          <span className="section-link" onClick={() => navigate('/admin/tickets')}>View All</span>
        </div>
        {tickets.slice(0, 5).map((t: any) => (
          <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--border-subtle)' }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: t.status === 'Escalated' ? 'var(--status-danger)' : t.status === 'Open' ? 'var(--status-info)' : 'var(--status-success)', flexShrink: 0 }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.9rem' }}>{t.title}</div>
              <div className="text-xs text-muted">#{t.ticket_number} · {t.flat_number ? `Flat ${t.block_name}-${t.flat_number}` : 'Common'}</div>
            </div>
            <span className={`badge ${t.status === 'Escalated' ? 'badge-urgent' : t.status === 'Open' ? 'badge-open' : t.status === 'In Progress' ? 'badge-inprogress' : 'badge-resolved'}`}>
              {t.status}
            </span>
          </div>
        ))}
      </div>

      <Modal
        title="Edit Society Information"
        open={editProfileModal}
        onCancel={() => setEditProfileModal(false)}
        footer={null}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleUpdateProfile}
          initialValues={settings}
        >
          <Form.Item
            name="name"
            label="Society / Building Name"
            rules={[{ required: true, message: 'Please enter society/building name' }]}
          >
            <Input placeholder="e.g. Green Glen Heights" />
          </Form.Item>
          
          <Form.Item
            name="address"
            label="Address"
          >
            <Input placeholder="e.g. Outer Ring Road" />
          </Form.Item>

          <Form.Item
            name="city"
            label="City"
          >
            <Input placeholder="e.g. Bengaluru" />
          </Form.Item>

          <Form.Item
            name="otp_channel"
            label="OTP Dispatch Channel"
            rules={[{ required: true, message: 'Select OTP channel' }]}
          >
            <Select>
              <Select.Option value="SMS">SMS Gateway</Select.Option>
              <Select.Option value="WHATSAPP">WhatsApp API</Select.Option>
              <Select.Option value="EMAIL">Email Server</Select.Option>
              <Select.Option value="WHATSAPP_AND_EMAIL">WhatsApp & Email</Select.Option>
            </Select>
          </Form.Item>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 24 }}>
            <Button onClick={() => setEditProfileModal(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit">Save Changes</Button>
          </div>
        </Form>
      </Modal>
    </AdminLayout>
  );
}
