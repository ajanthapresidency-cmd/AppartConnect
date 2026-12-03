import React, { useEffect, useState } from 'react';
import { Card, DatePicker, Select, Spin, Typography, Row, Col, Space, message, Divider, Table } from 'antd';
import { WalletOutlined, DollarOutlined, SolutionOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { api } from '../api/client';
import TopBar from '../components/TopBar';
import BottomNav from '../components/BottomNav';

const { Title, Text } = Typography;

export default function Finances() {
  const [periodType, setPeriodType] = useState<'YEAR' | 'MONTH'>('YEAR');
  const [selectedMonth, setSelectedMonth] = useState<dayjs.Dayjs>(dayjs());
  const [selectedYear, setSelectedYear] = useState<string>('2025-2026');
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [settings, setSettings] = useState<any>(null);

  const getPeriodString = () => {
    return periodType === 'MONTH' ? selectedMonth.format('YYYY-MM') : selectedYear;
  };

  const fetchReport = async () => {
    setLoading(true);
    try {
      const [settingsRes, reportRes] = await Promise.all([
        api.get('/system/settings'),
        api.get(`/financial/report`, {
          params: { period: getPeriodString(), period_type: periodType }
        })
      ]);
      setSettings(settingsRes.data);
      setReport(reportRes.data);
    } catch {
      message.error('Failed to load financial data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [periodType, selectedMonth, selectedYear]);

  const formatCurrency = (val: number) => {
    return `₹${(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  if (settings && !settings.enable_finances) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
        <TopBar title="Society Finances" showBack />
        <div className="page-content" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
          <div style={{ textAlign: 'center', padding: 20 }}>
            <span style={{ fontSize: '3rem' }}>🚫</span>
            <Title level={4} style={{ marginTop: 16 }}>Access Restricted</Title>
            <Text type="secondary">Financial sheets and statement details are restricted by the administration.</Text>
          </div>
        </div>
        <BottomNav />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <TopBar title="Society Finances" showBack />
      <div className="page-content">

        {/* Period Selector Card */}
        <Card style={{ marginBottom: 20, borderRadius: 12 }}>
          <Space size="middle" wrap>
            <Text style={{ fontWeight: 600 }}>Period Level:</Text>
            <Select 
              value={periodType} 
              onChange={(val) => setPeriodType(val)} 
              style={{ width: 140 }}
            >
              <Select.Option value="YEAR">📅 Yearly</Select.Option>
              <Select.Option value="MONTH">🌙 Monthly</Select.Option>
            </Select>

            {periodType === 'MONTH' ? (
              <DatePicker 
                picker="month" 
                value={selectedMonth} 
                onChange={(val) => val && setSelectedMonth(val)}
                allowClear={false}
              />
            ) : (
              <Select 
                value={selectedYear} 
                onChange={(val) => setSelectedYear(val)} 
                style={{ width: 130 }}
              >
                <Select.Option value="2024-2025">2024 - 2025</Select.Option>
                <Select.Option value="2025-2026">2025 - 2026</Select.Option>
                <Select.Option value="2026-2027">2026 - 2027</Select.Option>
                <Select.Option value="2027-2028">2027 - 2028</Select.Option>
              </Select>
            )}
          </Space>
        </Card>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 50 }}><Spin size="large" /></div>
        ) : report ? (
          <Card 
            title={<span><SolutionOutlined /> Statement of Accounts ({report.period_type === 'YEAR' ? 'FY ' : ''}{report.period})</span>}
            style={{ borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
          >
            {/* 1. Collections & Income */}
            <div style={{ marginBottom: 20 }}>
              <Title level={5} style={{ color: '#00C6A2' }}><DollarOutlined /> I. Income & Collections</Title>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '8px 16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text>Maintenance Fees Collected</Text>
                  <Text strong>{formatCurrency(report.collections.maintenance)}</Text>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text>Water Charges Collected</Text>
                  <Text strong>{formatCurrency(report.collections.water)}</Text>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text>Parking Charges Collected</Text>
                  <Text strong>{formatCurrency(report.collections.parking)}</Text>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text>Clubhouse Bookings</Text>
                  <Text strong>{formatCurrency(report.collections.clubhouse)}</Text>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text>Other Fees & Penalty Collections</Text>
                  <Text strong>{formatCurrency(report.collections.other)}</Text>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text>Interest Earned on Balances</Text>
                  <Text strong style={{ color: '#00C6A2' }}>+{formatCurrency(report.assets.interest_earned)}</Text>
                </div>
                <Divider style={{ margin: '8px 0' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1rem', fontWeight: 700 }}>
                  <Text>Total Receipts (A)</Text>
                  <Text style={{ color: '#00C6A2' }}>{formatCurrency(report.collections.total + report.assets.interest_earned)}</Text>
                </div>
              </div>
            </div>

            {/* 2. Expenditures */}
            <div style={{ marginBottom: 20 }}>
              <Title level={5} style={{ color: '#EF4444' }}><DollarOutlined /> II. Expenditures (Outflows)</Title>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '8px 16px' }}>
                {Object.entries(report.expenses.breakdown).length === 0 ? (
                  <Text type="secondary" style={{ fontStyle: 'italic' }}>No expenses recorded in this period.</Text>
                ) : (
                  Object.entries(report.expenses.breakdown).map(([cat, amount]: any) => (
                    <div key={cat} style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Text style={{ textTransform: 'capitalize' }}>{cat.toLowerCase()} Expenses</Text>
                      <Text strong>{formatCurrency(amount)}</Text>
                    </div>
                  ))
                )}
                <Divider style={{ margin: '8px 0' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1rem', fontWeight: 700 }}>
                  <Text>Total Expenses (B)</Text>
                  <Text style={{ color: '#EF4444' }}>{formatCurrency(report.expenses.total)}</Text>
                </div>
              </div>
            </div>

            {/* Surplus/Deficit */}
            <div style={{ padding: '12px 16px', background: 'var(--bg-elevated)', borderRadius: 8, border: '1px solid var(--border-subtle)', marginBottom: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.05rem', fontWeight: 800 }}>
                <Text>Net surplus / deficit (A - B)</Text>
                <Text style={{ color: report.net_surplus >= 0 ? '#00C6A2' : '#EF4444' }}>
                  {formatCurrency(report.net_surplus)}
                </Text>
              </div>
            </div>

            {/* Balance Sheet / Closing Asset View */}
            <div>
              <Title level={5} style={{ color: '#6366F1' }}><WalletOutlined /> III. Capital & Cash Asset Summary</Title>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '8px 16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text>Cash on Hand</Text>
                  <Text strong>{formatCurrency(report.assets.cash_on_hand)}</Text>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text>Bank Balances</Text>
                  <Text strong>{formatCurrency(report.assets.bank_balance)}</Text>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text>Deposits & Long-term Bonds</Text>
                  <Text strong>{formatCurrency(report.assets.deposits_bonds)}</Text>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text>Corpus Reserve Fund Balance</Text>
                  <Text strong>{formatCurrency(report.assets.corpus_fund)}</Text>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text>Other Assets & Receivables</Text>
                  <Text strong>{formatCurrency(report.assets.other_assets)}</Text>
                </div>
                <Divider style={{ margin: '8px 0' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1rem', fontWeight: 800 }}>
                  <Text>Total Liquid Assets</Text>
                  <Text style={{ color: '#6366F1' }}>
                    {formatCurrency(
                      report.assets.cash_on_hand + 
                      report.assets.bank_balance + 
                      report.assets.deposits_bonds + 
                      report.assets.corpus_fund + 
                      report.assets.other_assets
                    )}
                  </Text>
                </div>
              </div>
            </div>

            {report.notes && (
              <div style={{ marginTop: 24, padding: 12, background: 'rgba(255,255,255,0.03)', borderRadius: 6, borderLeft: '3px solid var(--brand-teal)' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>Notes & Comments</div>
                <div style={{ marginTop: 4, fontSize: '0.85rem' }}>{report.notes}</div>
              </div>
            )}
          </Card>
        ) : null}

      </div>
      <BottomNav />
    </div>
  );
}
