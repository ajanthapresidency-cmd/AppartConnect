import React, { useEffect, useState } from 'react';
import { message, Modal, Spin } from 'antd';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import TopBar from '../components/TopBar';
import BottomNav from '../components/BottomNav';

const TAG_CONFIG: Record<string, { icon: string; badgeClass: string }> = {
  Official: { icon: '🏛️', badgeClass: 'badge-official' },
  Maintenance: { icon: '🔧', badgeClass: 'badge-inprogress' },
  Security: { icon: '🔒', badgeClass: 'badge-security' },
  Financial: { icon: '💰', badgeClass: 'badge-financial' },
  Event: { icon: '🎉', badgeClass: 'badge-event' },
  General: { icon: '📋', badgeClass: 'badge-general' },
};

export default function Notices() {
  const { user } = useAuth();
  const [notices, setNotices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [composeModal, setComposeModal] = useState(false);
  const [form, setForm] = useState({ title: '', content: '', tag: 'General', is_pinned: false, expires_at: '' });
  const [targetAudience, setTargetAudience] = useState<string>('ALL');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const isAdmin = ['SUPER_ADMIN', 'ADMIN'].includes(user?.role || '');

  useEffect(() => { fetchNotices(); }, []);

  const fetchNotices = async () => {
    setLoading(true);
    try {
      const res = await api.get('/notices');
      setNotices(res.data);
    } catch { /* ignore */ } finally { setLoading(false); }
  };

  const handlePost = async () => {
    if (!form.title.trim()) { message.error('Title required'); return; }
    if (!form.content.trim()) { message.error('Content required'); return; }
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', form.title);
      formData.append('content', form.content);
      formData.append('tag', form.tag);
      formData.append('is_pinned', form.is_pinned ? 'true' : 'false');
      formData.append('target_audience', targetAudience);
      if (form.expires_at) {
        formData.append('expires_at', form.expires_at);
      }
      if (selectedFile) {
        formData.append('file', selectedFile);
      }

      await api.post('/notices', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      message.success('📢 Notice posted!');
      setComposeModal(false);
      setForm({ title: '', content: '', tag: 'General', is_pinned: false, expires_at: '' });
      setTargetAudience('ALL');
      setSelectedFile(null);
      fetchNotices();
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed to post');
    } finally { setSubmitting(false); }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/notices/${id}`);
      message.success('Notice removed');
      fetchNotices();
    } catch { message.error('Failed to remove'); }
  };

  const getAudienceBadge = (aud: string) => {
    switch (aud) {
      case 'OWNERS': return <span className="badge" style={{ backgroundColor: 'rgba(99, 102, 241, 0.15)', color: '#818CF8' }}>🏠 Owners</span>;
      case 'TENANTS': return <span className="badge" style={{ backgroundColor: 'rgba(245, 158, 11, 0.15)', color: '#FBBF24' }}>🔑 Tenants</span>;
      case 'CORE_MEMBERS': return <span className="badge" style={{ backgroundColor: 'rgba(236, 72, 153, 0.15)', color: '#F472B6' }}>👔 Core Members</span>;
      default: return null;
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <TopBar title="Notices" showBack />
      <div className="page-content">

        <div className="flex items-center justify-between" style={{ marginBottom: 20 }}>
          <div>
            <div className="page-title">📢 Society Notices</div>
            <div className="page-subtitle">Announcements from management</div>
          </div>
          {isAdmin && (
            <button className="btn-primary" style={{ width: 'auto', padding: '10px 20px' }}
              onClick={() => setComposeModal(true)}>
              + Post
            </button>
          )}
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}><Spin size="large" /></div>
        ) : notices.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📢</div>
            <div className="empty-title">No notices yet</div>
            <div className="empty-desc">Society announcements will appear here</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {notices.map(n => {
              const cfg = TAG_CONFIG[n.tag] || TAG_CONFIG.General;
              const isExpanded = expandedId === n.id;
              return (
                <div key={n.id} className={`notice-card animate-in ${n.is_pinned ? 'pinned' : ''}`}
                  style={{ position: 'relative' }}>
                  {n.is_pinned && <div className="notice-pin-indicator" />}
                  <div style={{ paddingLeft: n.is_pinned ? 8 : 0 }}>
                    <div className="flex items-center justify-between" style={{ marginBottom: 10 }}>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <span className={`badge ${cfg.badgeClass}`}>{cfg.icon} {n.tag}</span>
                        {n.is_pinned && <span className="badge badge-urgent">📌 Pinned</span>}
                        {getAudienceBadge(n.target_audience)}
                      </div>
                      {isAdmin && (
                        <button className="btn-danger" style={{ padding: '4px 12px', fontSize: '0.75rem' }}
                          onClick={() => handleDelete(n.id)}>Remove</button>
                      )}
                    </div>

                    <div style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)', marginBottom: 8 }}>
                      {n.title}
                    </div>

                    <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.6 }}>
                      {isExpanded || n.content.length <= 150
                        ? n.content
                        : n.content.slice(0, 150) + '…'}
                    </div>

                    {n.content.length > 150 && (
                      <button
                        onClick={() => setExpandedId(isExpanded ? null : n.id)}
                        style={{ background: 'none', border: 'none', color: 'var(--brand-teal)', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600, marginTop: 6, padding: 0 }}>
                        {isExpanded ? 'Show less ↑' : 'Read more ↓'}
                      </button>
                    )}

                    {n.file_url && (
                      <div style={{ marginTop: 12, padding: '8px 12px', background: 'var(--bg-elevated)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: '1px solid var(--border-subtle)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, overflow: 'hidden' }}>
                          <span style={{ flexShrink: 0 }}>📎</span>
                          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{n.file_name || 'Attachment'}</span>
                        </div>
                        <a href={`${api.defaults.baseURL || 'http://localhost:8000'}${n.file_url}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.8rem', color: 'var(--brand-teal)', fontWeight: 600, textDecoration: 'none', marginLeft: 12, flexShrink: 0 }}>
                          Download ↓
                        </a>
                      </div>
                    )}

                    <div className="flex items-center justify-between" style={{ marginTop: 12 }}>
                      <div className="text-xs text-muted">
                        By {n.author_name} · {new Date(n.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </div>
                      {n.expires_at && (
                        <div className="text-xs" style={{ color: 'var(--status-warning)' }}>
                          Expires: {new Date(n.expires_at).toLocaleDateString('en-IN')}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Compose Notice Modal */}
      <Modal
        open={composeModal}
        title="📢 Post Society Notice"
        onCancel={() => setComposeModal(false)}
        onOk={handlePost}
        okText={submitting ? 'Posting...' : '📢 Post Notice'}
        confirmLoading={submitting}
        style={{ top: '5%' }}
        width={520}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 16 }}>
          <div>
            <label className="form-label">Title *</label>
            <input className="form-input" style={{ marginTop: 6 }} placeholder="Notice title" value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
          </div>
          <div>
            <label className="form-label">Content *</label>
            <textarea className="form-textarea" style={{ marginTop: 6 }} rows={5}
              placeholder="Write the full notice here..." value={form.content}
              onChange={e => setForm(f => ({ ...f, content: e.target.value }))} />
          </div>
          <div className="grid-2">
            <div>
              <label className="form-label">Tag</label>
              <select className="form-select" style={{ marginTop: 6 }} value={form.tag}
                onChange={e => setForm(f => ({ ...f, tag: e.target.value }))}>
                {Object.keys(TAG_CONFIG).map(t => <option key={t} value={t}>{TAG_CONFIG[t].icon} {t}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">Expires (optional)</label>
              <input type="date" className="form-input" style={{ marginTop: 6 }} value={form.expires_at}
                min={new Date().toISOString().split('T')[0]}
                onChange={e => setForm(f => ({ ...f, expires_at: e.target.value }))} />
            </div>
          </div>
          <div className="grid-2">
            <div>
              <label className="form-label">Target Audience</label>
              <select className="form-select" style={{ marginTop: 6 }} value={targetAudience}
                onChange={e => setTargetAudience(e.target.value)}>
                <option value="ALL">👥 All Residents</option>
                <option value="OWNERS">🏠 Owners Only</option>
                <option value="TENANTS">🔑 Tenants Only</option>
                <option value="CORE_MEMBERS">👔 Core Members Only</option>
              </select>
            </div>
            <div>
              <label className="form-label">Attachment (optional)</label>
              <input type="file" style={{ marginTop: 6, display: 'block', fontSize: '0.85rem' }}
                onChange={e => {
                  const files = e.target.files;
                  if (files && files.length > 0) {
                    setSelectedFile(files[0]);
                  } else {
                    setSelectedFile(null);
                  }
                }} />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)' }}>
            <input type="checkbox" id="pinnotice" checked={form.is_pinned}
              onChange={e => setForm(f => ({ ...f, is_pinned: e.target.checked }))}
              style={{ width: 18, height: 18, cursor: 'pointer' }} />
            <label htmlFor="pinnotice" style={{ cursor: 'pointer', color: 'var(--text-secondary)' }}>
              📌 Pin to top of notices board
            </label>
          </div>
        </div>
      </Modal>

      <BottomNav />
    </div>
  );
}
