import React, { useEffect, useState } from 'react';
import { message, Modal, Spin, Switch } from 'antd';
import { api } from '../api/client';
import TopBar from '../components/TopBar';
import BottomNav from '../components/BottomNav';
import { useAuth } from '../context/AuthContext';

const AMENITY_CONFIG: Record<string, { icon: string; gradient: string; desc: string }> = {
  'Swimming Pool': { icon: '🏊', gradient: 'linear-gradient(135deg,#06B6D4,#0284C7)', desc: 'Olympic-size pool with lanes' },
  'Gym': { icon: '🏋️', gradient: 'linear-gradient(135deg,#6366F1,#8B5CF6)', desc: 'Fully equipped fitness center' },
  'Tennis Court': { icon: '🎾', gradient: 'linear-gradient(135deg,#F59E0B,#D97706)', desc: 'Professional clay courts' },
  'Clubhouse': { icon: '🏛️', gradient: 'linear-gradient(135deg,#10B981,#059669)', desc: 'Multi-purpose event space' },
  'Badminton Court': { icon: '🏸', gradient: 'linear-gradient(135deg,#EC4899,#BE185D)', desc: 'Synthetic flooring courts' },
  'Party Hall': { icon: '🎉', gradient: 'linear-gradient(135deg,#A855F7,#7C3AED)', desc: 'Premium banquet hall' },
};

function getAvailabilityChip(avail: string) {
  if (avail === 'Available') return <span className="availability-chip chip-available">● Available</span>;
  if (avail === 'Busy') return <span className="availability-chip chip-busy">● Busy</span>;
  if (avail === 'Full') return <span className="availability-chip chip-full">● Full</span>;
  if (avail === 'Disabled') return <span className="availability-chip chip-maintenance" style={{ background: '#4b5563', color: '#f3f4f6' }}>● Disabled</span>;
  return <span className="availability-chip chip-maintenance">⚙ Maintenance</span>;
}

