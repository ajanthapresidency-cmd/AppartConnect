import React, { useEffect, useState } from 'react';
import { message, Modal, Spin, Table, DatePicker, Select, InputNumber, Input, Form, Button, Card } from 'antd';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { useLocation } from 'react-router-dom';
import dayjs from 'dayjs';
import { api } from '../api/client';
import TopBar from '../components/TopBar';
import BottomNav from '../components/BottomNav';

const PAYMENT_ICONS: Record<string, string> = {
  Maintenance: '🏢', Water: '💧', Parking: '🅿️', Clubhouse: '🎪', Penalty: '⚠️', Other: '📋',
};

const PAYMENT_COLORS: Record<string, string> = {
  Maintenance: '#6366F1', Water: '#06B6D4', Parking: '#F59E0B', Clubhouse: '#A855F7',
};

export default function Payments() {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');

  // Resident State
  const [dues, setDues] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [payModal, setPayModal] = useState<{ open: boolean; due: any }>({ open: false, due: null });
  const [payMode, setPayMode] = useState('UPI');
  const [paying, setPaying] = useState(false);
  const [activeTab, setActiveTab] = useState<'dues' | 'history'>('dues');

  // Admin State
  const [selectedMonth, setSelectedMonth] = useState<dayjs.Dayjs>(dayjs());
  const [sheetData, setSheetData] = useState<any[]>([]);
  const [generateModalOpen, setGenerateModalOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [waterChargeType, setWaterChargeType] = useState<'dynamic' | 'fixed'>('dynamic');
  const [maintenanceChargeType, setMaintenanceChargeType] = useState<'equally' | 'by_size'>('equally');
  const [recordPaymentModal, setRecordPaymentModal] = useState<{ open: boolean; record: any }>({ open: false, record: null });
  const [recordMode, setRecordMode] = useState<string>('Cash');
  const [recordNotes, setRecordNotes] = useState<string>('');
  const [recordingPayment, setRecordingPayment] = useState<boolean>(false);
  const [settings, setSettings] = useState<any>(null);
  const [amenities, setAmenities] = useState<any[]>([]);

  const [loading, setLoading] = useState(true);
  const [form] = Form.useForm();

  useEffect(() => {
    fetchSettings();
    fetchAmenities();
    if (isAdmin) {
      fetchSheetData();
    } else {
      fetchData();
    }
  }, [isAdmin, selectedMonth]);

  const fetchSettings = async () => {
    try {
      const res = await api.get('/system/settings');
      setSettings(res.data);
    } catch { /* ignore */ }
  };

  const fetchAmenities = async () => {
    try {
      const res = await api.get('/amenities');
      setAmenities(res.data);
    } catch { /* ignore */ }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [duesRes, histRes] = await Promise.all([api.get('/payments/dues'), api.get('/payments/history')]);
      setDues(duesRes.data);
      setHistory(histRes.data);
    } catch { /* ignore */ } finally { setLoading(false); }
  };

  const fetchSheetData = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/payments/sheet/${selectedMonth.format('YYYY-MM')}`);
      setSheetData(res.data);
    } catch {
      message.error('Failed to load maintenance sheet');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateSheet = async (values: any) => {
    setGenerating(true);
    try {
      const payload = {
        ...values,
        billing_month: values.billing_month.format('YYYY-MM'),
        maintenance_fee: Number(values.maintenance_fee) || 0,
        parking_fee: Number(values.parking_fee) || 0,
        clubhouse_fee: Number(values.clubhouse_fee) || 0,
        fixed_water_charge: Number(values.fixed_water_charge) || 0,
        other_charges: Number(values.other_charges) || 0,
      };
      await api.post('/payments/generate-sheet', payload);
      message.success('Monthly maintenance sheet generated successfully!');
      setGenerateModalOpen(false);
      fetchSheetData();
    } catch (e: any) {
      message.error(e.response?.data?.detail || 'Failed to generate sheet');
    } finally {
      setGenerating(false);
    }
  };

  const handleRecordPayment = async () => {
    if (!recordPaymentModal.record) return;
    setRecordingPayment(true);
    try {
      await api.post('/payments/mark-paid', {
        flat_id: recordPaymentModal.record.flat_id,
        billing_month: selectedMonth.format('YYYY-MM'),
        mode: recordMode,
        notes: recordNotes,
      });
      message.success(`Recorded offline payment for flat ${recordPaymentModal.record.block_name || ''} - ${recordPaymentModal.record.flat_number || ''}`);
      setRecordPaymentModal({ open: false, record: null });
      setRecordNotes('');
      setRecordMode('Cash');
      fetchSheetData();
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed to record payment');
    } finally {
      setRecordingPayment(false);
    }
  };

  const totalPending = dues.filter(d => d.status === 'Pending').reduce((s, d) => s + d.amount, 0);
  const totalPaid = dues.filter(d => d.status === 'Paid').reduce((s, d) => s + d.amount, 0);

  const handlePay = async () => {
    if (!payModal.due) return;
    setPaying(true);
    // Simulate payment processing
    await new Promise(r => setTimeout(r, 2000));
    try {
      await api.post('/payments/pay', {
        payment_type: payModal.due.type,
        billing_month: payModal.due.billing_month,
        amount: payModal.due.amount,
        mode: payMode,
      });
      message.success('✅ Payment successful!');
      setPayModal({ open: false, due: null });
      fetchData();
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Payment failed');
    } finally { setPaying(false); }
  };

  const formatCurrency = (n: number) => `₹${n.toLocaleString('en-IN')}`;
  const formatDate = (s: string) => s ? new Date(s).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';

  const isClubhouseEnabled = settings?.enable_amenities && amenities.some(a => 
    (a.name === 'CLUBHOUSE' || a.name === 'Clubhouse') && 
    (a.status !== 'DISABLED' && a.status !== 'Disabled')
  );

  const sheetColumns = [
    {
      title: 'Flat',
      key: 'flat',
      render: (_: any, r: any) => `${r.block_name || ''} - ${r.flat_number || ''}`,
    },
    {
      title: 'Maintenance',
      dataIndex: 'maintenance',
      key: 'maintenance',
      render: (val: number) => `₹${val.toLocaleString('en-IN')}`,
    },
    {
      title: 'Water Charges',
      dataIndex: 'water',
      key: 'water',
      render: (val: number, record: any) => {
        if (record.status === 'Paid') {
          return `₹${val.toLocaleString('en-IN')}`;
        }
        return (
          <InputNumber
            min={0}
            value={val}
            bordered={false}
            onChange={async (newVal) => {
              if (newVal === null) return;
              try {
                await api.put('/payments/update-amount', {
                  flat_id: record.flat_id,
                  payment_type: 'Water',
                  billing_month: selectedMonth.format('YYYY-MM'),
                  amount: newVal,
                });
                message.success(`Updated water charge for flat ${record.flat_number}`);
                setSheetData(prev => prev.map(item => {
                  if (item.flat_id === record.flat_id) {
                    const diff = newVal - item.water;
                    return {
                      ...item,
                      water: newVal,
                      total: item.total + diff,
                      status: item.status === 'No Bill' ? 'Pending' : item.status
                    };
                  }
                  return item;
                }));
              } catch (e) {
                message.error('Failed to update water charge');
              }
            }}
            style={{ width: '100%', maxWidth: '90px', borderBottom: '1px dashed #bbb' }}
          />
        );
      }
    },
    ...(settings?.enable_amenities ? [
      {
        title: 'Parking Fee',
        dataIndex: 'parking',
        key: 'parking',
        render: (val: number, record: any) => {
          if (record.status === 'Paid') {
            return `₹${val.toLocaleString('en-IN')}`;
          }
          return (
            <InputNumber
              min={0}
              value={val}
              bordered={false}
              onChange={async (newVal) => {
                if (newVal === null) return;
                try {
                  await api.put('/payments/update-amount', {
                    flat_id: record.flat_id,
                    payment_type: 'Parking',
                    billing_month: selectedMonth.format('YYYY-MM'),
                    amount: newVal,
                  });
                  message.success(`Updated parking fee for flat ${record.flat_number}`);
                  setSheetData(prev => prev.map(item => {
                    if (item.flat_id === record.flat_id) {
                      const diff = newVal - item.parking;
                      return {
                        ...item,
                        parking: newVal,
                        total: item.total + diff,
                        status: item.status === 'No Bill' ? 'Pending' : item.status
                      };
                    }
                    return item;
                  }));
                } catch (e) {
                  message.error('Failed to update parking fee');
                }
              }}
              style={{ width: '100%', maxWidth: '90px', borderBottom: '1px dashed #bbb' }}
            />
          );
        }
      }
    ] : []),
    ...(isClubhouseEnabled ? [
      {
        title: 'Clubhouse Fee',
        dataIndex: 'clubhouse',
        key: 'clubhouse',
        render: (val: number, record: any) => {
          if (record.status === 'Paid') {
            return `₹${val.toLocaleString('en-IN')}`;
          }
          return (
            <InputNumber
              min={0}
              value={val}
              bordered={false}
              onChange={async (newVal) => {
                if (newVal === null) return;
                try {
                  await api.put('/payments/update-amount', {
                    flat_id: record.flat_id,
                    payment_type: 'Clubhouse',
                    billing_month: selectedMonth.format('YYYY-MM'),
                    amount: newVal,
                  });
                  message.success(`Updated clubhouse fee for flat ${record.flat_number}`);
                  setSheetData(prev => prev.map(item => {
                    if (item.flat_id === record.flat_id) {
                      const diff = newVal - item.clubhouse;
                      return {
                        ...item,
                        clubhouse: newVal,
                        total: item.total + diff,
                        status: item.status === 'No Bill' ? 'Pending' : item.status
                      };
                    }
                    return item;
                  }));
                } catch (e) {
                  message.error('Failed to update clubhouse fee');
                }
              }}
              style={{ width: '100%', maxWidth: '90px', borderBottom: '1px dashed #bbb' }}
            />
          );
        }
      }
    ] : []),
    {
      title: 'Other Charges',
      dataIndex: 'other',
      key: 'other',
      render: (val: number, record: any) => {
        if (record.status === 'Paid') {
          return `₹${val.toLocaleString('en-IN')}`;
        }
        return (
          <InputNumber
            min={0}
            value={val}
            bordered={false}
            onChange={async (newVal) => {
              if (newVal === null) return;
              try {
                await api.put('/payments/update-amount', {
                  flat_id: record.flat_id,
                  payment_type: 'Other',
                  billing_month: selectedMonth.format('YYYY-MM'),
                  amount: newVal,
                });
                message.success(`Updated other charges for flat ${record.flat_number}`);
                setSheetData(prev => prev.map(item => {
                  if (item.flat_id === record.flat_id) {
                    const diff = newVal - item.other;
                    return {
                      ...item,
                      other: newVal,
                      total: item.total + diff,
                      status: item.status === 'No Bill' ? 'Pending' : item.status
                    };
                  }
                  return item;
                }));
              } catch (e) {
                message.error('Failed to update other charges');
              }
            }}
            style={{ width: '100%', maxWidth: '90px', borderBottom: '1px dashed #bbb' }}
          />
        );
      }
    },
    {
      title: 'Total Amount',
      dataIndex: 'total',
      key: 'total',
      render: (val: number) => <b>₹{val.toLocaleString('en-IN')}</b>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: string, record: any) => {
        let color = '#a0aec0';
        let bg = 'rgba(160, 174, 192, 0.1)';
        if (status === 'Paid') {
          color = '#00C6A2';
          bg = 'rgba(0, 198, 162, 0.1)';
        } else if (status === 'Pending') {
          color = '#EF4444';
          bg = 'rgba(239, 68, 68, 0.1)';
        }
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }}>
            <span style={{
              padding: '4px 10px', borderRadius: 4, fontSize: '0.75rem', fontWeight: 700,
              color, background: bg, border: `1px solid ${color}`
            }}>
              {status}
            </span>
            {status === 'Pending' && record.total > 0 && (
              <Button 
                type="link" 
                size="small" 
                style={{ padding: 0, height: 'auto', fontSize: '0.75rem', color: 'var(--brand-teal)' }}
                onClick={() => setRecordPaymentModal({ open: true, record })}
              >
                Record Payment
              </Button>
            )}
          </div>
        );
      }
    }
  ];

  if (isAdmin) {
    return (
      <div style={{ padding: '4px 0' }}>
        <div style={{ marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>Sheet for</span>
            <DatePicker
              picker="month"
              value={selectedMonth}
              onChange={(val) => val && setSelectedMonth(val)}
              allowClear={false}
            />
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            <Button 
              type="primary" 
              icon={<PlusOutlined />} 
              onClick={() => {
                form.setFieldsValue({
                  billing_month: selectedMonth,
                  maintenance_fee: 2500,
                  maintenance_charge_type: 'equally',
                  parking_fee: 500,
                  clubhouse_fee: 200,
                  water_charge_type: 'dynamic',
                  fixed_water_charge: 450,
                  other_charges: 0,
                  other_charges_notes: ''
                });
                setMaintenanceChargeType('equally');
                setWaterChargeType('dynamic');
                setGenerateModalOpen(true);
              }}
              style={{ background: 'var(--gradient-brand)', border: 'none' }}
            >
              Generate Monthly Sheet
            </Button>
            <Button icon={<ReloadOutlined />} onClick={fetchSheetData} loading={loading}>Refresh</Button>
          </div>
        </div>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 50 }}><Spin size="large" /></div>
        ) : (
          <Card bodyStyle={{ padding: 0 }}>
            <Table
              dataSource={sheetData}
              columns={sheetColumns}
              rowKey="flat_id"
              pagination={{ pageSize: 10 }}
              style={{ background: 'transparent' }}
            />
          </Card>
        )}

        {/* Generate Sheet Modal */}
        <Modal
          title="Generate Monthly Maintenance Sheet"
          open={generateModalOpen}
          onCancel={() => setGenerateModalOpen(false)}
          footer={null}
          destroyOnClose
        >
          <Form form={form} layout="vertical" onFinish={handleGenerateSheet}>
            <Form.Item name="billing_month" label="Billing Month" rules={[{ required: true }]}>
              <DatePicker picker="month" style={{ width: '100%' }} />
            </Form.Item>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Form.Item name="maintenance_charge_type" label="Maintenance Charge Type" rules={[{ required: true }]}>
                <Select onChange={(val: any) => setMaintenanceChargeType(val)}>
                  <Select.Option value="equally">Shared Equally (Fixed)</Select.Option>
                  <Select.Option value="by_size">By Flat Size (Per Sqft)</Select.Option>
                </Select>
              </Form.Item>
              <Form.Item 
                name="maintenance_fee" 
                label={maintenanceChargeType === 'equally' ? "Maintenance Fee per Flat (₹)" : "Maintenance Rate per Sqft (₹)"} 
                rules={[{ required: true }]}
              >
                <InputNumber min={0} precision={maintenanceChargeType === 'by_size' ? 2 : 0} step={maintenanceChargeType === 'by_size' ? 0.5 : 100} style={{ width: '100%' }} />
              </Form.Item>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Form.Item name="parking_fee" label="Parking Fee (₹)" rules={[{ required: settings?.enable_amenities }]}>
                <InputNumber min={0} disabled={!settings?.enable_amenities} style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item name="clubhouse_fee" label="Clubhouse Fee (₹)" rules={[{ required: isClubhouseEnabled }]}>
                <InputNumber min={0} disabled={!isClubhouseEnabled} style={{ width: '100%' }} />
              </Form.Item>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 12 }}>
              <Form.Item name="water_charge_type" label="Water Charges Type" rules={[{ required: true }]}>
                <Select onChange={(val) => setWaterChargeType(val)}>
                  <Select.Option value="dynamic">Dynamic (from Meters)</Select.Option>
                  <Select.Option value="fixed">Fixed Rate</Select.Option>
                </Select>
              </Form.Item>
            </div>

            {waterChargeType === 'fixed' && (
              <Form.Item name="fixed_water_charge" label="Fixed Water Charge per Flat (₹)" rules={[{ required: true }]}>
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: 12 }}>
              <Form.Item name="other_charges" label="Other Charges (₹)">
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item name="other_charges_notes" label="Other Charges Notes">
                <Input placeholder="e.g. Festival fund" />
              </Form.Item>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 24 }}>
              <Button onClick={() => setGenerateModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" loading={generating} style={{ background: 'var(--gradient-brand)', border: 'none' }}>
                Generate Sheet
              </Button>
            </div>
          </Form>
        </Modal>

        {/* Admin Record Payment Modal */}
        <Modal
          open={recordPaymentModal.open}
          title={`Record Payment for Flat ${recordPaymentModal.record?.block_name || ''} - ${recordPaymentModal.record?.flat_number || ''}`}
          onCancel={() => {
            setRecordPaymentModal({ open: false, record: null });
            setRecordNotes('');
            setRecordMode('Cash');
          }}
          onOk={handleRecordPayment}
          okText={recordingPayment ? 'Saving...' : `Record Payment (₹${recordPaymentModal.record?.total?.toLocaleString('en-IN')})`}
          confirmLoading={recordingPayment}
          width={420}
          style={{ top: '15%' }}
        >
          {recordPaymentModal.record && (
            <div style={{ padding: '16px 0' }}>
              <div style={{
                background: 'var(--gradient-brand)', borderRadius: 'var(--radius-lg)',
                padding: '20px', textAlign: 'center', marginBottom: 20,
              }}>
                <div style={{ fontSize: '2rem', fontWeight: 800, color: 'white' }}>₹{recordPaymentModal.record.total.toLocaleString('en-IN')}</div>
                <div style={{ color: 'rgba(255,255,255,0.8)', marginTop: 4 }}>
                  Total Dues for {selectedMonth.format('MMMM YYYY')}
                </div>
              </div>

              <label className="form-label">Payment Mode</label>
              <div style={{ display: 'flex', gap: 10, marginTop: 10, flexWrap: 'wrap', marginBottom: 20 }}>
                {['Cash', 'Cheque', 'NEFT', 'UPI'].map(m => (
                  <div key={m} onClick={() => setRecordMode(m)} style={{
                    padding: '8px 16px', borderRadius: 'var(--radius-md)', cursor: 'pointer',
                    border: `2px solid ${recordMode === m ? 'var(--brand-teal)' : 'var(--border-strong)'}`,
                    background: recordMode === m ? 'var(--brand-teal-dim)' : 'var(--bg-elevated)',
                    color: recordMode === m ? 'var(--brand-teal)' : 'var(--text-muted)',
                    fontWeight: 600, fontSize: '0.85rem',
                  }}>{m}</div>
                ))}
              </div>

              <label className="form-label">Notes (Optional)</label>
              <Input 
                placeholder="e.g. Check number, receipt info" 
                value={recordNotes} 
                onChange={e => setRecordNotes(e.target.value)} 
                style={{ marginTop: 8 }}
              />
            </div>
          )}
        </Modal>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <TopBar title="Payments" showBack />
      <div className="page-content">

        {/* Summary Cards */}
        <div className="grid-2" style={{ marginBottom: 20 }}>
          <div style={{ background: 'var(--status-danger-dim)', border: '1px solid var(--status-danger)', borderRadius: 'var(--radius-lg)', padding: 20 }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--status-danger)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Pending Dues</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--status-danger)', marginTop: 4 }}>{formatCurrency(totalPending)}</div>
          </div>
          <div style={{ background: 'var(--status-success-dim)', border: '1px solid var(--status-success)', borderRadius: 'var(--radius-lg)', padding: 20 }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--status-success)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Paid This Month</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--status-success)', marginTop: 4 }}>{formatCurrency(totalPaid)}</div>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
          {(['dues', 'history'] as const).map(tab => (
            <div key={tab} onClick={() => setActiveTab(tab)} style={{
              padding: '8px 24px', borderRadius: 'var(--radius-full)', cursor: 'pointer',
              fontSize: '0.85rem', fontWeight: 600, textTransform: 'capitalize',
              background: activeTab === tab ? 'var(--brand-teal-dim)' : 'var(--bg-card)',
              color: activeTab === tab ? 'var(--brand-teal)' : 'var(--text-muted)',
              border: `1px solid ${activeTab === tab ? 'var(--brand-teal)' : 'var(--border-subtle)'}`,
            }}>{tab === 'dues' ? '📋 Current Dues' : '🕒 History'}</div>
          ))}
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}><Spin size="large" /></div>
        ) : activeTab === 'dues' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {dues.map((due, i) => (
              <div key={i} className="payment-card animate-in">
                <div className="payment-icon" style={{ background: `${PAYMENT_COLORS[due.type] || '#6366F1'}22`, color: PAYMENT_COLORS[due.type] || '#6366F1' }}>
                  {PAYMENT_ICONS[due.type] || '💳'}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{due.label}</div>
                  <div className="text-xs text-muted" style={{ marginTop: 2 }}>Billing: {due.billing_month}</div>
                  {due.paid_at && <div className="text-xs" style={{ color: 'var(--status-success)', marginTop: 2 }}>Paid on {formatDate(due.paid_at)}</div>}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--text-primary)' }}>{formatCurrency(due.amount)}</div>
                  {due.status === 'Pending' ? (
                    <button
                      className="btn-primary"
                      style={{ marginTop: 8, padding: '8px 20px', fontSize: '0.85rem', width: 'auto' }}
                      onClick={() => setPayModal({ open: true, due })}
                    >
                      Pay Now
                    </button>
                  ) : (
                    <span className="badge badge-paid" style={{ marginTop: 8, display: 'inline-flex' }}>✅ Paid</span>
                  )}
                </div>
              </div>
            ))}
            {dues.every(d => d.status === 'Paid') && (
              <div className="empty-state">
                <div className="empty-icon">🎉</div>
                <div className="empty-title">All dues cleared!</div>
                <div className="empty-desc">You're all up to date for this month.</div>
              </div>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {history.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">📋</div>
                <div className="empty-title">No payment history</div>
                <div className="empty-desc">Your payment records will appear here</div>
              </div>
            ) : history.map((p, i) => (
              <div key={i} className="glass-card animate-in" style={{ padding: '16px 20px' }}>
                <div className="flex items-center justify-between">
                  <div>
                    <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                      {PAYMENT_ICONS[p.payment_type]} {p.payment_type}
                    </div>
                    <div className="text-xs text-muted" style={{ marginTop: 2 }}>
                      {p.billing_month} · via {p.mode || 'Online'}
                    </div>
                    <div className="text-xs text-muted" style={{ marginTop: 2 }}>
                      Txn: {p.transaction_id}
                    </div>
                    {p.paid_at && <div className="text-xs text-muted">{formatDate(p.paid_at)}</div>}
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 800, color: 'var(--status-success)', fontSize: '1.1rem' }}>{formatCurrency(p.amount)}</div>
                    <span className="badge badge-paid" style={{ marginTop: 4, display: 'inline-flex' }}>Paid</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Payment Modal (Mock Gateway) */}
      <Modal
        open={payModal.open}
        title={`Pay ${payModal.due?.label}`}
        onCancel={() => setPayModal({ open: false, due: null })}
        onOk={handlePay}
        okText={paying ? 'Processing...' : `Pay ₹${payModal.due?.amount?.toLocaleString('en-IN')}`}
        confirmLoading={paying}
        width={420}
        style={{ top: '15%' }}
      >
        {payModal.due && (
          <div style={{ padding: '16px 0' }}>
            <div style={{
              background: 'var(--gradient-brand)', borderRadius: 'var(--radius-lg)',
              padding: '20px', textAlign: 'center', marginBottom: 20,
            }}>
              <div style={{ fontSize: '2rem', fontWeight: 800, color: 'white' }}>₹{payModal.due.amount.toLocaleString('en-IN')}</div>
              <div style={{ color: 'rgba(255,255,255,0.8)', marginTop: 4 }}>{payModal.due.label} · {payModal.due.billing_month}</div>
            </div>

            <label className="form-label">Payment Method</label>
            <div style={{ display: 'flex', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
              {['UPI', 'NEFT', 'Card', 'Cash'].map(m => (
                <div key={m} onClick={() => setPayMode(m)} style={{
                  padding: '10px 20px', borderRadius: 'var(--radius-md)', cursor: 'pointer',
                  border: `2px solid ${payMode === m ? 'var(--brand-teal)' : 'var(--border-strong)'}`,
                  background: payMode === m ? 'var(--brand-teal-dim)' : 'var(--bg-elevated)',
                  color: payMode === m ? 'var(--brand-teal)' : 'var(--text-muted)',
                  fontWeight: 600, fontSize: '0.875rem',
                }}>{m}</div>
              ))}
            </div>

            {paying && (
              <div style={{ textAlign: 'center', marginTop: 20 }}>
                <Spin size="large" />
                <div className="text-sm text-muted" style={{ marginTop: 12 }}>Processing payment securely...</div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <BottomNav />
    </div>
  );
}
