import React, { useEffect, useState } from 'react';
import { Table, Button, Modal, Form, Input, Select, message, Space, Tag, Spin } from 'antd';
import { api } from '../../api/client';
import AdminLayout from '../../components/AdminLayout';

export default function OwnerManagement() {
  const [flats, setFlats] = useState<any[]>([]);
  const [blocks, setBlocks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editModal, setEditModal] = useState<{ open: boolean; flat: any }>({ open: false, flat: null });
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [flatsRes, blocksRes] = await Promise.all([api.get('/flats/details'), api.get('/blocks')]);
      setFlats(flatsRes.data);
      setBlocks(blocksRes.data);
    } catch { /* ignore */ } finally { setLoading(false); }
  };

  const handleEdit = (flat: any) => {
    setEditModal({ open: true, flat });
    form.setFieldsValue({
      flat_number: flat.flat_number,
      area_sqft: flat.area_sqft,
      parking_slot: flat.parking_slot,
      owner_name: flat.owner?.full_name || '',
      owner_email: flat.owner?.email || '',
      owner_phone: flat.owner?.phone_number || '',
      owner_alt_phone: flat.owner?.alt_phone || '',
      owner_alt_email: flat.owner?.alt_email || '',
      tenant_name: flat.tenant?.full_name || 'NA',
      tenant_email: flat.tenant?.email || '',
      tenant_phone: flat.tenant?.phone_number || '',
    });
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      console.log("Submitting values:", values);
      setSubmitting(true);
      
      // Check if tenant name is empty or declared as NA to trigger vacancy status
      const isTenantEmpty = !values.tenant_name || values.tenant_name.trim() === '' || 
                            values.tenant_name.toUpperCase() === 'NA' || values.tenant_name.toUpperCase() === 'N/A';
                            
      const tenantPayload = isTenantEmpty ? {
        full_name: 'NA',
        email: null,
        phone_number: null,
      } : {
        full_name: values.tenant_name,
        email: values.tenant_email || null,
        phone_number: values.tenant_phone || null,
      };

      await api.put(`/flats/${editModal.flat.id}`, {
        flat_number: values.flat_number,
        area_sqft: values.area_sqft ? parseFloat(values.area_sqft) : undefined,
        parking_slot: values.parking_slot,
        owner: values.owner_name ? {
          full_name: values.owner_name,
          email: values.owner_email || null,
          phone_number: values.owner_phone || null,
          alt_phone: values.owner_alt_phone || null,
          alt_email: values.owner_alt_email || null,
        } : undefined,
        tenant: tenantPayload,
      });
      message.success('Flat updated!');
      setEditModal({ open: false, flat: null });
      fetchData();
    } catch (err: any) {
      if (err.errorFields) {
        // Ant Design validation error
        return;
      }
      message.error(err.response?.data?.detail || 'Update failed');
    } finally { setSubmitting(false); }
  };

  const filtered = flats.filter(f => {
    const q = search.toLowerCase();
    return (
      f.flat_number?.toLowerCase().includes(q) ||
      f.block_name?.toLowerCase().includes(q) ||
      f.owner?.full_name?.toLowerCase().includes(q) ||
      f.owner?.phone_number?.includes(q) ||
      f.tenant?.full_name?.toLowerCase().includes(q)
    );
  });

  const columns = [
    { title: 'Block', dataIndex: 'block_name', key: 'block', width: 80,
      render: (v: string) => <Tag color="blue">{v}</Tag> },
    { title: 'Flat', dataIndex: 'flat_number', key: 'flat', width: 80,
      render: (v: string) => <strong style={{ color: 'var(--brand-teal)' }}>{v}</strong> },
    { title: 'Owner', key: 'owner', render: (_: any, r: any) => r.owner ? (
      <div>
        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{r.owner.full_name}</div>
        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{r.owner.phone_number}</div>
      </div>
    ) : <span style={{ color: 'var(--text-muted)' }}>Not assigned</span> },
    { title: 'Tenant', key: 'tenant', render: (_: any, r: any) => r.tenant && r.tenant.full_name !== 'NA' ? (
      <div>
        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{r.tenant.full_name}</div>
        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{r.tenant.phone_number}</div>
      </div>
    ) : <span style={{ color: 'var(--text-muted)' }}>NA</span> },
    { title: 'Sqft', dataIndex: 'area_sqft', key: 'sqft', render: (v: any) => v ? `${v} sqft` : '-', width: 90 },
    { title: 'Parking', dataIndex: 'parking_slot', key: 'parking', width: 90 },
    { title: 'Action', key: 'action', width: 80, render: (_: any, r: any) => (
      <Button size="small" type="primary" onClick={() => handleEdit(r)}>Edit</Button>
    )},
  ];

  return (
    <AdminLayout title="Owners & Flats">
      <div className="page-header">
        <div className="page-title">🏠 Owners & Flat Management</div>
        <div className="page-subtitle">Manage owner details, tenant assignments, and flat information</div>
      </div>

      <div style={{ marginBottom: 16, display: 'flex', gap: 12 }}>
        <input
          className="form-input"
          style={{ maxWidth: 320 }}
          placeholder="🔍 Search flat, owner, phone..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <span className="text-sm text-muted" style={{ alignSelf: 'center' }}>
          {filtered.length} flats
        </span>
      </div>

      {loading ? <Spin size="large" /> : (
        <Table
          dataSource={filtered}
          columns={columns}
          rowKey="id"
          pagination={{ pageSize: 20, showSizeChanger: true }}
          scroll={{ x: 800 }}
          size="small"
        />
      )}

      <Modal
        open={editModal.open}
        title={`Edit Flat — ${editModal.flat?.block_name} ${editModal.flat?.flat_number}`}
        onCancel={() => setEditModal({ open: false, flat: null })}
        onOk={handleSave}
        okText="Save Changes"
        confirmLoading={submitting}
        width={600}
        style={{ top: '2%' }}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <div className="grid-2">
            <Form.Item name="flat_number" label="Flat Number">
              <Input placeholder="e.g., 101" />
            </Form.Item>
            <Form.Item name="area_sqft" label="Area (sqft)">
              <Input type="number" placeholder="e.g., 1200" />
            </Form.Item>
            <Form.Item name="parking_slot" label="Parking Slot">
              <Input placeholder="e.g., P-12" />
            </Form.Item>
          </div>

          <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 16, marginBottom: 16 }}>
            <div style={{ fontWeight: 700, color: 'var(--brand-teal)', marginBottom: 12 }}>🏠 Owner Details</div>
            <div className="grid-2">
              <Form.Item name="owner_name" label="Full Name"><Input placeholder="Owner name" /></Form.Item>
              <Form.Item name="owner_phone" label="Phone"><Input placeholder="+91 98765 43210" /></Form.Item>
              <Form.Item name="owner_email" label="Email"><Input placeholder="email@example.com" /></Form.Item>
              <Form.Item name="owner_alt_phone" label="Alt Phone"><Input placeholder="Alternate number" /></Form.Item>
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 16 }}>
            <div style={{ fontWeight: 700, color: 'var(--status-info)', marginBottom: 12 }}>👤 Tenant Details (optional)</div>
            <div className="grid-2">
              <Form.Item name="tenant_name" label="Full Name"><Input placeholder="Tenant name" /></Form.Item>
              <Form.Item name="tenant_phone" label="Phone"><Input placeholder="+91 98765 43210" /></Form.Item>
              <Form.Item name="tenant_email" label="Email"><Input placeholder="email@example.com" /></Form.Item>
            </div>
          </div>
        </Form>
      </Modal>
    </AdminLayout>
  );
}
