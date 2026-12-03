import React, { useEffect, useState } from 'react';
import { Table, message, Spin, Modal, Form, Input, Select, DatePicker } from 'antd';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { api } from '../../api/client';
import AdminLayout from '../../components/AdminLayout';
import { useAuth } from '../../context/AuthContext';

const EXPENSE_CATEGORIES = ['Salary', 'Utilities', 'Repairs', 'AMC', 'Legal', 'Event', 'Water', 'Security', 'Housekeeping', 'Other'];

export default function ExpenseManager() {
  const { user } = useAuth();
  const [expenses, setExpenses] = useState<any[]>([]);
  const [yearlyData, setYearlyData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [addModal, setAddModal] = useState(false);
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState<'expenses' | 'yearly'>('expenses');
  const [year] = useState(new Date().getFullYear().toString());

  const canAdd = ['SUPER_ADMIN', 'ADMIN', 'TREASURER'].includes(user?.role || '');
  const canViewYearly = ['SUPER_ADMIN', 'ADMIN', 'TREASURER', 'AUDITOR', 'OWNER'].includes(user?.role || '');

  useEffect(() => {
    fetchExpenses();
    if (canViewYearly) fetchYearly();
  }, []);

  const fetchExpenses = async () => {
    setLoading(true);
    try {
      const res = await api.get('/expenses');
      setExpenses(res.data);
    } catch { /* ignore */ } finally { setLoading(false); }
  };

  const fetchYearly = async () => {
    try {
      const res = await api.get(`/expenses/yearly-statement?year=${year}`);
      setYearlyData(res.data);
    } catch { /* ignore */ }
  };

  const handleAdd = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);
      await api.post('/expenses', {
        ...values,
        expense_date: values.expense_date?.format('YYYY-MM-DD') || new Date().toISOString().split('T')[0],
        billing_month: values.billing_month || new Date().toISOString().slice(0, 7),
      });
      message.success('Expense recorded!');
      setAddModal(false);
      form.resetFields();
      fetchExpenses();
      fetchYearly();
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed to add expense');
    } finally { setSubmitting(false); }
  };

  // Prepare monthly chart data
  const monthlyChartData = yearlyData ? Object.entries(yearlyData.by_month).map(([month, data]: [string, any]) => ({
    month: month.slice(5), // MM
    income: data.income,
    expenses: data.expenses,
    surplus: data.surplus,
  })) : [];

  const columns = [
    { title: 'Date', dataIndex: 'expense_date', key: 'date', width: 110,
      render: (v: string) => new Date(v).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) },
    { title: 'Category', dataIndex: 'category', key: 'cat', width: 120,
      render: (v: string) => <span className={`badge badge-${v === 'Salary' ? 'assigned' : v === 'Utilities' ? 'open' : 'general'}`}>{v}</span> },
    { title: 'Description', dataIndex: 'description', key: 'desc' },
    { title: 'Vendor', dataIndex: 'vendor', key: 'vendor', render: (v: string) => v || '-' },
    { title: 'Amount', dataIndex: 'amount', key: 'amount', align: 'right' as const, width: 110,
      render: (v: number) => <strong style={{ color: 'var(--status-danger)' }}>₹{v.toLocaleString('en-IN')}</strong> },
    { title: 'Added By', dataIndex: 'added_by', key: 'by', width: 120,
      render: (v: string) => <span className="text-xs text-muted">{v}</span> },
    { title: 'Invoice', dataIndex: 'invoice_number', key: 'invoice', render: (v: string) => v || '-', width: 100 },
  ];

  return (
    <AdminLayout title="Expense Management">
      <div className="flex items-center justify-between" style={{ marginBottom: 24 }}>
        <div>
          <div className="page-title">💰 Expenses & Financial Reports</div>
          <div className="page-subtitle">Track society expenses and view yearly financial statements</div>
        </div>
        {canAdd && (
          <button className="btn-primary" style={{ width: 'auto', padding: '10px 24px' }} onClick={() => setAddModal(true)}>
            + Add Expense
          </button>
        )}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
        {[{ key: 'expenses', label: '📋 Expense Log' }, { key: 'yearly', label: '📈 Yearly Statement' }].map(tab => (
          <div key={tab.key} onClick={() => setActiveTab(tab.key as any)} style={{
            padding: '8px 24px', borderRadius: 'var(--radius-full)', cursor: 'pointer',
            fontSize: '0.875rem', fontWeight: 600,
            background: activeTab === tab.key ? 'var(--brand-teal-dim)' : 'var(--bg-card)',
            color: activeTab === tab.key ? 'var(--brand-teal)' : 'var(--text-muted)',
            border: `1px solid ${activeTab === tab.key ? 'var(--brand-teal)' : 'var(--border-subtle)'}`,
          }}>{tab.label}</div>
        ))}
      </div>

      {loading ? <Spin size="large" /> : activeTab === 'expenses' ? (
        <>
          {/* Summary */}
          <div className="grid-3" style={{ marginBottom: 20 }}>
            {[
              { label: 'Total Expenses', value: `₹${expenses.reduce((s, e) => s + e.amount, 0).toLocaleString('en-IN')}`, color: 'var(--status-danger)' },
              { label: 'This Month', value: `₹${expenses.filter(e => e.billing_month === new Date().toISOString().slice(0, 7)).reduce((s, e) => s + e.amount, 0).toLocaleString('en-IN')}`, color: 'var(--status-warning)' },
              { label: 'Total Records', value: expenses.length, color: 'var(--brand-teal)' },
            ].map(s => (
              <div key={s.label} className="glass-card" style={{ padding: '16px 20px' }}>
                <div className="text-xs text-muted" style={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>{s.label}</div>
                <div style={{ fontSize: '1.6rem', fontWeight: 800, color: s.color, marginTop: 4 }}>{s.value}</div>
              </div>
            ))}
          </div>
          <Table dataSource={expenses} columns={columns} rowKey="id" pagination={{ pageSize: 15 }} scroll={{ x: 800 }} size="small" />
        </>
      ) : canViewYearly && yearlyData ? (
        <>
          {/* Year Summary */}
          <div className="grid-3" style={{ marginBottom: 24 }}>
            {[
              { label: 'Total Income', value: `₹${yearlyData.total_income.toLocaleString('en-IN')}`, color: 'var(--status-success)' },
              { label: 'Total Expenses', value: `₹${yearlyData.total_expenses.toLocaleString('en-IN')}`, color: 'var(--status-danger)' },
              { label: 'Net Surplus', value: `₹${yearlyData.surplus.toLocaleString('en-IN')}`, color: yearlyData.surplus >= 0 ? 'var(--status-success)' : 'var(--status-danger)' },
            ].map(s => (
              <div key={s.label} className="glass-card" style={{ padding: '20px' }}>
                <div className="text-xs text-muted" style={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>{s.label}</div>
                <div style={{ fontSize: '1.6rem', fontWeight: 800, color: s.color, marginTop: 4 }}>{s.value}</div>
              </div>
            ))}
          </div>

          {/* Monthly Chart */}
          <div className="glass-card" style={{ padding: 20, marginBottom: 24 }}>
            <div className="section-title" style={{ marginBottom: 16 }}>📊 Monthly Income vs Expenses — {year}</div>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={monthlyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                <XAxis dataKey="month" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickFormatter={v => `₹${(v / 1000).toFixed(0)}K`} />
                <Tooltip contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-strong)', borderRadius: 8 }} formatter={(v: any, name: any) => [`₹${v.toLocaleString('en-IN')}`, name]} />
                <Bar dataKey="income" name="Income" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#EF4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Category Breakdown */}
          <div className="glass-card" style={{ padding: 20 }}>
            <div className="section-title" style={{ marginBottom: 16 }}>📂 Expense Categories</div>
            {Object.entries(yearlyData.by_category).sort(([, a], [, b]) => (b as number) - (a as number)).map(([cat, amount]) => {
              const pct = Math.round((amount as number) / yearlyData.total_expenses * 100) || 0;
              return (
                <div key={cat} style={{ marginBottom: 12 }}>
                  <div className="flex items-center justify-between" style={{ marginBottom: 4 }}>
                    <span className="text-sm" style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>{cat}</span>
                    <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>₹{(amount as number).toLocaleString('en-IN')} <span className="text-muted">({pct}%)</span></span>
                  </div>
                  <div style={{ height: 6, background: 'var(--bg-elevated)', borderRadius: 3, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${pct}%`, background: 'var(--gradient-brand)', borderRadius: 3 }} />
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="empty-state">
          <div className="empty-icon">📊</div>
          <div className="empty-title">No yearly data available</div>
        </div>
      )}

      {/* Add Expense Modal */}
      <Modal open={addModal} title="Add Expense" onCancel={() => setAddModal(false)} onOk={handleAdd}
        okText="Add Expense" confirmLoading={submitting} width={500} style={{ top: '5%' }}>
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <div className="grid-2">
            <Form.Item name="category" label="Category" rules={[{ required: true }]}>
              <Select placeholder="Select category" options={EXPENSE_CATEGORIES.map(c => ({ label: c, value: c }))} />
            </Form.Item>
            <Form.Item name="amount" label="Amount (₹)" rules={[{ required: true }]}>
              <Input type="number" placeholder="0.00" />
            </Form.Item>
          </div>
          <Form.Item name="description" label="Description" rules={[{ required: true }]}>
            <Input placeholder="Brief description of expense" />
          </Form.Item>
          <div className="grid-2">
            <Form.Item name="vendor" label="Vendor / Payee">
              <Input placeholder="Vendor name" />
            </Form.Item>
            <Form.Item name="invoice_number" label="Invoice Number">
              <Input placeholder="INV-001" />
            </Form.Item>
            <Form.Item name="expense_date" label="Expense Date" rules={[{ required: true }]}>
              <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
            </Form.Item>
            <Form.Item name="billing_month" label="Billing Month" initialValue={new Date().toISOString().slice(0, 7)}>
              <Input placeholder="YYYY-MM" />
            </Form.Item>
          </div>
        </Form>
      </Modal>
    </AdminLayout>
  );
}
