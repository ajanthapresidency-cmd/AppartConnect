import React, { useState, useRef } from 'react';
import { message, Spin } from 'antd';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [otpPreview, setOtpPreview] = useState('');
  const [userName, setUserName] = useState('');
  const [initialized, setInitialized] = useState<boolean>(true);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const [otpMessage, setOtpMessage] = useState('');
  const [destination, setDestination] = useState('');

  React.useEffect(() => {
    api.get('/system/status').then(r => setInitialized(r.data.initialized)).catch(() => {});
  }, []);

  const handleRequestOtp = async () => {
    if (!phone.trim()) {
      message.error('Please enter your phone number or email');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/auth/request-otp', { phone_number: phone.trim() });
      setOtpPreview(res.data.otp_preview);
      setUserName(res.data.user_name || '');
      setOtpMessage(res.data.message || 'OTP sent!');
      setDestination(res.data.destination || phone);
      setStep('otp');
      message.success(res.data.message || 'OTP sent!');
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    if (value && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyOtp = async () => {
    const otpCode = otp.join('');
    if (otpCode.length !== 6) {
      message.error('Enter complete OTP');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/auth/verify-otp', { phone_number: phone.trim(), otp_code: otpCode });
      login(res.data.token, res.data.user, res.data.flat);
      message.success(`Welcome back${res.data.user?.full_name ? ', ' + res.data.user.full_name.split(' ')[0] : ''}!`);
      const role = res.data.user?.role;
      if (['SUPER_ADMIN', 'ADMIN', 'TECHNICIAN', 'SECURITY', 'TREASURER'].includes(role)) {
        navigate('/admin');
      } else {
        navigate('/');
      }
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-bg-glow" />
      <div className="login-bg-glow-2" />

      <div className="login-card fade-in">
        {/* Logo */}
        <div className="login-logo">
          <div className="login-logo-icon">🏢</div>
          <div className="login-logo-title">ApartConnect</div>
          <div className="login-logo-sub">Smart Apartment Management</div>
        </div>

        {!initialized && (
          <div style={{
            background: 'rgba(245, 158, 11, 0.15)', border: '1px solid rgba(245, 158, 11, 0.3)',
            borderRadius: 'var(--radius-md)', padding: '12px 16px', marginBottom: 20,
            textAlign: 'center', fontSize: '0.85rem', color: '#FBBF24'
          }}>
            <div style={{ fontWeight: 600 }}>🏢 System is not initialized yet.</div>
            <button className="btn-secondary" onClick={() => navigate('/setup')} style={{ marginTop: 10, width: '100%', padding: '8px 12px', fontSize: '0.8rem' }}>
              Setup Society & Admin →
            </button>
          </div>
        )}

        {step === 'phone' ? (
          <div className="slide-up">
            <div className="form-group">
              <label className="form-label">Phone or Email</label>
              <input
                className="form-input"
                type="text"
                placeholder="e.g. +919876543210 or admin@society.com"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleRequestOtp()}
              />
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 6 }}>
                Enter the registered phone or email associated with your flat
              </p>
            </div>
            <button className="btn-primary" onClick={handleRequestOtp} disabled={loading}>
              {loading ? <Spin size="small" /> : 'Send OTP'}
            </button>
          </div>
        ) : (
          <div className="slide-up">
            {userName && (
              <div style={{ textAlign: 'center', marginBottom: 20 }}>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  👋 Hello, {userName.split(' ')[0]}!
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--brand-teal)', marginTop: 4, fontWeight: 500 }}>
                  {otpMessage}
                </div>
              </div>
            )}

            {/* OTP Preview (dev only) */}
            {otpPreview && (
              <div style={{
                background: 'var(--brand-teal-dim)', border: '1px dashed var(--brand-teal)',
                borderRadius: 'var(--radius-md)', padding: '10px 16px', marginBottom: 16,
                textAlign: 'center', fontSize: '0.85rem', color: 'var(--brand-teal)'
              }}>
                🔑 Dev OTP: <strong style={{ letterSpacing: '0.2em' }}>{otpPreview}</strong>
              </div>
            )}

            <div className="otp-input-group">
              {otp.map((digit, i) => (
                <input
                  key={i}
                  ref={el => { otpRefs.current[i] = el; }}
                  className="otp-digit"
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={e => handleOtpChange(i, e.target.value)}
                  onKeyDown={e => handleOtpKeyDown(i, e)}
                />
              ))}
            </div>

            <button className="btn-primary" onClick={handleVerifyOtp} disabled={loading} style={{ marginTop: 8 }}>
              {loading ? <Spin size="small" /> : 'Verify & Login'}
            </button>

            <div style={{ textAlign: 'center', marginTop: 16 }}>
              <button className="btn-secondary" onClick={() => { setStep('phone'); setOtp(['', '', '', '', '', '']); }}>
                ← Change Number
              </button>
            </div>
          </div>
        )}

        <div style={{ marginTop: 32, paddingTop: 20, borderTop: '1px solid var(--border-subtle)', textAlign: 'center' }}>
          <p className="text-xs text-muted">
            By logging in, you agree to our Terms of Service.<br />
            Contact your society admin to register your number.
          </p>
        </div>
      </div>
    </div>
  );
}
