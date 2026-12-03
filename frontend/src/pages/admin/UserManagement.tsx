import React, { useEffect, useState } from 'react';
import { Table, message, Spin, Modal, Form, Input, Select, Space } from 'antd';
import { api } from '../../api/client';
import AdminLayout from '../../components/AdminLayout';

const ROLES = ['OWNER', 'TENANT', 'TECHNICIAN', 'SECURITY', 'TREASURER', 'AUDITOR', 'ADMIN'];

export default function UserManagement() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [addModal, setAddModal] = useState(false);
  const [editModal, setEditModal] = useState<{ open: boolean; user: any }>({ open: false, user: null });
  const [form] = Form.useForm();
  const [editForm] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  useEffect(() => { fetchUsers(); }, [roleFilter]);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (roleFilter) params.role = roleFilter;
      const res = await api.get('/users', { params });
      setUsers(res.data);
    } catch { /* ignore */ } finally { setLoading(false); }
  };

  const handleAdd = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);
      const payload = {
        ...values,
        role: Array.isArray(values.role) ? values.role.join(',') : values.role
      };
      await api.post('/users', payload);
      message.success('User created!');
      setAddModal(false);
      form.resetFields();
      fetchUsers();
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed to create user');
    } finally { setSubmitting(false); }
  };

  const handleEdit = (user: any) => {
    setEditModal({ open: true, user });
    editForm.setFieldsValue({
      full_name: user.full_name,
      phone_number: user.phone_number || '',
      email: user.email || '',
      role: user.role ? user.role.split(',') : [],
      alt_phone: user.alt_phone || '',
    });
  };

  const handleSaveEdit = async () => {
    try {
      const values = await editForm.validateFields();
      setSubmitting(true);
      const payload = {
        ...values,
        role: Array.isArray(values.role) ? values.role.join(',') : values.role
      };
      await api.put(`/users/${editModal.user.id}`, payload);
      message.success('User updated!');
      setEditModal({ open: false, user: null });
      fetchUsers();
    } catch (err: any) {
      if (err.errorFields) return;
      message.error(err.response?.data?.detail || 'Failed to update user');
    } finally { setSubmitting(false); }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/users/${id}`);
      message.success('User removed');
      fetchUsers();
    } catch { message.error('Failed to delete'); }
  };

  const filtered = users.filter(u => {
    const q = search.toLowerCase();
    return u.full_name?.toLowerCase().includes(q) || u.phone_number?.includes(q) || u.email?.toLowerCase().includes(q);
  });

  const roleColors: Record<string, string> = {
    SUPER_ADMIN: 'red', ADMIN: 'blue', OWNER: 'cyan', TENANT: 'green',
    TECHNICIAN: 'orange', SECURITY: 'volcano', TREASURER: 'gold', AUDITOR: 'purple',
  };

  const columns = [
    { title: 'Name', dataIndex: 'full_name', key: 'name',
      render: (v: string) => <strong style={{ color: 'var(--text-primary)' }}>{v}</strong> },
    { title: 'Phone', dataIndex: 'phone_number', key: 'phone',
      render: (v: string) => <span style={{ fontFamily: 'monospace', color: 'var(--text-secondary)' }}>{v || '-'}</span> },
    { title: 'Email', dataIndex: 'email', key: 'email',
      render: (v: string) => <span className="text-sm text-muted">{v || '-'}</span> },
    { title: 'Role', dataIndex: 'role', key: 'role', width: 130,
      render: (v: string) => <span className={`badge badge-${v === 'ADMIN' || v === 'SUPER_ADMIN' ? 'official' : v === 'TECHNICIAN' ? 'inprogress' : v === 'SECURITY' ? 'security' : 'general'}`}>{v?.replace('_', ' ')}</span> },
    { title: 'Status', dataIndex: 'is_active', key: 'active', width: 90,
      render: (v: boolean) => <span className={`badge ${v ? 'badge-available' : 'badge-closed'}`}>{v ? 'Active' : 'Inactive'}</span> },
    { title: 'Action', key: 'action', width: 140,
      render: (_: any, r: any) => (
        <Space>
          <button className="btn-primary" style={{ padding: '4px 10px', fontSize: '0.75rem', width: 'auto' }}
            onClick={() => handleEdit(r)}>
            Edit
          </button>
          <button className="btn-danger" style={{ padding: '4px 10px', fontSize: '0.75rem', width: 'auto' }}
            onClick={() => { if (window.confirm(`Remove ${r.full_name}?`)) handleDelete(r.id); }}>
            Remove
          </button>
        </Space>
      )},
  ];

  return (
    <AdminLayout title="User Management">
      <div className="flex items-center justify-between" style={{ marginBottom: 24 }}>
        <div>
          <div className="page-title">👥 User Management</div>
          <div className="page-subtitle">Manage residents, technicians, security, and admin staff</div>
        </div>
        <button className="btn-primary" style={{ width: 'auto', padding: '10px 24px' }} onClick={() => setAddModal(true)}>
          + Add User
        </button>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <input className="form-input" style={{ maxWidth: 280 }} placeholder="🔍 Search name, phone, email..."
          value={search} onChange={e => setSearch(e.target.value)} />
        <select className="form-select" style={{ maxWidth: 180 }} value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
          <option value="">All Roles</option>
          {['OWNER', 'TENANT', 'ADMIN', 'TECHNICIAN', 'SECURITY', 'TREASURER', 'AUDITOR'].map(r =>
            <option key={r} value={r}>{r}</option>)}
        </select>
        <span className="text-sm text-muted" style={{ alignSelf: 'center' }}>
          {filtered.length} users
        </span>
      </div>

      {loading ? <Spin size="large" /> : (
        <Table dataSource={filtered} columns={columns} rowKey="id" pagination={{ pageSize: 20 }} scroll={{ x: 700 }} size="small" />
      )}

      <Modal open={addModal} title="Add New User" onCancel={() => setAddModal(false)}
        onOk={handleAdd} okText="Create User" confirmLoading={submitting} width={480} style={{ top: '10%' }}>
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="full_name" label="Full Name" rules={[{ required: true }]}>
            <Input placeholder="e.g., Ravi Kumar" size="large" />
          </Form.Item>
          <div className="grid-2">
            <Form.Item name="phone_number" label="Phone Number" rules={[{ required: true }]}>
              <Input placeholder="+91 98765 43210" />
            </Form.Item>
            <Form.Item name="email" label="Email">
              <Input placeholder="email@example.com" />
            </Form.Item>
          </div>
          <Form.Item name="role" label="Role" rules={[{ required: true }]} initialValue={["OWNER"]}>
            <Select mode="multiple" size="large" options={ROLES.map(r => ({ label: r.replace('_', ' '), value: r }))} />
          </Form.Item>
          <Form.Item name="alt_phone" label="Alternate Phone">
            <Input placeholder="Secondary number" />
          </Form.Item>
          <div style={{ padding: '12px 16px', background: 'var(--brand-teal-dim)', border: '1px solid var(--brand-teal)', borderRadius: 'var(--radius-md)' }}>
            <div className="text-sm" style={{ color: 'var(--brand-teal)' }}>
              ℹ️ The user will log in using OTP sent to their phone number. No password needed.
            </div>
          </div>
        </Form>
      </Modal>

      <Modal open={editModal.open} title="Edit User" onCancel={() => setEditModal({ open: false, user: null })}
        onOk={handleSaveEdit} okText="Save Changes" confirmLoading={submitting} width={480} style={{ top: '10%' }}>
        <Form form={editForm} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="full_name" label="Full Name" rules={[{ required: true }]}>
            <Input placeholder="e.g., Ravi Kumar" size="large" />
          </Form.Item>
          <div className="grid-2">
            <Form.Item name="phone_number" label="Phone Number" rules={[{ required: true }]}>
              <Input placeholder="+91 98765 43210" />
            </Form.Item>
            <Form.Item name="email" label="Email">
              <Input placeholder="email@example.com" />
            </Form.Item>
          </div>
          <Form.Item name="role" label="Role" rules={[{ required: true }]}>
            <Select mode="multiple" size="large" options={ROLES.map(r => ({ label: r.replace('_', ' '), value: r }))} />
          </Form.Item>
          <Form.Item name="alt_phone" label="Alternate Phone">
            <Input placeholder="Secondary number" />
          </Form.Item>
        </Form>
      </Modal>
    </AdminLayout>
  );
}
