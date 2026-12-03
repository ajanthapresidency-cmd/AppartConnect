import React, { useState, useEffect } from 'react';
import { message, Spin } from 'antd';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import TopBar from '../components/TopBar';
import BottomNav from '../components/BottomNav';

const CATEGORIES = [
  { key: 'HVAC', label: 'HVAC', icon: '❄️', desc: 'Air Conditioning & Ventilation' },
  { key: 'Plumbing', label: 'Plumbing', icon: '🔩', desc: 'Pipes, Taps & Drainage' },
  { key: 'Electrical', label: 'Electrical', icon: '⚡', desc: 'Wiring, Switches & Lighting' },
  { key: 'Painting', label: 'Painting', icon: '🎨', desc: 'Interior & Exterior Paint' },
  { key: 'Carpentry', label: 'Carpentry', icon: '🪚', desc: 'Doors, Windows & Furniture' },
  { key: 'General', label: 'General', icon: '🔧', desc: 'General Maintenance' },
];

const PRIORITIES = [
  { key: 'Low', label: 'Low', icon: '🟢', desc: 'Can wait a few days' },
  { key: 'Medium', label: 'Medium', icon: '🟡', desc: 'Within 2–3 days' },
  { key: 'High', label: 'High', icon: '🔴', desc: 'Needs urgent attention' },
  { key: 'Urgent', label: 'Urgent', icon: '🚨', desc: 'Immediate action required' },
];

const TIME_SLOTS = ['Morning (8am–12pm)', 'Afternoon (12pm–4pm)', 'Evening (4pm–8pm)'];

