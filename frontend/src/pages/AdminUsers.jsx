import React, { useEffect, useState } from 'react';
import api from '../api/axios.js';

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'agent', department: '' });
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    const res = await api.get('/users');
    setUsers(res.data.users);
    setLoading(false);
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setCreating(true);
    try {
      await api.post('/users', form);
      setForm({ name: '', email: '', password: '', role: 'agent', department: '' });
      await fetchUsers();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create user');
    } finally {
      setCreating(false);
    }
  };

  const toggleActive = async (u) => {
    await api.put(`/users/${u._id}`, { isActive: !u.isActive });
    fetchUsers();
  };

  const changeRole = async (u, role) => {
    await api.put(`/users/${u._id}`, { role });
    fetchUsers();
  };

  return (
    <div className="page">
      <h1>User Management</h1>

      <div className="card">
        <h3>Create Agent / Admin Account</h3>
        <form className="form form-inline" onSubmit={handleCreate}>
          {error && <div className="alert alert-error">{error}</div>}
          <input name="name" placeholder="Full name" value={form.name} onChange={handleChange} required />
          <input type="email" name="email" placeholder="Email" value={form.email} onChange={handleChange} required />
          <input type="password" name="password" placeholder="Password" value={form.password} onChange={handleChange} minLength={6} required />
          <select name="role" value={form.role} onChange={handleChange}>
            <option value="agent">Agent</option>
            <option value="admin">Admin</option>
          </select>
          <input name="department" placeholder="Department" value={form.department} onChange={handleChange} />
          <button type="submit" className="btn btn-primary" disabled={creating}>
            {creating ? 'Creating…' : 'Create'}
          </button>
        </form>
      </div>

      <div className="card">
        <h3>All Users</h3>
        {loading ? (
          <p>Loading…</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Department</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>
                    <select value={u.role} onChange={(e) => changeRole(u, e.target.value)}>
                      <option value="customer">customer</option>
                      <option value="agent">agent</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td>{u.department}</td>
                  <td>{u.isActive ? 'Active' : 'Deactivated'}</td>
                  <td>
                    <button className="btn-link" onClick={() => toggleActive(u)}>
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
