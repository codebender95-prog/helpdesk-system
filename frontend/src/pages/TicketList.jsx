import React, { useEffect, useState, useCallback } from 'react';
import api from '../api/axios.js';
import TicketCard from '../components/TicketCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../hooks/useSocket.js';

export default function TicketList() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ status: '', priority: '', assignedTo: '', search: '' });
  const isStaff = ['agent', 'admin'].includes(user?.role);

  const fetchTickets = useCallback(async () => {
    setLoading(true);
    const params = {};
    Object.entries(filters).forEach(([k, v]) => {
      if (v) params[k] = v;
    });
    const res = await api.get('/tickets', { params });
    setTickets(res.data.tickets);
    setLoading(false);
  }, [filters]);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  useSocket({
    'ticket:created': () => fetchTickets(),
    'ticket:updated': () => fetchTickets(),
  });

  return (
    <div className="page">
      <div className="page-header">
        <h1>Tickets</h1>
      </div>

      <div className="filter-bar">
        <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="on_hold">On Hold</option>
          <option value="resolved">Resolved</option>
          <option value="reopened">Reopened</option>
          <option value="closed">Closed</option>
        </select>

        <select value={filters.priority} onChange={(e) => setFilters({ ...filters, priority: e.target.value })}>
          <option value="">All Priorities</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        {isStaff && (
          <select value={filters.assignedTo} onChange={(e) => setFilters({ ...filters, assignedTo: e.target.value })}>
            <option value="">All Assignments</option>
            <option value="me">Assigned to Me</option>
          </select>
        )}

        <input
          type="text"
          placeholder="Search tickets…"
          value={filters.search}
          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
        />
      </div>

      {loading ? (
        <div className="page-loading">Loading tickets…</div>
      ) : tickets.length === 0 ? (
        <div className="empty-state">No tickets found matching these filters.</div>
      ) : (
        <div className="ticket-grid">
          {tickets.map((t) => (
            <TicketCard key={t._id} ticket={t} />
          ))}
        </div>
      )}
    </div>
  );
}
