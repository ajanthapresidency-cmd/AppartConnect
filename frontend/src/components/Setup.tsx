import React, { useState } from 'react';
import { Card, Form, Input, Button, Typography, Steps, message } from 'antd';
import { UserOutlined, HomeOutlined, PhoneOutlined, MailOutlined, EnvironmentOutlined } from '@ant-design/icons';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const { Title, Text } = Typography;

interface SetupProps {
    onComplete: () => void;
}

const Setup: React.FC<SetupProps> = ({ onComplete }) => {
    const { updateCommunityName } = useAuth();
    const [currentStep, setCurrentStep] = useState(0);
    const [loading, setLoading] = useState(false);
    const [form] = Form.useForm();
    const [blocks, setBlocks] = useState<{ name: string, id?: string }[]>([{ name: 'Block A' }]);
    // Flat config state: Map block index to config details and generated names
    const [blockConfigs, setBlockConfigs] = useState<{
        [key: number]: {
            floors: number,
            flatsPerFloor: number,
            generatedNames: string[]
        }
    }>({});

    // Which block is currently being configured
    const [activeBlockIndex, setActiveBlockIndex] = useState<number>(0);

    const onFinishSetup = async (values: any) => {
        setLoading(true);
        try {
            await axios.post('http://localhost:8000/system/setup', {
                admin_name: values.admin_name,
                admin_phone: values.admin_phone,
                admin_email: values.admin_email,
                community_name: values.community_name,
                community_address: values.community_address,
                city: values.city,
            });
            updateCommunityName(values.community_name);
            message.success('Society created! You can now log in with your phone number.');
            setCurrentStep(1);
        } catch (error) {
            console.error(error);
            message.error('Setup failed. System may already be initialized.');
        } finally {
            setLoading(false);
        }
    };

    // Block Management
    const handleAddBlock = () => {
        setBlocks([...blocks, { name: `Block ${String.fromCharCode(65 + blocks.length)}` }]);
    };

    const handleBlockChange = (index: number, val: string) => {
        const newBlocks = [...blocks];
        newBlocks[index].name = val;
        setBlocks(newBlocks);
    };

    const handleRemoveBlock = (index: number) => {
        const newBlocks = [...blocks];
        newBlocks.splice(index, 1);
        setBlocks(newBlocks);
    }

    const onFinishBlocks = async () => {
        setLoading(true);
        try {
            const createdBlocks = [];
            for (const block of blocks) {
                if (block.name.trim() !== "") {
                    // Try to create or find block (simple implementation assumes Create always)
                    // In real app we might verify if it exists
                    const res = await axios.post('http://localhost:8000/blocks', { name: block.name });
                    createdBlocks.push({ name: block.name, id: res.data.id });
                }
            }
            setBlocks(createdBlocks);

            // Initialize flat configs
            const initialConfigs: any = {};
            createdBlocks.forEach((_, idx) => {
                initialConfigs[idx] = { floors: 5, flatsPerFloor: 4, generatedNames: [] }; // Default strings
                initialConfigs[idx].generatedNames = generateNames(idx, initialConfigs[idx].floors, initialConfigs[idx].flatsPerFloor);
            });
            setBlockConfigs(initialConfigs);

            message.success('Blocks created!');
            setCurrentStep(2);
            setActiveBlockIndex(0);
        } catch (error) {
            console.error(error);
            message.error('Failed to create blocks.');
        } finally {
            setLoading(false);
        }
    };

    // Flat Creation Logic
    const generateNames = (idx: number, floors: number, flatsPerFloor: number) => {
        const names = [];
        for (let f = 1; f <= floors; f++) {
            for (let u = 1; u <= flatsPerFloor; u++) {
                names.push(`${f}${String(u).padStart(2, '0')}`);
            }
        }
        return names;
    };

    const updateBlockConfig = (idx: number, field: 'floors' | 'flatsPerFloor', val: number) => {
        const current = blockConfigs[idx];
        const newFloors = field === 'floors' ? val : current.floors;
        const newPerFloor = field === 'flatsPerFloor' ? val : current.flatsPerFloor;

        setBlockConfigs({
            ...blockConfigs,
            [idx]: {
                ...current,
                [field]: val,
                generatedNames: generateNames(idx, newFloors, newPerFloor)
            }
        });
    };

    const handleNameChange = (blockIdx: number, userValue: string, flatIdx: number) => {
        const currentConfig = blockConfigs[blockIdx];
        const newNames = [...currentConfig.generatedNames];
        newNames[flatIdx] = userValue;

        // Smart Suggestion Logic: Only if editing the FIRST flat (index 0)
        if (flatIdx === 0 && userValue.length > 0) {
            const match = userValue.match(/^(.*?)(\d+)$/);
            if (match) {
                const prefix = match[1];
                const numStr = match[2];

                if (numStr.length >= 3) {
                    const floorPart = numStr.slice(0, -2);
                    const floorVal = parseInt(floorPart, 10);
                    if (!isNaN(floorVal)) {
                        const offset = floorVal - 1; // Flat 0 corresponds to Floor 1
                        for (let i = 1; i < newNames.length; i++) {
                            const u = (i % currentConfig.flatsPerFloor) + 1;
                            const f = Math.floor(i / currentConfig.flatsPerFloor) + 1;
                            const unitStr = String(u).padStart(2, '0');
                            const floorStr = String(f + offset);
                            newNames[i] = `${prefix}${floorStr}${unitStr}`;
                        }
                    }
                } else if (numStr.length === 2) {
                    for (let i = 1; i < newNames.length; i++) {
                        const u = (i % currentConfig.flatsPerFloor) + 1;
                        const unitStr = String(u).padStart(2, '0');
                        newNames[i] = `${prefix}${unitStr}`;
                    }
                }
            }
        }

        setBlockConfigs({
            ...blockConfigs,
            [blockIdx]: {
                ...currentConfig,
                generatedNames: newNames
            }
        });
    };

    const finalFinish = async () => {
        setLoading(true);
        try {
            for (let i = 0; i < blocks.length; i++) {
                const block = blocks[i];
                const config = blockConfigs[i];
                if (block.id && config && config.generatedNames.length > 0) {
                    await axios.post('http://localhost:8000/flats/list', {
                        block_id: block.id,
                        flat_names: config.generatedNames
                    });
                }
            }
            message.success('All set up!');
            onComplete();
        } catch (error) {
            message.error('Failed to save flats.');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', background: '#f5f5f5', padding: 20 }}>
            <Card style={{ width: 900, boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
                <div style={{ textAlign: 'center', marginBottom: 24 }}>
                    <Title level={2}>Welcome - Setup</Title>
                </div>

                <Steps current={currentStep} items={[
                    { title: 'Details' },
                    { title: 'Blocks' },
                    { title: 'Flats' },
                ]} style={{ marginBottom: 24 }} />

                {currentStep === 0 && (
                    <Form
                        form={form}
                        name="setup"
                        layout="vertical"
                        onFinish={onFinishSetup}
                    >
                        <div style={{ textAlign: 'center', marginBottom: 20 }}>
                            <div style={{ fontSize: '3rem' }}>🏢</div>
                            <div style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>Welcome to ApartConnect</div>
                            <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: 4 }}>First-time setup — configure your society</div>
                        </div>
                        <Form.Item name="admin_name" label="Your Full Name" rules={[{ required: true, message: 'Please input your name!' }]}>
                            <Input prefix={<UserOutlined />} placeholder="e.g., Rajesh Kumar" size="large" />
                        </Form.Item>
                        <Form.Item name="admin_phone" label="Your Mobile Number (used for login)" rules={[{ required: true, message: 'Phone number is required!' }]}>
                            <Input prefix={<PhoneOutlined />} placeholder="+91 98765 43210" size="large" />
                        </Form.Item>
                        <Form.Item name="admin_email" label="Email (optional)">
                            <Input prefix={<MailOutlined />} placeholder="admin@society.com" size="large" />
                        </Form.Item>
                        <Form.Item name="community_name" label="Society / Community Name" rules={[{ required: true, message: 'Please input community name!' }]}>
                            <Input prefix={<HomeOutlined />} placeholder="e.g., Green Valley Apartments" size="large" />
                        </Form.Item>
                        <Form.Item name="community_address" label="Address">
                            <Input.TextArea placeholder="Full address of the society" rows={2} />
                        </Form.Item>
                        <Form.Item name="city" label="City">
                            <Input prefix={<EnvironmentOutlined />} placeholder="e.g., Bangalore" size="large" />
                        </Form.Item>
                        <Button type="primary" htmlType="submit" block loading={loading} size="large">Next →</Button>
                    </Form>
                )}

                {currentStep === 1 && (
                    <div>
                        <Title level={4}>Define Blocks / Towers</Title>
                        <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
                            Add the names of all blocks in your community.
                        </Text>
                        <div style={{ marginBottom: 16 }}>
                            {blocks.map((block, index) => (
                                <div key={index} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                                    <Input value={block.name} onChange={(e) => handleBlockChange(index, e.target.value)} />
                                    {blocks.length > 1 && (
                                        <Button danger onClick={() => handleRemoveBlock(index)}>X</Button>
                                    )}
                                </div>
                            ))}
                        </div>
                        <Button type="dashed" block onClick={handleAddBlock} style={{ marginBottom: 16 }}>+ Add Block</Button>
                        <Button type="primary" block onClick={onFinishBlocks} loading={loading}>Next</Button>
                    </div>
                )}

                {currentStep === 2 && (
                    <div style={{ display: 'flex', gap: 24 }}>
                        {/* Left: Block List Sidebar */}
                        <div style={{ width: 200, borderRight: '1px solid #eee', paddingRight: 16 }}>
                            <Title level={5}>Blocks</Title>
                            {blocks.map((block, idx) => (
                                <Button
                                    key={idx}
                                    type={activeBlockIndex === idx ? 'primary' : 'text'}
                                    block
                                    style={{ textAlign: 'left', marginBottom: 8 }}
                                    onClick={() => setActiveBlockIndex(idx)}
                                >
                                    {block.name}
                                </Button>
                            ))}

                            <div style={{ marginTop: 40 }}>
                                <Button type="primary" block size="large" onClick={finalFinish} loading={loading}>
                                    Finish & Save
                                </Button>
                            </div>
                        </div>

                        {/* Right: Config Area */}
                        <div style={{ flex: 1 }}>
                            {blocks[activeBlockIndex] && (
                                <div>
                                    <Title level={4}>Configure {blocks[activeBlockIndex].name}</Title>

                                    <div style={{ display: 'flex', gap: 16, marginBottom: 24, padding: 16, background: '#fafafa', borderRadius: 8 }}>
                                        <div>
                                            <label>Floors</label>
                                            <Input
                                                type="number"
                                                min={1}
                                                value={blockConfigs[activeBlockIndex]?.floors}
                                                onChange={(e) => updateBlockConfig(activeBlockIndex, 'floors', parseInt(e.target.value) || 0)}
                                            />
                                        </div>
                                        <div>
                                            <label>Flats per Floor</label>
                                            <Input
                                                type="number"
                                                min={1}
                                                value={blockConfigs[activeBlockIndex]?.flatsPerFloor}
                                                onChange={(e) => updateBlockConfig(activeBlockIndex, 'flatsPerFloor', parseInt(e.target.value) || 0)}
                                            />
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'end' }}>
                                            {/* Trigger gen primarily happens on change, but button clarifies action */}
                                            <Button onClick={() => updateBlockConfig(activeBlockIndex, 'floors', blockConfigs[activeBlockIndex]?.floors)}>Regenerate Grid</Button>
                                        </div>
                                    </div>

                                    <Title level={5}>Flat Preview</Title>
                                    <Text type="secondary" style={{ marginBottom: 16, display: 'block' }}>
                                        Tip: Edit the first flat (e.g. 101) to "A-101" to auto-update the rest!
                                    </Text>

                                    <div style={{ maxHeight: 400, overflowY: 'auto' }}>
                                        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${blockConfigs[activeBlockIndex]?.flatsPerFloor || 4}, 1fr)`, gap: 8 }}>
                                            {blockConfigs[activeBlockIndex]?.generatedNames.map((name, fIdx) => (
                                                <Input
                                                    key={fIdx}
                                                    value={name}
                                                    onChange={(e) => handleNameChange(activeBlockIndex, e.target.value, fIdx)}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </Card>
        </div>
    );
};
export default Setup;