export default function Amenities() {
  const { user, flat } = useAuth();
  const [amenities, setAmenities] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'facilities' | 'bookings'>('facilities');
  const [bookModal, setBookModal] = useState<{ open: boolean; amenity: any }>({ open: false, amenity: null });
  const [form, setForm] = useState({ booking_date: '', start_time: '06:00', end_time: '08:00', attendees: 1, notes: '' });
  const [booking, setBooking] = useState(false);

  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';

  const handleToggleStatus = async (amenityId: string, checked: boolean) => {
    try {
      const newStatus = checked ? 'Available' : 'Disabled';
      await api.put(`/amenities/${amenityId}`, { status: newStatus });
      message.success('Amenity status updated successfully');
      fetchData();
    } catch {
      message.error('Failed to update amenity status');
    }
  };

  useEffect(() => { 
    fetchData(); 
    api.get('/system/settings').then(res => setSettings(res.data)).catch(() => {});
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [aRes, bRes] = await Promise.all([api.get('/amenities'), api.get('/amenities/bookings/mine')]);
      setAmenities(aRes.data);
      setBookings(bRes.data);
    } catch { /* ignore */ } finally { setLoading(false); }
  };

  const handleBook = async () => {
    if (!bookModal.amenity) return;
    if (!form.booking_date) { message.error('Select a date'); return; }
    setBooking(true);
    try {
      await api.post('/amenities/book', { amenity_id: bookModal.amenity.id, ...form });
      message.success('🎉 Booking confirmed!');
      setBookModal({ open: false, amenity: null });
      setForm({ booking_date: '', start_time: '06:00', end_time: '08:00', attendees: 1, notes: '' });
      fetchData();
      setActiveTab('bookings');
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Booking failed');
    } finally { setBooking(false); }
  };

  const handleCancel = async (bookingId: string) => {
    try {
      await api.delete(`/amenities/bookings/${bookingId}`);
      message.success('Booking cancelled');
      fetchData();
    } catch { message.error('Failed to cancel'); }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <TopBar title="Amenities" showBack />
      <div className="page-content">

        <div className="page-header">
          <div className="page-title">🏊 Amenities</div>
          <div className="page-subtitle">Book society facilities</div>
        </div>

        {settings && !settings.enable_amenities && (
          <div style={{
            background: 'var(--status-danger-dim)', border: '1px solid var(--status-danger)',
            borderRadius: 'var(--radius-lg)', padding: '12px 16px', marginBottom: 20, color: 'var(--status-danger)',
            fontWeight: 600, fontSize: '0.875rem'
          }}>
            🚫 Amenity booking is currently disabled by the administration.
          </div>
        )}

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
          {(['facilities', 'bookings'] as const).map(tab => (
            <div key={tab} onClick={() => setActiveTab(tab)} style={{
              padding: '8px 24px', borderRadius: 'var(--radius-full)', cursor: 'pointer',
              fontSize: '0.85rem', fontWeight: 600,
              background: activeTab === tab ? 'var(--brand-teal-dim)' : 'var(--bg-card)',
              color: activeTab === tab ? 'var(--brand-teal)' : 'var(--text-muted)',
              border: `1px solid ${activeTab === tab ? 'var(--brand-teal)' : 'var(--border-subtle)'}`,
            }}>{tab === 'facilities' ? '🏋️ Facilities' : '📅 My Bookings'}</div>
          ))}
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}><Spin size="large" /></div>
        ) : activeTab === 'facilities' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
            {amenities.filter(a => isAdmin || a.status !== 'Disabled').map(a => {
              const cfg = AMENITY_CONFIG[a.name] || { icon: '🏟️', gradient: 'var(--gradient-brand)', desc: '' };
              return (
                <div key={a.id} className="amenity-card animate-in"
                  style={{ opacity: (settings && !settings.enable_amenities) || a.status === 'Disabled' ? 0.6 : 1 }}
                  onClick={() => {
                    if (settings && !settings.enable_amenities) {
                      message.warning('Amenity bookings are currently disabled by the administration.');
                      return;
                    }
                    if (a.availability !== 'Full' && a.availability !== 'Maintenance' && a.availability !== 'Disabled') {
                      setBookModal({ open: true, amenity: a });
                    } else {
                      message.warning('This facility is not available right now');
                    }
                  }}>
                  <div className="amenity-image" style={{ background: cfg.gradient }}>
                    <span style={{ fontSize: '3rem' }}>{cfg.icon}</span>
                  </div>
                  <div className="amenity-body">
                    <div className="amenity-title">{a.name}</div>
                    <div className="amenity-meta" style={{ marginBottom: 10 }}>{cfg.desc}</div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      {getAvailabilityChip(a.availability)}
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        {a.open_time}–{a.close_time}
                      </div>
                    </div>
                    {a.hourly_rate > 0 && (
                      <div className="text-xs text-muted" style={{ marginTop: 6 }}>₹{a.hourly_rate}/hr</div>
                    )}
                    {isAdmin && (
                      <div style={{ marginTop: 12, borderTop: '1px solid var(--border-subtle)', paddingTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }} onClick={e => e.stopPropagation()}>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Status Enabled</span>
                        <Switch 
                          checked={a.status !== 'Disabled'} 
                          onChange={(checked) => handleToggleStatus(a.id, checked)}
                          size="small"
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {bookings.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">📅</div>
                <div className="empty-title">No bookings yet</div>
                <div className="empty-desc">Book a facility to see it here</div>
              </div>
            ) : bookings.map(b => (
              <div key={b.id} className="glass-card animate-in" style={{ padding: '16px 20px' }}>
                <div className="flex items-center justify-between" style={{ marginBottom: 10 }}>
                  <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '1rem' }}>
                    {AMENITY_CONFIG[b.amenity_name]?.icon || '🏟️'} {b.amenity_name}
                  </div>
                  <span className={`badge ${b.status === 'Confirmed' ? 'badge-confirmed' : b.status === 'Cancelled' ? 'badge-cancelled' : 'badge-pending'}`}>
                    {b.status}
                  </span>
                </div>
                <div className="text-sm text-secondary" style={{ marginBottom: 4 }}>
                  📅 {b.booking_date} · ⏰ {b.start_time} – {b.end_time}
                </div>
                <div className="text-sm text-muted">👥 {b.attendees} {b.attendees === 1 ? 'person' : 'people'}</div>
                {b.status === 'Confirmed' && (
                  <button className="btn-danger" style={{ marginTop: 12, width: '100%', padding: '8px' }}
                    onClick={() => handleCancel(b.id)}>
                    Cancel Booking
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Booking Modal */}
      <Modal
        open={bookModal.open}
        title={`Book ${bookModal.amenity?.name}`}
        onCancel={() => setBookModal({ open: false, amenity: null })}
        onOk={handleBook}
        okText={booking ? 'Confirming...' : '✅ Confirm Booking'}
        confirmLoading={booking}
        style={{ top: '5%' }}
        width={460}
      >
        {bookModal.amenity && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 16 }}>
            <div style={{ background: AMENITY_CONFIG[bookModal.amenity.name]?.gradient || 'var(--gradient-brand)', padding: '16px', borderRadius: 'var(--radius-lg)', textAlign: 'center' }}>
              <div style={{ fontSize: '2rem' }}>{AMENITY_CONFIG[bookModal.amenity.name]?.icon}</div>
              <div style={{ color: 'white', fontWeight: 700, marginTop: 4 }}>{bookModal.amenity.name}</div>
              <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.8rem' }}>
                Open: {bookModal.amenity.open_time} – {bookModal.amenity.close_time} · Capacity: {bookModal.amenity.capacity}
              </div>
            </div>
            <div>
              <label className="form-label">Date *</label>
              <input type="date" className="form-input" style={{ marginTop: 6 }}
                min={new Date().toISOString().split('T')[0]}
                value={form.booking_date}
                onChange={e => setForm(f => ({ ...f, booking_date: e.target.value }))} />
            </div>
            <div className="grid-2">
              <div>
                <label className="form-label">Start Time</label>
                <input type="time" className="form-input" style={{ marginTop: 6 }}
                  value={form.start_time} onChange={e => setForm(f => ({ ...f, start_time: e.target.value }))} />
              </div>
              <div>
                <label className="form-label">End Time</label>
                <input type="time" className="form-input" style={{ marginTop: 6 }}
                  value={form.end_time} onChange={e => setForm(f => ({ ...f, end_time: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="form-label">Number of Attendees</label>
              <input type="number" className="form-input" style={{ marginTop: 6 }}
                min={1} max={bookModal.amenity.capacity}
                value={form.attendees}
                onChange={e => setForm(f => ({ ...f, attendees: parseInt(e.target.value) || 1 }))} />
            </div>
            <div>
              <label className="form-label">Notes (Optional)</label>
              <textarea className="form-textarea" style={{ marginTop: 6, minHeight: 70 }}
                placeholder="Special requirements, setup needed..."
                value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
        )}
      </Modal>

      <BottomNav />
    </div>
  );
}
