import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <div className="navbar-brand">
        <Link to="/tickets">🎫 HelpDesk</Link>
      </div>
      <div className="navbar-links">
        <Link to="/tickets">Tickets</Link>
        {['agent', 'admin'].includes(user.role) && <Link to="/dashboard">Dashboard</Link>}
        {user.role === 'admin' && <Link to="/admin/users">Users</Link>}
        <Link to="/tickets/new">+ New Ticket</Link>
      </div>
      <div className="navbar-user">
        <span className="avatar" style={{ background: user.avatarColor }}>
          {user.name.charAt(0).toUpperCase()}
        </span>
        <span className="user-name">
          {user.name} <small>({user.role})</small>
        </span>
        <button className="btn-link" onClick={handleLogout}>Logout</button>
      </div>
    </nav>
  );
}
