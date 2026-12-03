import React, { useEffect, useState } from 'react';
import { Table, Card, Tag, Typography } from 'antd';
import axios from 'axios';

const { Title } = Typography;

interface User {
    id: string;
    full_name: string;
    email: string;
    phone_number: string;
    role: string;
    is_active: boolean;
}

interface UserListProps {
    role?: string;
    title: string;
}

const UserList: React.FC<UserListProps> = ({ role, title }) => {
    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const fetchUsers = async () => {
            setLoading(true);
            try {
                const params = role ? { role } : {};
                const response = await axios.get('http://localhost:8000/users', { params });
                setUsers(response.data);
            } catch (error) {
                console.error(error);
            } finally {
                setLoading(false);
            }
        };
        fetchUsers();
    }, [role]);

    const columns = [
        { title: 'Name', dataIndex: 'full_name', key: 'full_name' },
        { title: 'Email', dataIndex: 'email', key: 'email' },
        { title: 'Phone', dataIndex: 'phone_number', key: 'phone_number' },
        {
            title: 'Role',
            dataIndex: 'role',
            key: 'role',
            render: (role: string) => (
                <Tag color={role === 'OWNER' ? 'blue' : role === 'ADMIN' ? 'red' : 'green'}>
                    {role}
                </Tag>
            )
        },
        {
            title: 'Status',
            dataIndex: 'is_active',
            key: 'is_active',
            render: (isActive: boolean) => (
                <Tag color={isActive ? 'success' : 'default'}>
                    {isActive ? 'Active' : 'Inactive'}
                </Tag>
            )
        }
    ];

    return (
        <Card title={title}>
            <Table
                dataSource={users}
                columns={columns}
                rowKey="id"
                loading={loading}
            />
        </Card>
    );
};

export default UserList;
