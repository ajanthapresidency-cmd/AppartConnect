import React, { useEffect, useState } from 'react';
import { Card, DatePicker, Select, InputNumber, Input, Form, Button, Spin, Typography, Row, Col, Space, message, Divider, Table } from 'antd';
import { AreaChartOutlined, SaveOutlined, WalletOutlined, DollarOutlined, SolutionOutlined, FileExcelOutlined, PrinterOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import AdminLayout from '../../components/AdminLayout';
import { api } from '../../api/client';

const { Title, Text } = Typography;

export default function YearlyStatement() {
  const [periodType, setPeriodType] = useState<'YEAR' | 'MONTH'>('YEAR');
  const [selectedMonth, setSelectedMonth] = useState<dayjs.Dayjs>(dayjs());
  const [selectedYear, setSelectedYear] = useState<string>('2025-2026');
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  
  const [form] = Form.useForm();

  const getPeriodString = () => {
    return periodType === 'MONTH' ? selectedMonth.format('YYYY-MM') : selectedYear;
  };

  const fetchReport = async () => {
    setLoading(true);
    try {
      const period = getPeriodString();
      const res = await api.get(`/financial/report`, {
        params: { period, period_type: periodType }
      });
      setReport(res.data);
      form.setFieldsValue({
        bank_balance: res.data.assets.bank_balance,
        interest_earned: res.data.assets.interest_earned,
        deposits_bonds: res.data.assets.deposits_bonds,
        cash_on_hand: res.data.assets.cash_on_hand,
        corpus_fund: res.data.assets.corpus_fund,
        other_assets: res.data.assets.other_assets,
        notes: res.data.notes
      });
    } catch {
      message.error('Failed to load financial report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [periodType, selectedMonth, selectedYear]);

  const handleSaveAssets = async (values: any) => {
    setSaving(true);
    try {
      const period = getPeriodString();
      await api.post(`/financial/statements`, {
        period,
        period_type: periodType,
        ...values
      });
      message.success('Financial asset balances saved!');
      fetchReport();
    } catch {
      message.error('Failed to save asset values');
    } finally {
      setSaving(false);
    }
  };

  const formatCurrency = (val: number) => {
    return `₹${(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const exportToExcel = () => {
    if (!report) return;
    
    const rows = [
      ["ApartConnect Financial Statement", `${report.period_type === 'YEAR' ? 'FY ' : ''}${report.period}`],
      [],
      ["I. Income & Collections", "Amount (₹)"],
      ["Maintenance Fees Collected", report.collections.maintenance],
      ["Water Charges Collected", report.collections.water],
      ["Parking Charges Collected", report.collections.parking],
      ["Clubhouse Bookings", report.collections.clubhouse],
      ["Other Fees & Penalty Collections", report.collections.other],
      ["Interest Earned on Balances", report.assets.interest_earned],
      ["Total Receipts (A)", report.collections.total + report.assets.interest_earned],
      [],
      ["II. Expenditures (Outflows)", "Amount (₹)"],
    ];

    Object.entries(report.expenses.breakdown).forEach(([cat, amount]: any) => {
      rows.push([`${cat.toLowerCase()} Expenses`, amount]);
    });
    
    rows.push(["Total Expenses (B)", report.expenses.total]);
    rows.push([]);
    rows.push(["Net surplus / deficit (A - B)", report.net_surplus]);
    rows.push([]);
    
    rows.push(["III. Capital & Cash Asset Summary", "Amount (₹)"]);
    rows.push(["Cash on Hand", report.assets.cash_on_hand]);
    rows.push(["Bank Balances", report.assets.bank_balance]);
    rows.push(["Deposits & Long-term Bonds", report.assets.deposits_bonds]);
    rows.push(["Corpus Reserve Fund Balance", report.assets.corpus_fund]);
    rows.push(["Other Assets & Receivables", report.assets.other_assets]);
    const totalAssets = report.assets.cash_on_hand + report.assets.bank_balance + report.assets.deposits_bonds + report.assets.corpus_fund + report.assets.other_assets;
    rows.push(["Total Liquid Assets", totalAssets]);
    rows.push([]);

    if (report.period_type === 'YEAR' && report.monthly_breakdown) {
      rows.push(["IV. Monthly Breakup"]);
      rows.push(["Month", "Collections", "Expenses", "Surplus/Deficit"]);
      report.monthly_breakdown.forEach((row: any) => {
        rows.push([row.month, row.total_collections, row.total_expenses, row.surplus]);
      });
    }

    const csvContent = "data:text/csv;charset=utf-8," 
      + rows.map(e => e.map(val => typeof val === 'string' ? `"${val.replace(/"/g, '""')}"` : val).join(",")).join("\n");
      
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `financial_statement_${report.period}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <AdminLayout title="Yearly & Monthly Statements">
      <div style={{ padding: '4px 0' }}>
        
        {/* Period Selector Card */}
        <Card style={{ marginBottom: 24, borderRadius: 12 }}>
          <Row gutter={[16, 16]} align="middle" justify="space-between">
            <Col xs={24} sm={12}>
              <Space size="middle">
                <Text style={{ fontWeight: 600 }}>Statement Level:</Text>
                <Select 
                  value={periodType} 
                  onChange={(val) => setPeriodType(val)} 
                  style={{ width: 160 }}
                >
                  <Select.Option value="YEAR">📅 Yearly Statement</Select.Option>
                  <Select.Option value="MONTH">🌙 Monthly Statement</Select.Option>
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
                    style={{ width: 140 }}
                  >
                    <Select.Option value="2024-2025">2024 - 2025</Select.Option>
                    <Select.Option value="2025-2026">2025 - 2026</Select.Option>
                    <Select.Option value="2026-2027">2026 - 2027</Select.Option>
                    <Select.Option value="2027-2028">2027 - 2028</Select.Option>
                  </Select>
                )}
              </Space>
            </Col>
            <Col xs={24} sm={12} style={{ textAlign: 'right' }}>
              <Space>
                <Button type="primary" icon={<AreaChartOutlined />} onClick={fetchReport}>
                  Re-calculate Report
                </Button>
                {report && (
                  <>
                    <Button type="default" icon={<FileExcelOutlined />} onClick={exportToExcel} style={{ color: '#00C6A2', borderColor: '#00C6A2' }}>
                      Export Excel
                    </Button>
                    <Button type="default" icon={<PrinterOutlined />} onClick={() => window.print()}>
                      Print / Save PDF
                    </Button>
                  </>
                )}
              </Space>
            </Col>
          </Row>
        </Card>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 100 }}><Spin size="large" /></div>
        ) : report ? (
          <Row gutter={[24, 24]}>
            {/* Input Form Column */}
            <Col xs={24} md={9}>
              <Card title={<span><WalletOutlined /> Asset & Fund Declarations</span>} style={{ height: '100%', borderRadius: 12 }}>
                <Form form={form} layout="vertical" onFinish={handleSaveAssets}>
                  <Form.Item name="bank_balance" label="Bank Balance (₹)" rules={[{ required: true }]}>
                    <InputNumber min={0} style={{ width: '100%' }} formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} />
                  </Form.Item>
                  <Form.Item name="cash_on_hand" label="Cash on Hand (₹)" rules={[{ required: true }]}>
                    <InputNumber min={0} style={{ width: '100%' }} formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} />
                  </Form.Item>
                  <Form.Item name="deposits_bonds" label="Deposits / Bonds (₹)" rules={[{ required: true }]}>
                    <InputNumber min={0} style={{ width: '100%' }} formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} />
                  </Form.Item>
                  <Form.Item name="interest_earned" label="Interest Earned on Balance (₹)" rules={[{ required: true }]} tooltip="Interest received from savings or bonds in this period">
                    <InputNumber min={0} style={{ width: '100%' }} formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} />
                  </Form.Item>
                  <Form.Item name="corpus_fund" label="Corpus Fund / Capital (₹)" rules={[{ required: true }]} tooltip="Sinking fund or reserves generated">
                    <InputNumber min={0} style={{ width: '100%' }} formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} />
                  </Form.Item>
                  <Form.Item name="other_assets" label="Other Assets / Receivables (₹)">
                    <InputNumber min={0} style={{ width: '100%' }} formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} />
                  </Form.Item>
                  <Form.Item name="notes" label="Balance Statement Notes">
                    <Input.TextArea rows={3} placeholder="Add comments, auditor notes etc." />
                  </Form.Item>
                  <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={saving} block style={{ background: 'var(--gradient-brand)', border: 'none' }}>
                    Save & Apply Balances
                  </Button>
                </Form>
              </Card>
            </Col>

            {/* Statement Display Column */}
            <Col xs={24} md={15}>
              <Card 
                className="printable-statement-card"
                title={<span><SolutionOutlined /> Statement of Accounts ({report.period_type === 'YEAR' ? 'FY ' : ''}{report.period})</span>}
                style={{ borderRadius: 12, boxShadow: '0 4px 20px rgba(0,0,0,0.15)' }}
                extra={
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Generated on {new Date().toLocaleDateString('en-IN')}
                  </span>
                }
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

                 {/* 4. Monthly Breakup */}
                {report.period_type === 'YEAR' && report.monthly_breakdown && report.monthly_breakdown.length > 0 && (
                  <div style={{ marginTop: 24 }}>
                    <Divider />
                    <Title level={5} style={{ color: '#F59E0B' }}><AreaChartOutlined /> IV. Monthly Breakup</Title>
                    <Table
                      dataSource={report.monthly_breakdown}
                      pagination={false}
                      size="small"
                      columns={[
                        {
                          title: 'Month',
                          dataIndex: 'month',
                          key: 'month',
                          render: (text) => dayjs(text).format('MMM YYYY')
                        },
                        {
                          title: 'Collections',
                          dataIndex: 'total_collections',
                          key: 'total_collections',
                          render: (val) => formatCurrency(val)
                        },
                        {
                          title: 'Expenses',
                          dataIndex: 'total_expenses',
                          key: 'total_expenses',
                          render: (val) => formatCurrency(val)
                        },
                        {
                          title: 'Surplus/Deficit',
                          key: 'surplus',
                          render: (_, r: any) => (
                            <span style={{ color: r.surplus >= 0 ? '#00C6A2' : '#EF4444', fontWeight: 'bold' }}>
                              {formatCurrency(r.surplus)}
                            </span>
                          )
                        }
                      ]}
                      rowKey="month"
                      style={{ marginTop: 12 }}
                    />
                  </div>
                )}

                {report.notes && (
                  <div style={{ marginTop: 24, padding: 12, background: 'rgba(255,255,255,0.03)', borderRadius: 6, borderLeft: '3px solid var(--brand-teal)' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>Notes & Comments</div>
                    <div style={{ marginTop: 4, fontSize: '0.85rem' }}>{report.notes}</div>
                  </div>
                )}
              </Card>
            </Col>
          </Row>
        ) : null}

      </div>
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .printable-statement-card, .printable-statement-card * {
            visibility: visible;
          }
          .printable-statement-card {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            background: white !important;
            color: black !important;
          }
          .printable-statement-card .ant-card-extra, .printable-statement-card .ant-btn {
            display: none !important;
          }
        }
      `}</style>
    </AdminLayout>
  );
}
