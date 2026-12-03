import React, { useEffect, useState } from 'react';
import { Card, DatePicker, Statistic, Row, Col, Table, Typography, message, Button, Modal, Form, Select, InputNumber, Input, Tabs, Switch } from 'antd';
import { ReloadOutlined, ExperimentOutlined, ThunderboltOutlined, PlusOutlined, DeleteOutlined, SettingOutlined } from '@ant-design/icons';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import axios from 'axios';

const { Title, Text } = Typography;

interface BillDetail {
    flat_id: string;
    metered_consumption: number;
    difference_share: number;
    final_consumption: number;
    cost_per_kl: number;
    total_charge: number;
}

interface WaterBillData {
    month: string;
    total_supply_kl: number;
    total_cost: number;
    cost_per_kl: number;
    total_individual_consumption: number;
    water_difference: number;
    bill_details: BillDetail[];
    error?: string;
}

const WaterDashboard: React.FC = () => {
    const [month, setMonth] = useState<Dayjs>(dayjs());
    const [data, setData] = useState<WaterBillData | null>(null);
    const [loading, setLoading] = useState(false);

    // Meta Data State
    const [sources, setSources] = useState<any[]>([]);
    const [meters, setMeters] = useState<any[]>([]);
    const [flats, setFlats] = useState<any[]>([]);
    const [readingsSheet, setReadingsSheet] = useState<any[]>([]);
    const [loadingSheet, setLoadingSheet] = useState(false);
    const [settings, setSettings] = useState<any>(null);

    // Modal State
    const [isSupplyModalOpen, setIsSupplyModalOpen] = useState(false);
    const [isReadingModalOpen, setIsReadingModalOpen] = useState(false);
    const [isSourceModalOpen, setIsSourceModalOpen] = useState(false);
    const [isMeterModalOpen, setIsMeterModalOpen] = useState(false);

    const [formSupply] = Form.useForm();
    const [formReading] = Form.useForm();
    const [formSource] = Form.useForm();
    const [formMeter] = Form.useForm();

    const fetchSettings = async () => {
        try {
            const res = await axios.get('http://localhost:8000/system/settings');
            setSettings(res.data);
        } catch (e) {
            console.error("Failed to fetch settings");
        }
    };

    const fetchMetaData = async () => {
        try {
            const [s, m, f] = await Promise.all([
                axios.get('http://localhost:8000/water/sources'),
                axios.get('http://localhost:8000/water/meters'),
                axios.get('http://localhost:8000/flats/details')
            ]);
            setSources(s.data);
            setMeters(m.data);
            setFlats(f.data);
        } catch (e) {
            console.error("Failed to fetch meta data");
        }
    };

    const fetchReadingsSheet = async () => {
        setLoadingSheet(true);
        try {
            const response = await axios.get(`http://localhost:8000/water/readings/sheet/${month.format('YYYY-MM')}`);
            setReadingsSheet(response.data);
        } catch (e) {
            console.error("Failed to fetch readings sheet");
        } finally {
            setLoadingSheet(false);
        }
    };

    const fetchData = async () => {
        setLoading(false);
        setLoading(true);
        const monthStr = month.format('YYYY-MM');
        try {
            const response = await axios.get(`http://localhost:8000/water/calculate-bill/${monthStr}`);
            if (response.data.error) {
                setData(null);
            } else {
                setData(response.data);
            }
        } catch (error) {
            console.error(error);
            message.error("Failed to fetch water bill data.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSettings();
        fetchMetaData();
        fetchData();
        fetchReadingsSheet();
    }, [month]);

    const handleUpdateWaterConfig = async (key: string, value: any) => {
        try {
            const tokenVal = localStorage.getItem('apt_token');
            const headers = tokenVal ? { Authorization: `Bearer ${tokenVal}` } : {};
            await axios.put('http://localhost:8000/system/settings', {
                [key]: value
            }, { headers });
            message.success('Configuration updated successfully');
            fetchSettings();
            fetchData();
            fetchReadingsSheet();
        } catch (e) {
            message.error('Failed to update settings configuration.');
        }
    };

    const handleSupplySubmit = async (values: any) => {
        try {
            await axios.post('http://localhost:8000/water/supply', {
                ...values,
                billing_month: month.format('YYYY-MM'),
                total_cost: values.quantity_kl * values.rate_per_kl
            });
            message.success('Supply added successfully');
            setIsSupplyModalOpen(false);
            formSupply.resetFields();
            fetchData();
        } catch (e) {
            message.error('Failed to add supply');
        }
    };

    const handleReadingSubmit = async (values: any) => {
        try {
            await axios.post('http://localhost:8000/water/readings', {
                ...values,
                billing_month: month.format('YYYY-MM'),
            });
            message.success('Reading added successfully');
            setIsReadingModalOpen(false);
            formReading.resetFields();
            fetchData();
            fetchReadingsSheet();
        } catch (e) {
            message.error('Failed to add reading');
        }
    };

    const handleReadingSheetSubmit = async (record: any, value: number | null) => {
        if (value === null || isNaN(value)) return;
        try {
            await axios.post('http://localhost:8000/water/readings', {
                flat_id: record.flat_id,
                meter_number: record.meter_number,
                previous_reading: record.previous_reading,
                current_reading: value,
                billing_month: month.format('YYYY-MM'),
            });
            message.success(`Saved reading for ${record.flat_number || 'Common Area'}`);
            fetchReadingsSheet();
            fetchData();
        } catch (e) {
            message.error('Failed to save reading');
        }
    };

    const handleSourceSubmit = async (values: any) => {
        try {
            await axios.post('http://localhost:8000/water/sources', values);
            message.success('Water source added successfully');
            setIsSourceModalOpen(false);
            formSource.resetFields();
            fetchMetaData();
        } catch (e) {
            message.error('Failed to add water source');
        }
    };

    const handleMeterSubmit = async (values: any) => {
        try {
            await axios.post('http://localhost:8000/water/meters', {
                ...values,
                is_common_area: true
            });
            message.success('Common area meter added successfully');
            setIsMeterModalOpen(false);
            formMeter.resetFields();
            fetchMetaData();
            fetchReadingsSheet();
        } catch (e) {
            message.error('Failed to add common area meter');
        }
    };

    const handleMeterNumberChange = async (flatId: string | null, isCommonArea: boolean, val: string) => {
        try {
            await axios.post('http://localhost:8000/water/meters', {
                flat_id: flatId,
                meter_number: val,
                is_common_area: isCommonArea
            });
            message.success('Meter configured successfully');
            fetchMetaData();
            fetchReadingsSheet();
        } catch (e) {
            message.error('Failed to configure meter');
        }
    };

    const handleResetWaterDb = async () => {
        Modal.confirm({
            title: 'Are you sure you want to clear the water database?',
            content: 'This will delete all water meter readings, water supply records, custom water sources, and reset configured water meters.',
            okText: 'Yes, Reset',
            okType: 'danger',
            cancelText: 'No',
            onOk: async () => {
                try {
                    await axios.post('http://localhost:8000/water/reset');
                    message.success('Water database reset successfully');
                    fetchMetaData();
                    fetchData();
                    fetchReadingsSheet();
                } catch (e) {
                    message.error('Failed to reset water database');
                }
            }
        });
    };

    const columns = [
        { 
            title: 'Flat', 
            key: 'flat',
            render: (_: any, record: any) => `${record.block_name || ''} - ${record.flat_number || ''}`
        },
        {
            title: 'Metered (KL)',
            dataIndex: 'metered_consumption',
            key: 'metered_consumption',
            render: (val: number, record: any) => {
                if (settings && settings.water_meters_exist === false) {
                    return 'N/A';
                }
                return (
                    <InputNumber
                        min={0}
                        value={val}
                        bordered={false}
                        onChange={async (newVal) => {
                            if (newVal === null) return;
                            try {
                                await axios.put('http://localhost:8000/water/readings/update', {
                                    flat_id: record.flat_id,
                                    billing_month: month.format('YYYY-MM'),
                                    consumption_kl: newVal
                                });
                                message.success(`Updated metered consumption for flat ${record.block_name || ''} - ${record.flat_number || ''}`);
                                fetchData();
                                fetchReadingsSheet();
                            } catch (e) {
                                message.error('Failed to update consumption');
                            }
                        }}
                        style={{ width: '100%', maxWidth: '80px', borderBottom: '1px dashed #bbb' }}
                    />
                );
            }
        },
        {
            title: 'Shared Share (KL)',
            dataIndex: 'difference_share',
            key: 'difference_share',
            render: (val: number) => <Text type="warning">+{val.toFixed(2)}</Text>
        },
        {
            title: 'Billable (KL)',
            dataIndex: 'final_consumption',
            key: 'final_consumption',
            render: (val: number) => <b>{val.toFixed(2)}</b>
        },
        {
            title: 'Total Charge (₹)',
            dataIndex: 'total_charge',
            key: 'total_charge',
            render: (val: number) => <Text type="success">₹{val.toFixed(2)}</Text>
        },
    ];

    const readingsSheetColumns = [
        {
            title: 'Flat / Area',
            key: 'flat',
            render: (_: any, record: any) => record.is_common_area ? <b>Common Area</b> : `${record.block_name || ''} - ${record.flat_number || ''}`
        },
        {
            title: 'Meter Number',
            dataIndex: 'meter_number',
            key: 'meter_number',
            render: (val: string) => val ? <Text code>{val}</Text> : <Text type="danger">No Meter Configured</Text>
        },
        {
            title: 'Previous Reading',
            dataIndex: 'previous_reading',
            key: 'previous_reading',
            render: (val: number) => val.toFixed(2)
        },
        {
            title: 'Current Reading',
            dataIndex: 'current_reading',
            key: 'current_reading',
            render: (val: number, record: any) => {
                if (!record.has_meter) return <Text type="secondary">Configure meter first</Text>;
                return (
                    <InputNumber
                        min={record.previous_reading}
                        defaultValue={val || undefined}
                        placeholder="Enter Reading"
                        bordered={true}
                        onBlur={async (e) => {
                            const enteredVal = parseFloat(e.target.value);
                            if (isNaN(enteredVal)) return;
                            await handleReadingSheetSubmit(record, enteredVal);
                        }}
                        style={{ width: '100%', maxWidth: '140px' }}
                    />
                );
            }
        }
    ];

    const configMetersColumns = [
        {
            title: 'Flat / Area',
            key: 'flat',
            render: (_: any, record: any) => record.is_common_area ? <b>Common Area ({record.meter_number})</b> : `${record.block_name || ''} - ${record.flat_number || ''}`
        },
        {
            title: 'Meter Number / Name',
            dataIndex: 'meter_number',
            key: 'meter_number',
            render: (val: string, record: any) => (
                <Input
                    placeholder={record.is_common_area ? "Common Area Meter" : "Enter Meter Number"}
                    defaultValue={val || ''}
                    bordered={true}
                    onBlur={async (e) => {
                        const newName = e.target.value.trim();
                        if (!newName) return;
                        await handleMeterNumberChange(record.flat_id, record.is_common_area, newName);
                    }}
                    style={{ width: '100%', maxWidth: '200px' }}
                />
            )
        },
        {
            title: 'Status',
            key: 'status',
            render: (_: any, record: any) => record.has_meter ? <Text type="success">✓ Active</Text> : <Text type="warning">✗ No Meter Configured</Text>
        }
    ];

    const showMeters = settings ? settings.water_meters_exist !== false : true;

    return (
        <div>
            <div style={{ marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Title level={4} style={{ margin: 0 }}>Water Management</Title>
                    <DatePicker
                        picker="month"
                        value={month}
                        onChange={(val: any) => val && setMonth(val)}
                        allowClear={false}
                    />
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                    <Button type="primary" icon={<PlusOutlined />} onClick={() => setIsSourceModalOpen(true)}>Add Source</Button>
                    <Button type="primary" icon={<PlusOutlined />} onClick={() => setIsSupplyModalOpen(true)}>Add Supply</Button>
                    <Button icon={<ReloadOutlined />} onClick={() => { fetchData(); fetchReadingsSheet(); fetchMetaData(); fetchSettings(); }} loading={loading}>Refresh</Button>
                </div>
            </div>

            {/* Supply Modal */}
            <Modal title="Add Water Supply" open={isSupplyModalOpen} onCancel={() => setIsSupplyModalOpen(false)} footer={null}>
                <Form form={formSupply} onFinish={handleSupplySubmit} layout="vertical">
                    <Form.Item name="source_id" label="Source" rules={[{ required: true }]}>
                        <Select>
                            {sources.map(s => <Select.Option key={s.id} value={s.id}>{s.name} ({s.source_type})</Select.Option>)}
                        </Select>
                    </Form.Item>
                    <Form.Item name="quantity_kl" label="Quantity (KL)" rules={[{ required: true }]}>
                        <InputNumber style={{ width: '100%' }} />
                    </Form.Item>
                    <Form.Item name="rate_per_kl" label="Rate per KL (₹)" rules={[{ required: true }]}>
                        <InputNumber style={{ width: '100%' }} />
                    </Form.Item>
                    <Form.Item name="invoice_reference" label="Invoice Ref">
                        <Input />
                    </Form.Item>
                    <Button type="primary" htmlType="submit" block>Submit</Button>
                </Form>
            </Modal>

            {/* Reading Modal */}
            <Modal title="Add Meter Reading" open={isReadingModalOpen} onCancel={() => setIsReadingModalOpen(false)} footer={null}>
                <Form form={formReading} onFinish={handleReadingSubmit} layout="vertical">
                    <Form.Item name="flat_id" label="Flat" rules={[{ required: true }]}>
                        <Select 
                            showSearch 
                            optionFilterProp="children" 
                            placeholder="Select Flat"
                            onChange={(flatId) => {
                                const existingMeter = meters.find(m => m.flat_id === flatId);
                                if (existingMeter) {
                                    formReading.setFieldsValue({ meter_number: existingMeter.meter_number });
                                    axios.get(`http://localhost:8000/water/meters/${existingMeter.id}/latest-reading`)
                                        .then(res => {
                                            if (res.data) {
                                                formReading.setFieldsValue({ previous_reading: res.data.current_reading || 0.0 });
                                            }
                                        }).catch(() => {});
                                } else {
                                    formReading.setFieldsValue({ meter_number: '', previous_reading: 0.0 });
                                }
                            }}
                        >
                            {flats.map(f => (
                                <Select.Option key={f.id} value={f.id}>
                                    {f.block_name ? `${f.block_name} - ` : ''}{f.flat_number}
                                </Select.Option>
                            ))}
                        </Select>
                    </Form.Item>
                    <Form.Item name="meter_number" label="Meter Number / Name" rules={[{ required: true }]} tooltip="Enter name or ID of the meter (e.g. G1, 001)">
                        <Input placeholder="e.g. G1 or 001" />
                    </Form.Item>
                    <Form.Item name="previous_reading" label="Previous Reading" rules={[{ required: true }]}>
                        <InputNumber style={{ width: '100%' }} />
                    </Form.Item>
                    <Form.Item name="current_reading" label="Current Reading" rules={[{ required: true }]}>
                        <InputNumber style={{ width: '100%' }} />
                    </Form.Item>
                    <Button type="primary" htmlType="submit" block>Submit</Button>
                </Form>
            </Modal>

            {/* Source Modal */}
            <Modal title="Add Water Source" open={isSourceModalOpen} onCancel={() => setIsSourceModalOpen(false)} footer={null}>
                <Form form={formSource} onFinish={handleSourceSubmit} layout="vertical">
                    <Form.Item name="name" label="Source Name" rules={[{ required: true, message: 'Please enter source name' }]}>
                        <Input placeholder="e.g. Borewell 1, Municipal Connection" />
                    </Form.Item>
                    <Form.Item name="source_type" label="Source Type" rules={[{ required: true, message: 'Please select source type' }]}>
                        <Select placeholder="Select Type">
                            <Select.Option value="TANKER">Tanker</Select.Option>
                            <Select.Option value="MUNICIPAL">Municipal</Select.Option>
                        </Select>
                    </Form.Item>
                    <Form.Item name="description" label="Description">
                        <Input.TextArea placeholder="e.g. Private vendor supply or main municipal connection" />
                    </Form.Item>
                    <Button type="primary" htmlType="submit" block>Submit</Button>
                </Form>
            </Modal>

            {/* Common Area Meter Modal */}
            <Modal title="Add Common Area Meter" open={isMeterModalOpen} onCancel={() => setIsMeterModalOpen(false)} footer={null}>
                <Form form={formMeter} onFinish={handleMeterSubmit} layout="vertical">
                    <Form.Item name="meter_number" label="Common Area Meter Number / Name" rules={[{ required: true, message: 'Please enter meter name' }]}>
                        <Input placeholder="e.g. Garden Meter, Clubhouse Water" />
                    </Form.Item>
                    <Button type="primary" htmlType="submit" block>Submit</Button>
                </Form>
            </Modal>

            <Tabs defaultActiveKey="calculations" className="glass-card" style={{ padding: 20 }}>
                {showMeters && (
                    <Tabs.TabPane tab="📝 Meter Readings Sheet" key="sheet">
                        <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Text type="secondary">List of all flats autofilled. Enter the current reading below (saves automatically on blur).</Text>
                            <Button type="dashed" icon={<PlusOutlined />} onClick={() => setIsReadingModalOpen(true)}>Add Custom Reading</Button>
                        </div>
                        <Table
                            dataSource={readingsSheet}
                            columns={readingsSheetColumns}
                            rowKey={(record) => record.flat_id || record.meter_number}
                            loading={loadingSheet}
                            pagination={{ pageSize: 10 }}
                        />
                    </Tabs.TabPane>
                )}

                <Tabs.TabPane tab="📊 Bill Calculations" key="calculations">
                    {data ? (
                        <>
                            <Row gutter={16} style={{ marginBottom: 24 }}>
                                <Col span={6}>
                                    <Card>
                                        <Statistic
                                            title="Total Supply (KL)"
                                            value={data.total_supply_kl}
                                            prefix={<ThunderboltOutlined />}
                                        />
                                    </Card>
                                </Col>
                                <Col span={6}>
                                    <Card>
                                        <Statistic
                                            title="Total Cost"
                                            value={data.total_cost}
                                            precision={2}
                                            prefix="₹"
                                        />
                                    </Card>
                                </Col>
                                <Col span={6}>
                                    <Card>
                                        <Statistic
                                            title="Effective Rate / KL"
                                            value={data.cost_per_kl || 0}
                                            precision={2}
                                            prefix="₹"
                                            valueStyle={{ color: '#3f8600' }}
                                        />
                                    </Card>
                                </Col>
                                <Col span={6}>
                                    <Card>
                                        <Statistic
                                            title="Unmetered Loss (Diff)"
                                            value={data.water_difference}
                                            precision={2}
                                            suffix="KL"
                                            valueStyle={{ color: '#cf1322' }}
                                        />
                                    </Card>
                                </Col>
                            </Row>

                            <Card title="Bill Distribution">
                                <Table
                                    dataSource={data.bill_details}
                                    columns={columns}
                                    rowKey="flat_id"
                                    pagination={{ pageSize: 10 }}
                                />
                            </Card>
                        </>
                    ) : (
                        <Card style={{ textAlign: 'center', padding: 50 }}>
                            <ExperimentOutlined style={{ fontSize: 40, color: '#ccc' }} />
                            <p>No data available for this month. Ensure water supplies and meter readings are recorded first.</p>
                        </Card>
                    )}
                </Tabs.TabPane>

                <Tabs.TabPane tab="⚙️ Meters Configuration" key="config">
                    <Card title="Water Configuration Settings" style={{ marginBottom: 24 }}>
                        <Row gutter={24}>
                            <Col span={12}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', borderBottom: '1px solid #f0f0f0', paddingBottom: 16 }}>
                                    <div style={{ flex: 1 }}>
                                        <Text strong>Water Meters Exist in Community</Text>
                                        <br />
                                        <Text type="secondary" style={{ fontSize: '0.8rem' }}>Enable to collect readings and calculate charges dynamically.</Text>
                                    </div>
                                    <Switch 
                                        checked={showMeters}
                                        onChange={(checked) => handleUpdateWaterConfig('water_meters_exist', checked)}
                                    />
                                </div>
                            </Col>
                            <Col span={12}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', borderBottom: '1px solid #f0f0f0', paddingBottom: 16 }}>
                                    <div style={{ flex: 1 }}>
                                        <Text strong>Unmetered Water Distribution Type</Text>
                                        <br />
                                        <Text type="secondary" style={{ fontSize: '0.8rem' }}>Select how water costs are divided when meters do not exist or for shared usage.</Text>
                                    </div>
                                    <Select 
                                        value={settings ? settings.water_distribution_type : "EQUALLY"}
                                        onChange={(val) => handleUpdateWaterConfig('water_distribution_type', val)}
                                        style={{ width: 160, flexShrink: 0 }}
                                    >
                                        <Select.Option value="EQUALLY">Shared Equally</Select.Option>
                                        <Select.Option value="BY_SIZE">By Size of Flat (Sqft)</Select.Option>
                                    </Select>
                                </div>
                            </Col>
                        </Row>
                    </Card>

                    {showMeters && (
                        <>
                            <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                                <div>
                                    <Text strong>Flat Water Meters Check</Text>
                                    <br />
                                    <Text type="secondary">Verify if meters exist for each flat. Change name/number to configure. Saves automatically on blur.</Text>
                                </div>
                                <div style={{ display: 'flex', gap: 12 }}>
                                    <Button type="primary" icon={<SettingOutlined />} onClick={() => setIsMeterModalOpen(true)}>Add Common Area Meter</Button>
                                    <Button type="primary" danger icon={<DeleteOutlined />} onClick={handleResetWaterDb}>Clear Water DB</Button>
                                </div>
                            </div>
                            <Table
                                dataSource={readingsSheet}
                                columns={configMetersColumns}
                                rowKey={(record) => record.flat_id || record.meter_number}
                                pagination={{ pageSize: 10 }}
                            />
                        </>
                    )}
                    
                    {!showMeters && (
                        <div style={{ textAlign: 'center', padding: 24 }}>
                            <Button type="primary" danger icon={<DeleteOutlined />} onClick={handleResetWaterDb}>Clear Water DB</Button>
                        </div>
                    )}
                </Tabs.TabPane>
            </Tabs>
        </div>
    );
};

export default WaterDashboard;
