import React, { useState, useEffect } from 'react';
import { Table, Button, Modal, Form, Input, message, Typography, Space } from 'antd';
import { EditOutlined, SearchOutlined } from '@ant-design/icons';
import axios from 'axios';
import type { ColumnsType } from 'antd/es/table';

const { Title } = Typography;

interface OwnerData {
    full_name: string;
    email?: string;
    phone_number?: string;
    alt_phone?: string;
    alt_email?: string;
}

interface Flat {
    id: string;
    flat_number: string;
    block_name: string;
    owner: OwnerData | null;
}

const FlatManagement: React.FC = () => {
    const [data, setData] = useState<Flat[]>([]);
    const [loading, setLoading] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const [currentFlat, setCurrentFlat] = useState<Flat | null>(null);
    const [form] = Form.useForm();
    const [searchText, setSearchText] = useState('');

    useEffect(() => {
        fetchFlats();
    }, []);

    const fetchFlats = async () => {
        setLoading(true);
        try {
            const response = await axios.get('http://localhost:8000/flats/details');
            setData(response.data);
        } catch (error) {
            console.error('Error fetching flats:', error);
            message.error('Failed to load flats.');
        } finally {
            setLoading(false);
        }
    };

    const handleEdit = (record: Flat) => {
        setCurrentFlat(record);
        form.setFieldsValue({
            flat_number: record.flat_number,
            ...(record.owner || { full_name: 'New Owner' })
        });
        setModalVisible(true);
    };

    const handleUpdate = async (values: any) => {
        if (!currentFlat) return;

        try {
            // Construct payload matching FlatUpdate schema
            const payload = {
                flat_number: values.flat_number,
                owner: {
                    full_name: values.full_name,
                    email: values.email,
                    phone_number: values.phone_number,
                    alt_phone: values.alt_phone,
                    alt_email: values.alt_email
                }
            };

            await axios.put(`http://localhost:8000/flats/${currentFlat.id}`, payload);
            message.success('Details updated successfully');
            setModalVisible(false);
            fetchFlats();
        } catch (error) {
            console.error('Error updating details:', error);
            message.error('Failed to update details');
        }
    };

    const columns: ColumnsType<Flat> = [
        {
            title: 'Flat Name',
            key: 'flat_name',
            render: (text, record) => `${record.block_name} - ${record.flat_number}`,
            sorter: (a, b) => a.block_name.localeCompare(b.block_name) || a.flat_number.localeCompare(b.flat_number),
        },
        {
            title: 'Owner Name',
            dataIndex: ['owner', 'full_name'],
            key: 'owner_name',
            render: (text) => text || <span style={{ color: '#ccc' }}>Not Assigned</span>,
            filteredValue: searchText ? [searchText] : null,
            onFilter: (value, record) => {
                const search = String(value).toLowerCase();
                return (
                    (record.owner?.full_name?.toLowerCase().includes(search) || false) ||
                    (record.block_name.toLowerCase().includes(search)) ||
                    (record.flat_number.toLowerCase().includes(search))
                );
            }
        },
        {
            title: 'Phone Number',
            dataIndex: ['owner', 'phone_number'],
            key: 'phone',
        },
        {
            title: 'Email',
            dataIndex: ['owner', 'email'],
            key: 'email',
        },
        {
            title: 'Alt. Phone',
            dataIndex: ['owner', 'alt_phone'],
            key: 'alt_phone',
        },
        {
            title: 'Alt. Email',
            dataIndex: ['owner', 'alt_email'],
            key: 'alt_email',
        },
        {
            title: 'Action',
            key: 'action',
            render: (_, record) => (
                <Button type="link" icon={<EditOutlined />} onClick={() => handleEdit(record)}>
                    Update Details
                </Button>
            ),
        },
    ];

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                <Title level={3}>Flat Management</Title>
                <Input
                    placeholder="Search Flat or Owner..."
                    prefix={<SearchOutlined />}
                    onChange={e => setSearchText(e.target.value)}
                    style={{ width: 300 }}
                />
            </div>

            <Table
                columns={columns}
                dataSource={data}
                rowKey="id"
                loading={loading}
                pagination={{ pageSize: 10 }}
            />

            <Modal
                title={`Update Details`}
                open={modalVisible}
                onCancel={() => setModalVisible(false)}
                footer={null}
            >
                <Form
                    form={form}
                    layout="vertical"
                    onFinish={handleUpdate}
                >
                    <Form.Item
                        name="flat_number"
                        label="Flat Number"
                        rules={[{ required: true, message: 'Please enter flat number' }]}
                    >
                        <Input />
                    </Form.Item>

                    <Form.Item
                        name="full_name"
                        label="Owner Name"
                        rules={[{ required: true, message: 'Please enter owner name' }]}
                    >
                        <Input />
                    </Form.Item>

                    <Space style={{ display: 'flex', marginBottom: 8 }} align="baseline">
                        <Form.Item name="phone_number" label="Phone" style={{ width: 220 }}>
                            <Input />
                        </Form.Item>
                        <Form.Item name="email" label="Email" style={{ width: 220 }}>
                            <Input />
                        </Form.Item>
                    </Space>

                    <Space style={{ display: 'flex', marginBottom: 8 }} align="baseline">
                        <Form.Item name="alt_phone" label="Alt. Phone" style={{ width: 220 }}>
                            <Input />
                        </Form.Item>
                        <Form.Item name="alt_email" label="Alt. Email" style={{ width: 220 }}>
                            <Input />
                        </Form.Item>
                    </Space>

                    <Form.Item>
                        <Button type="primary" htmlType="submit" block>
                            Save Details
                        </Button>
                    </Form.Item>
                </Form>
            </Modal>
        </div>
    );
};

export default FlatManagement;
