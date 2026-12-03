import React, { useEffect, useState } from 'react';
import { message, Modal, Spin, Tabs } from 'antd';
import { QRCodeSVG } from 'qrcode.react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import TopBar from '../components/TopBar';
import BottomNav from '../components/BottomNav';

function getBadgeClass(status: string) {
  const map: Record<string, string> = {
    Pending: 'badge-pending', Approved: 'badge-approved',
    Denied: 'badge-denied', Completed: 'badge-resolved', Expired: 'badge-closed',
  };
  return map[status] || 'badge-general';
}

export default function Visitors() {
  const { user } = useAuth();
  const [visitors, setVisitors] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('Pending');
  const [qrModal, setQrModal] = useState<{ open: boolean; visitor: any }>({ open: false, visitor: null });
  const [addModal, setAddModal] = useState(false);
  const [form, setForm] = useState({
    visitor_name: '', visitor_phone: '', visitor_vehicle: '',
    purpose: '', expected_arrival: '', is_pre_approved: false,
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => { 
    fetchVisitors(); 
    api.get('/system/settings').then(res => setSettings(res.data)).catch(() => {});
  }, [activeTab]);

  const fetchVisitors = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (activeTab !== 'All') params.status = activeTab;
      const res = await api.get('/visitors', { params });
      setVisitors(res.data);
    } catch { /* ignore */ } finally { setLoading(false); }
  };

  const handleAction = async (id: string, action: 'approve' | 'deny') => {
    try {
      await api.put(`/visitors/${id}/action`, { action });
      message.success(`Visitor ${action}d`);
      fetchVisitors();
    } catch { message.error('Action failed'); }
  };

  const handleGenerateQR = async (visitor: any) => {
    try {
      const res = await api.post(`/visitors/${visitor.id}/qr-pass`);
      setQrModal({ open: true, visitor: { ...visitor, qr_token: res.data.qr_token, otp_code: res.data.otp_code } });
    } catch { message.error('Failed to generate QR'); }
  };

  const handleAddVisitor = async () => {
    if (!form.visitor_name.trim()) { message.error('Visitor name required'); return; }
    setSubmitting(true);
    try {
      const res = await api.post('/visitors', form);
      message.success('Visitor registered!');
      setAddModal(false);
      setForm({ visitor_name: '', visitor_phone: '', visitor_vehicle: '', purpose: '', expected_arrival: '', is_pre_approved: false });
      fetchVisitors();
      if (res.data.qr_token) {
        setTimeout(() => setQrModal({ open: true, visitor: { ...form, qr_token: res.data.qr_token, otp_code: res.data.otp_code } }), 500);
      }
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed');
    } finally { setSubmitting(false); }
  };

  const tabs = ['Pending', 'Approved', 'All'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <TopBar title="Visitor Management" showBack />
      <div className="page-content">

        <div className="page-header">
          <div className="page-title">🚪 Visitor Management</div>
          <div className="page-subtitle">Manage gate access for your flat</div>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
          {tabs.map(tab => (
            <div key={tab} onClick={() => setActiveTab(tab)} style={{
              padding: '8px 20px', borderRadius: 'var(--radius-full)', cursor: 'pointer',
              fontSize: '0.85rem', fontWeight: 600,
              background: activeTab === tab ? 'var(--brand-teal-dim)' : 'var(--bg-card)',
              color: activeTab === tab ? 'var(--brand-teal)' : 'var(--text-muted)',
              border: `1px solid ${activeTab === tab ? 'var(--brand-teal)' : 'var(--border-subtle)'}`,
            }}>{tab}</div>
          ))}
        </div>

        {settings && !settings.enable_visitors && (
          <div style={{
            background: 'var(--status-danger-dim)', border: '1px solid var(--status-danger)',
            borderRadius: 'var(--radius-lg)', padding: '12px 16px', marginBottom: 20, color: 'var(--status-danger)',
            fontWeight: 600, fontSize: '0.875rem'
          }}>
            🚫 Visitor pass registration is currently disabled by the administration.
          </div>
        )}

        {/* Add Visitor */}
        <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
          <button 
            className="btn-primary" 
            style={{ flex: 1, opacity: settings && !settings.enable_visitors ? 0.5 : 1 }} 
            onClick={() => setAddModal(true)}
            disabled={settings && !settings.enable_visitors}
          >
            + Pre-Register Visitor
          </button>
          <button 
            className="btn-secondary" 
            style={{ opacity: settings && !settings.enable_visitors ? 0.5 : 1 }}
            onClick={() => setAddModal(true)}
            disabled={settings && !settings.enable_visitors}
          >
            🎟️ QR Pass
          </button>
        </div>

        {/* Visitor List */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}><Spin size="large" /></div>
        ) : visitors.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">🚪</div>
            <div className="empty-title">No {activeTab.toLowerCase()} visitors</div>
            <div className="empty-desc">Pre-register visitors or await gate notifications</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {visitors.map(v => (
              <div key={v.id} className="visitor-card animate-in">
                <div className="flex items-center gap-12" style={{ marginBottom: 14 }}>
                  <div className="visitor-avatar">{v.visitor_name?.charAt(0).toUpperCase()}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '1rem' }}>{v.visitor_name}</div>
                    {v.visitor_phone && <div className="text-xs text-muted">📱 {v.visitor_phone}</div>}
                    {v.purpose && <div className="text-xs text-muted">🏷️ {v.purpose}</div>}
                    {v.visitor_vehicle && <div className="text-xs text-muted">🚗 {v.visitor_vehicle}</div>}
                    {v.expected_arrival && (
                      <div className="text-xs text-muted">
                        🕒 {new Date(v.expected_arrival).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </div>
                    )}
                  </div>
                  <span className={`badge ${getBadgeClass(v.status)}`}>{v.status}</span>
                </div>

                {/* Actions */}
                {v.status === 'Pending' && (
                  <div style={{ display: 'flex', gap: 10, marginBottom: 10 }}>
                    <button className="visitor-action-btn btn-allow" onClick={() => handleAction(v.id, 'approve')}>
                      ✅ Allow Entry
                    </button>
                    <button className="visitor-action-btn btn-deny" onClick={() => handleAction(v.id, 'deny')}>
                      ❌ Deny
                    </button>
                  </div>
                )}

                {v.status === 'Approved' && (
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button className="btn-secondary" style={{ flex: 1, padding: '8px' }}
                      onClick={() => handleGenerateQR(v)}>
                      📱 View QR Pass
                    </button>
                  </div>
                )}

                <div className="text-xs text-muted" style={{ marginTop: 8 }}>
                  Registered: {new Date(v.created_at).toLocaleDateString('en-IN')}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Visitor Modal */}
      <Modal
        open={addModal}
        title="Pre-Register Visitor"
        onCancel={() => setAddModal(false)}
        onOk={handleAddVisitor}
        okText={submitting ? 'Adding...' : '✅ Register & Generate Pass'}
        confirmLoading={submitting}
        style={{ top: '5%' }}
        width={500}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 16 }}>
          <div>
            <label className="form-label">Visitor Name *</label>
            <input className="form-input" style={{ marginTop: 6 }} placeholder="Full name" value={form.visitor_name}
              onChange={e => setForm(f => ({ ...f, visitor_name: e.target.value }))} />
          </div>
          <div>
            <label className="form-label">Phone Number</label>
            <input className="form-input" style={{ marginTop: 6 }} placeholder="+91 98765 43210" value={form.visitor_phone}
              onChange={e => setForm(f => ({ ...f, visitor_phone: e.target.value }))} />
          </div>
          <div>
            <label className="form-label">Vehicle Number</label>
            <input className="form-input" style={{ marginTop: 6 }} placeholder="KA-01-AB-1234" value={form.visitor_vehicle}
              onChange={e => setForm(f => ({ ...f, visitor_vehicle: e.target.value }))} />
          </div>
          <div>
            <label className="form-label">Purpose of Visit</label>
            <input className="form-input" style={{ marginTop: 6 }} placeholder="e.g., Delivery, Guest, Service" value={form.purpose}
              onChange={e => setForm(f => ({ ...f, purpose: e.target.value }))} />
          </div>
          <div>
            <label className="form-label">Expected Arrival</label>
            <input type="datetime-local" className="form-input" style={{ marginTop: 6 }} value={form.expected_arrival}
              onChange={e => setForm(f => ({ ...f, expected_arrival: e.target.value }))} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)' }}>
            <input type="checkbox" id="preapprove" checked={form.is_pre_approved}
              onChange={e => setForm(f => ({ ...f, is_pre_approved: e.target.checked }))}
              style={{ width: 18, height: 18, cursor: 'pointer' }} />
            <label htmlFor="preapprove" style={{ cursor: 'pointer', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              Pre-approve (visitor won't need confirmation at gate)
            </label>
          </div>
        </div>
      </Modal>

      {/* QR Pass Modal */}
      <Modal
        open={qrModal.open}
        title="🎟️ Gate Pass"
        onCancel={() => setQrModal({ open: false, visitor: null })}
        footer={null}
        style={{ top: '5%' }}
        width={380}
      >
        {qrModal.visitor && (
          <div className="qr-modal-content">
            <div style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>
              {qrModal.visitor.visitor_name}
            </div>
            <div className="text-sm text-muted" style={{ marginBottom: 4 }}>{qrModal.visitor.purpose || 'Guest'}</div>

            <div className="qr-wrapper">
              <QRCodeSVG
                value={JSON.stringify({ token: qrModal.visitor.qr_token, otp: qrModal.visitor.otp_code, name: qrModal.visitor.visitor_name })}
                size={200}
                level="H"
              />
            </div>

            <div className="text-sm text-muted" style={{ marginBottom: 8 }}>One-Time Password</div>
            <div className="otp-display">{qrModal.visitor.otp_code}</div>

            <div className="text-xs text-muted" style={{ marginTop: 16 }}>
              Share this QR code or OTP with your visitor.<br />Security guard will scan at the gate.
            </div>
          </div>
        )}
      </Modal>

      <BottomNav />
    </div>
  );
}
