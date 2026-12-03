import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider, theme, Spin, message } from 'antd';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useAppTheme } from './context/ThemeContext';

// Pages
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Tickets from './pages/Tickets';
import RaiseTicket from './pages/RaiseTicket';
import Visitors from './pages/Visitors';
import Payments from './pages/Payments';
import Amenities from './pages/Amenities';
import Notices from './pages/Notices';
import Profile from './pages/Profile';
import Finances from './pages/Finances';
import Documents from './pages/Documents';

// Admin
import AdminDashboard from './pages/admin/AdminDashboard';
import OwnerManagement from './pages/admin/OwnerManagement';
import ExpenseManager from './pages/admin/ExpenseManager';
import UserManagement from './pages/admin/UserManagement';
import YearlyStatement from './pages/admin/YearlyStatement';

// Legacy / Water (redirect to admin water)
import WaterDashboard from './components/WaterDashboard';
import AdminLayout from './components/AdminLayout';

// Setup
import Setup from './components/Setup';

import { api } from './api/client';

// ─── Protected Route ─────────────────────────────────────────────────────────

function ProtectedRoute({ children, adminOnly = false }: { children: React.ReactNode; adminOnly?: boolean }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  if (isLoading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: 'var(--bg-base)' }}>
      <Spin size="large" />
    </div>
  );
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (adminOnly && !['SUPER_ADMIN', 'ADMIN', 'TECHNICIAN', 'SECURITY', 'TREASURER', 'AUDITOR'].includes(user?.role || '')) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

// ─── Admin Ticket/Visitor Wrappers ─────────────────────────────────────────────

function AdminTickets() {
  return (
    <AdminLayout title="All Tickets">
      <Tickets />
    </AdminLayout>
  );
}

function AdminVisitors() {
  return (
    <AdminLayout title="Visitor Logs">
      <Visitors />
    </AdminLayout>
  );
}

function AdminPayments() {
  return (
    <AdminLayout title="All Payments">
      <Payments />
    </AdminLayout>
  );
}

function AdminNotices() {
  return (
    <AdminLayout title="Notices">
      <Notices />
    </AdminLayout>
  );
}

function AdminWater() {
  return (
    <AdminLayout title="Water Management">
      <WaterDashboard />
    </AdminLayout>
  );
}

// ─── System Init Check ────────────────────────────────────────────────────────

function AppRoutes() {
  const { isAuthenticated, isLoading } = useAuth();
  const [initialized, setInitialized] = useState<boolean | null>(null);

  useEffect(() => {
    api.get('/system/status').then(r => setInitialized(r.data.initialized)).catch(() => setInitialized(false));
  }, []);

  if (initialized === null || isLoading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', height: '100vh', background: 'var(--bg-base)', gap: 16 }}>
        <div style={{ fontSize: '3rem' }}>🏢</div>
        <Spin size="large" />
        <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Loading ApartConnect…</div>
      </div>
    );
  }

  const currentPath = window.location.pathname;
  if (!initialized && currentPath !== '/login' && currentPath !== '/setup') {
    return <Navigate to="/login" replace />;
  }

  return (
    <Routes>
      {/* Setup */}
      <Route path="/setup" element={<Setup onComplete={() => setInitialized(true)} />} />

      {/* Auth */}
      <Route path="/login" element={<Login />} />

      {/* Resident Routes */}
      <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="/tickets" element={<ProtectedRoute><Tickets /></ProtectedRoute>} />
      <Route path="/raise-ticket" element={<ProtectedRoute><RaiseTicket /></ProtectedRoute>} />
      <Route path="/visitors" element={<ProtectedRoute><Visitors /></ProtectedRoute>} />
      <Route path="/payments" element={<ProtectedRoute><Payments /></ProtectedRoute>} />
      <Route path="/amenities" element={<ProtectedRoute><Amenities /></ProtectedRoute>} />
      <Route path="/notices" element={<ProtectedRoute><Notices /></ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
      <Route path="/water" element={<ProtectedRoute><AdminWater /></ProtectedRoute>} />
      <Route path="/finances" element={<ProtectedRoute><Finances /></ProtectedRoute>} />
      <Route path="/documents" element={<ProtectedRoute><Documents /></ProtectedRoute>} />

      {/* Admin Routes */}
      <Route path="/admin" element={<ProtectedRoute adminOnly><AdminDashboard /></ProtectedRoute>} />
      <Route path="/admin/owners" element={<ProtectedRoute adminOnly><OwnerManagement /></ProtectedRoute>} />
      <Route path="/admin/expenses" element={<ProtectedRoute adminOnly><ExpenseManager /></ProtectedRoute>} />
      <Route path="/admin/yearly" element={<ProtectedRoute adminOnly><YearlyStatement /></ProtectedRoute>} />
      <Route path="/admin/tickets" element={<ProtectedRoute adminOnly><Tickets /></ProtectedRoute>} />
      <Route path="/admin/visitors" element={<ProtectedRoute adminOnly><Visitors /></ProtectedRoute>} />
      <Route path="/admin/payments" element={<ProtectedRoute adminOnly><Payments /></ProtectedRoute>} />
      <Route path="/admin/notices" element={<ProtectedRoute adminOnly><Notices /></ProtectedRoute>} />
      <Route path="/admin/water" element={<ProtectedRoute adminOnly><AdminWater /></ProtectedRoute>} />
      <Route path="/admin/users" element={<ProtectedRoute adminOnly><UserManagement /></ProtectedRoute>} />
      <Route path="/admin/amenities" element={<ProtectedRoute adminOnly><Amenities /></ProtectedRoute>} />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function AppContent() {
  const { currentConfig } = useAppTheme();
  return (
    <ConfigProvider
      theme={{
        algorithm: currentConfig.algorithm,
        token: currentConfig.token,
      }}
    >
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ConfigProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}
