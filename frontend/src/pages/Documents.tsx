import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Modal, Form, Input, Select, Upload, Tag, Space, Popconfirm, message, Typography } from 'antd';
import { UploadOutlined, DownloadOutlined, DeleteOutlined, FileTextOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import dayjs from 'dayjs';

const { Title, Paragraph } = Typography;

interface DocumentType {
  id: string;
  title: string;
  category: string;
  file_name: string;
  file_path: string;
  file_size: string;
  uploaded_at: string;
  uploaded_by: string;
}

export default function Documents() {
  const { user } = useAuth();
  const [documents, setDocuments] = useState<DocumentType[]>([]);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [fileList, setFileList] = useState<any[]>([]);
  const [searchText, setSearchText] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const isAdmin = ['SUPER_ADMIN', 'ADMIN', 'TREASURER'].includes(user?.role || '');

  const fetchDocuments = async () => {
    setLoading(true);
    try {
      const res = await api.get('/documents');
      setDocuments(res.data);
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed to fetch documents');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  const handleUpload = async (values: any) => {
    if (fileList.length === 0) {
      message.error('Please select a file to upload');
      return;
    }

    const formData = new FormData();
    formData.append('title', values.title);
    formData.append('category', values.category);
    formData.append('file', fileList[0].originFileObj);

    setLoading(true);
    try {
      await api.post('/documents/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      message.success('Document uploaded successfully');
      setIsModalOpen(false);
      form.resetFields();
      setFileList([]);
      fetchDocuments();
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Upload failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/documents/${id}`);
      message.success('Document deleted successfully');
      fetchDocuments();
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed to delete document');
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'AMC Contract': return 'purple';
      case 'Bill': return 'blue';
      case 'Voucher': return 'cyan';
      case 'General': return 'green';
      default: return 'orange';
    }
  };

  const filteredDocs = documents.filter((doc) => {
    const matchesSearch = doc.title.toLowerCase().includes(searchText.toLowerCase()) || 
                          doc.file_name.toLowerCase().includes(searchText.toLowerCase());
    const matchesCategory = categoryFilter === 'ALL' || doc.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const columns = [
    {
      title: 'Title',
      dataIndex: 'title',
      key: 'title',
      render: (text: string, record: DocumentType) => (
        <Space>
          <FileTextOutlined style={{ fontSize: '18px', color: 'var(--brand-teal)' }} />
          <div>
            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{text}</div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{record.file_name}</div>
          </div>
        </Space>
      ),
    },
    {
      title: 'Category',
      dataIndex: 'category',
      key: 'category',
      render: (category: string) => (
        <Tag color={getCategoryColor(category)}>{category}</Tag>
      ),
    },
    {
      title: 'Size',
      dataIndex: 'file_size',
      key: 'file_size',
    },
    {
      title: 'Uploaded At',
      dataIndex: 'uploaded_at',
      key: 'uploaded_at',
      render: (date: string) => dayjs(date).format('DD MMM YYYY, hh:mm A'),
    },
    {
      title: 'Uploaded By',
      dataIndex: 'uploaded_by',
      key: 'uploaded_by',
    },
    {
      title: 'Action',
      key: 'action',
      render: (_: any, record: DocumentType) => {
        const downloadUrl = `http://localhost:8000/${record.file_path}`;
        return (
          <Space size="middle">
            <Button
              type="text"
              icon={<DownloadOutlined />}
              onClick={() => window.open(downloadUrl, '_blank')}
              title="Download File"
            />
            {isAdmin && (
              <Popconfirm
                title="Are you sure you want to delete this document?"
                onConfirm={() => handleDelete(record.id)}
                okText="Yes"
                cancelText="No"
              >
                <Button type="text" danger icon={<DeleteOutlined />} title="Delete Document" />
              </Popconfirm>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <div style={{ padding: '24px' }}>
      <Card
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
            <div>
              <Title level={3} style={{ margin: 0, color: 'var(--text-primary)' }}>🏢 Document Repository</Title>
              <Paragraph style={{ margin: 0, color: 'var(--text-muted)', fontSize: '13px' }}>
                Access important contracts, society bills, vouchers, and community rules.
              </Paragraph>
            </div>
            {isAdmin && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => setIsModalOpen(true)}
                style={{ background: 'var(--gradient-brand)', border: 'none', borderRadius: '6px' }}
              >
                Upload Document
              </Button>
            )}
          </div>
        }
        style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: '12px' }}
      >
        {/* Filter Controls */}
        <div style={{ display: 'flex', gap: 16, marginBottom: 20, flexWrap: 'wrap' }}>
          <Input
            placeholder="Search by title or filename..."
            prefix={<SearchOutlined />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{ maxWidth: 300 }}
          />
          <Select
            value={categoryFilter}
            onChange={setCategoryFilter}
            style={{ width: 180 }}
            options={[
              { value: 'ALL', label: 'All Categories' },
              { value: 'AMC Contract', label: 'AMC Contract' },
              { value: 'Bill', label: 'Utility Bill' },
              { value: 'Voucher', label: 'Voucher' },
              { value: 'General', label: 'General / Rules' },
              { value: 'Other', label: 'Other Documents' },
            ]}
          />
        </div>

        <Table
          columns={columns}
          dataSource={filteredDocs}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 8 }}
          locale={{ emptyText: 'No documents uploaded yet.' }}
        />
      </Card>

      <Modal
        title="Upload Important Document"
        open={isModalOpen}
        onCancel={() => {
          setIsModalOpen(false);
          form.resetFields();
          setFileList([]);
        }}
        footer={null}
      >
        <Form form={form} layout="vertical" onFinish={handleUpload} style={{ marginTop: 16 }}>
          <Form.Item name="title" label="Document Title" rules={[{ required: true, message: 'Please input a title!' }]}>
            <Input placeholder="e.g. Generator AMC Contract 2026" />
          </Form.Item>
          <Form.Item name="category" label="Category" rules={[{ required: true, message: 'Select a category!' }]}>
            <Select
              placeholder="Select category"
              options={[
                { value: 'AMC Contract', label: 'AMC Contract' },
                { value: 'Bill', label: 'Utility Bill' },
                { value: 'Voucher', label: 'Voucher' },
                { value: 'General', label: 'General / Rules' },
                { value: 'Other', label: 'Other Documents' },
              ]}
            />
          </Form.Item>
          <Form.Item label="Select File" required>
            <Upload
              beforeUpload={() => false}
              maxCount={1}
              fileList={fileList}
              onChange={({ fileList }) => setFileList(fileList)}
            >
              <Button icon={<UploadOutlined />}>Click to Select File</Button>
            </Upload>
          </Form.Item>
          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={() => {
                setIsModalOpen(false);
                form.resetFields();
                setFileList([]);
              }}>
                Cancel
              </Button>
              <Button type="primary" htmlType="submit" loading={loading}>
                Save Document
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