export default function RaiseTicket() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [settings, setSettings] = useState<any>(null);

  useEffect(() => {
    api.get('/system/settings').then(res => setSettings(res.data)).catch(() => {});
  }, []);
  const [form, setForm] = useState({
    category: '',
    title: '',
    description: '',
    location: '',
    priority: 'Medium',
    preferred_date: '',
    preferred_time_slot: '',
    photo_url: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.category) e.category = 'Select a category';
    if (!form.title.trim()) e.title = 'Title is required';
    if (form.title.trim().length < 5) e.title = 'Title must be at least 5 characters';
    if (!form.description.trim()) e.description = 'Please describe the issue';
    return e;
  };

  const handleSubmit = async () => {
    const e = validate();
    if (Object.keys(e).length > 0) { setErrors(e); return; }
    setLoading(true);
    try {
      await api.post('/tickets', form);
      message.success('🎟️ Ticket raised successfully!');
      navigate('/tickets');
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed to raise ticket');
    } finally {
      setLoading(false);
    }
  };

  const set = (key: string, val: string) => {
    setForm(f => ({ ...f, [key]: val }));
    if (errors[key]) setErrors(e => ({ ...e, [key]: '' }));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <TopBar title="Raise Ticket" showBack />
      <div className="page-content">

        <div className="page-header">
          <div className="page-title">🔧 Raise Maintenance Ticket</div>
          <div className="page-subtitle">Describe your issue and we'll assign a technician</div>
        </div>

        {settings && !settings.enable_tickets && (
          <div style={{
            background: 'var(--status-danger-dim)', border: '1px solid var(--status-danger)',
            borderRadius: 'var(--radius-lg)', padding: '12px 16px', marginBottom: 20, color: 'var(--status-danger)',
            fontWeight: 600, fontSize: '0.875rem'
          }}>
            🚫 Helpdesk ticket submissions are currently disabled by the administration.
          </div>
        )}

        {/* Category Selector */}
        <div className="form-group">
          <label className="form-label">Category *</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
            {CATEGORIES.map(cat => (
              <div
                key={cat.key}
                onClick={() => set('category', cat.key)}
                style={{
                  padding: '12px 8px',
                  border: `2px solid ${form.category === cat.key ? 'var(--brand-teal)' : 'var(--border-subtle)'}`,
                  borderRadius: 'var(--radius-md)',
                  background: form.category === cat.key ? 'var(--brand-teal-dim)' : 'var(--bg-elevated)',
                  cursor: 'pointer', textAlign: 'center', transition: 'all 0.2s',
                }}
              >
                <div style={{ fontSize: '1.5rem', marginBottom: 4 }}>{cat.icon}</div>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: form.category === cat.key ? 'var(--brand-teal)' : 'var(--text-secondary)' }}>{cat.label}</div>
              </div>
            ))}
          </div>
          {errors.category && <div style={{ color: 'var(--status-danger)', fontSize: '0.8rem', marginTop: 4 }}>{errors.category}</div>}
        </div>

        {/* Title */}
        <div className="form-group">
          <label className="form-label">Issue Title *</label>
          <input
            className="form-input"
            placeholder="e.g., Water leaking from bathroom pipe"
            value={form.title}
            onChange={e => set('title', e.target.value)}
          />
          {errors.title && <div style={{ color: 'var(--status-danger)', fontSize: '0.8rem', marginTop: 4 }}>{errors.title}</div>}
        </div>

        {/* Description */}
        <div className="form-group">
          <label className="form-label">Description *</label>
          <textarea
            className="form-textarea"
            placeholder="Describe the problem in detail — when it started, how severe it is..."
            value={form.description}
            onChange={e => set('description', e.target.value)}
            rows={4}
          />
          {errors.description && <div style={{ color: 'var(--status-danger)', fontSize: '0.8rem', marginTop: 4 }}>{errors.description}</div>}
        </div>

        {/* Location */}
        <div className="form-group">
          <label className="form-label">Location</label>
          <input
            className="form-input"
            placeholder="e.g., Master Bedroom, Kitchen, Balcony"
            value={form.location}
            onChange={e => set('location', e.target.value)}
          />
        </div>

        {/* Priority */}
        <div className="form-group">
          <label className="form-label">Priority *</label>
          <div className="priority-group">
            {PRIORITIES.map(p => (
              <button
                key={p.key}
                className={`priority-btn ${form.priority === p.key ? `active-${p.key.toLowerCase()}` : ''}`}
                onClick={() => set('priority', p.key)}
                type="button"
              >
                {p.icon} {p.label}
              </button>
            ))}
          </div>
          <div className="text-xs text-muted" style={{ marginTop: 6 }}>
            {PRIORITIES.find(p => p.key === form.priority)?.desc}
          </div>
        </div>

        {/* Preferred Date */}
        <div className="grid-2">
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Preferred Date</label>
            <input
              className="form-input"
              type="date"
              value={form.preferred_date}
              min={new Date().toISOString().split('T')[0]}
              onChange={e => set('preferred_date', e.target.value)}
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Time Slot</label>
            <select className="form-select" value={form.preferred_time_slot} onChange={e => set('preferred_time_slot', e.target.value)}>
              <option value="">Any time</option>
              {TIME_SLOTS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>

        {/* Photo */}
        <div className="form-group" style={{ marginTop: 20 }}>
          <label className="form-label">Photo (Optional)</label>
          <div style={{
            border: '2px dashed var(--border-strong)', borderRadius: 'var(--radius-md)',
            padding: '24px', textAlign: 'center', background: 'var(--bg-elevated)',
            cursor: 'pointer', color: 'var(--text-muted)',
          }}>
            <div style={{ fontSize: '2rem', marginBottom: 8 }}>📷</div>
            <div className="text-sm">Click to attach a photo</div>
            <div className="text-xs text-muted" style={{ marginTop: 4 }}>JPG, PNG up to 5MB</div>
          </div>
        </div>

        {/* Submit */}
        <div style={{ marginTop: 24, display: 'flex', gap: 12 }}>
          <button className="btn-secondary" style={{ flex: 1 }} onClick={() => navigate(-1)}>
            Cancel
          </button>
          <button 
            className="btn-primary" 
            style={{ flex: 2, opacity: settings && !settings.enable_tickets ? 0.5 : 1 }} 
            onClick={handleSubmit} 
            disabled={loading || (settings && !settings.enable_tickets)}
          >
            {loading ? <Spin size="small" /> : '🎟️ Submit Ticket'}
          </button>
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
