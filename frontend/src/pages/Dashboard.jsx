import React, { useEffect, useState, useCallback } from 'react';
import api from '../api/axios.js';
import { useSocket } from '../hooks/useSocket.js';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchStats = useCallback(async () => {
    const res = await api.get('/tickets/stats/overview');
    setStats(res.data.stats);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  useSocket({
    'ticket:created': () => fetchStats(),
    'ticket:updated': () => fetchStats(),
    'sla:breach': (payload) => {
      setAlerts((prev) => [{ ...payload, at: new Date() }, ...prev].slice(0, 10));
      fetchStats();
    },
  });

  if (loading) return <div className="page-loading">Loading dashboard…</div>;

  const byStatus = Object.fromEntries((stats.byStatus || []).map((s) => [s._id, s.count]));
  const byPriority = Object.fromEntries((stats.byPriority || []).map((p) => [p._id, p.count]));

  return (
    <div className="page">
      <h1>Dashboard</h1>

      <div className="stat-grid">
        <StatCard label="Open Tickets" value={stats.openTickets} />
        <StatCard label="SLA Breached (Response)" value={stats.slaBreachedResponse} tone="danger" />
        <StatCard label="SLA Breached (Resolution)" value={stats.slaBreachedResolution} tone="danger" />
        <StatCard label="At Risk" value={stats.slaAtRisk} tone="warning" />
      </div>

      <div className="dashboard-grid">
        <div className="card">
          <h3>Tickets by Status</h3>
          <ul className="stat-list">
            {['open', 'in_progress', 'on_hold', 'resolved', 'closed', 'reopened'].map((s) => (
              <li key={s}>
                <span>{s.replace('_', ' ')}</span>
                <strong>{byStatus[s] || 0}</strong>
              </li>
            ))}
          </ul>
        </div>

        <div className="card">
          <h3>Tickets by Priority</h3>
          <ul className="stat-list">
            {['urgent', 'high', 'medium', 'low'].map((p) => (
              <li key={p}>
                <span>{p}</span>
                <strong>{byPriority[p] || 0}</strong>
              </li>
            ))}
          </ul>
        </div>

        <div className="card">
          <h3>Live SLA Breach Alerts</h3>
          {alerts.length === 0 ? (
            <p className="empty-state-small">No new breach alerts this session.</p>
          ) : (
            <ul className="alert-list">
              {alerts.map((a, idx) => (
                <li key={idx} className="alert alert-error">
                  Ticket {a.ticketNumber} breached its {a.type} SLA
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, tone }) {
  return (
    <div className={`stat-card ${tone ? `stat-${tone}` : ''}`}>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}
