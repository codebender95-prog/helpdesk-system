import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api/axios.js';
import { StatusBadge, PriorityBadge, SLABadge } from '../components/Badges.jsx';
import CommentThread from '../components/CommentThread.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../hooks/useSocket.js';

const STATUS_OPTIONS = ['open', 'in_progress', 'on_hold', 'resolved', 'closed', 'reopened'];

export default function TicketDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const isStaff = ['agent', 'admin'].includes(user?.role);

  const [ticket, setTicket] = useState(null);
  const [comments, setComments] = useState([]);
  const [agents, setAgents] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchTicket = useCallback(async () => {
    const res = await api.get(`/tickets/${id}`);
    setTicket(res.data.ticket);
  }, [id]);

  const fetchComments = useCallback(async () => {
    const res = await api.get(`/tickets/${id}/comments`);
    setComments(res.data.comments);
  }, [id]);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchTicket(), fetchComments()])
      .catch((err) => setError(err.response?.data?.message || 'Failed to load ticket'))
      .finally(() => setLoading(false));
  }, [fetchTicket, fetchComments]);

  useEffect(() => {
    if (isStaff) {
      api.get('/users', { params: { role: 'agent', active: true } }).then((res) => setAgents(res.data.users));
    }
  }, [isStaff]);

  useSocket({
    'ticket:updated': (updated) => {
      if (updated._id === id) setTicket(updated);
    },
    'comment:created': (payload) => {
      if (payload.ticketId === id) fetchComments();
    },
    'sla:breach': (payload) => {
      if (payload.ticketId === id) fetchTicket();
    },
  });

  const handleStatusChange = async (status) => {
    const res = await api.patch(`/tickets/${id}/status`, { status });
    setTicket(res.data.ticket);
  };

  const handleAssign = async (assignedTo) => {
    const res = await api.patch(`/tickets/${id}/assign`, { assignedTo: assignedTo || null });
    setTicket(res.data.ticket);
  };

  const handlePriorityChange = async (priority) => {
    const res = await api.patch(`/tickets/${id}`, { priority });
    setTicket(res.data.ticket);
  };

  const postComment = async ({ body, parent = null, isInternalNote = false }) => {
    await api.post(`/tickets/${id}/comments`, { body, parent, isInternalNote });
    await fetchComments();
    await fetchTicket();
  };

  const handleTopLevelSubmit = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    await postComment({ body: newComment, isInternalNote: isInternal });
    setNewComment('');
    setIsInternal(false);
  };

  if (loading) return <div className="page-loading">Loading ticket…</div>;
  if (error) return <div className="page"><div className="alert alert-error">{error}</div></div>;
  if (!ticket) return null;

  return (
    <div className="page ticket-detail">
      <div className="ticket-detail-header">
        <div>
          <span className="ticket-number">{ticket.ticketNumber}</span>
          <h1>{ticket.subject}</h1>
        </div>
        <div className="badge-row">
          <StatusBadge status={ticket.status} />
          <PriorityBadge priority={ticket.priority} />
        </div>
      </div>

      <div className="sla-panel">
        <SLABadge stage="response" slaStatus={ticket.slaStatus} dueDate={ticket.sla.responseDue} />
        <SLABadge stage="resolution" slaStatus={ticket.slaStatus} dueDate={ticket.sla.resolutionDue} />
      </div>

      <div className="ticket-detail-grid">
        <div className="ticket-main">
          <div className="card">
            <h3>Description</h3>
            <p className="ticket-description">{ticket.description}</p>
            <div className="ticket-info-row">
              <span>Requester: <strong>{ticket.requester?.name}</strong> ({ticket.requester?.email})</span>
              <span>Category: <strong>{ticket.category}</strong></span>
              <span>Created: {new Date(ticket.createdAt).toLocaleString()}</span>
            </div>
          </div>

          <div className="card">
            <h3>Conversation</h3>
            <div className="comment-list">
              {comments.length === 0 ? (
                <p className="empty-state-small">No replies yet.</p>
              ) : (
                comments.map((c) => (
                  <CommentThread key={c._id} comment={c} onReply={postComment} isStaff={isStaff} />
                ))
              )}
            </div>

            <form className="reply-form top-level" onSubmit={handleTopLevelSubmit}>
              <textarea
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Write a reply…"
                rows={3}
                required
              />
              {isStaff && (
                <label className="checkbox-label">
                  <input type="checkbox" checked={isInternal} onChange={(e) => setIsInternal(e.target.checked)} />
                  Internal note (hidden from customer)
                </label>
              )}
              <button type="submit" className="btn btn-primary">Post Reply</button>
            </form>
          </div>
        </div>

        <div className="ticket-sidebar">
          <div className="card">
            <h3>Lifecycle</h3>
            <label>Status</label>
            <select value={ticket.status} onChange={(e) => handleStatusChange(e.target.value)}>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{s.replace('_', ' ')}</option>
              ))}
            </select>

            {isStaff && (
              <>
                <label>Priority</label>
                <select value={ticket.priority} onChange={(e) => handlePriorityChange(e.target.value)}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>

                <label>Assigned To</label>
                <select value={ticket.assignedTo?._id || ''} onChange={(e) => handleAssign(e.target.value)}>
                  <option value="">Unassigned</option>
                  {agents.map((a) => (
                    <option key={a._id} value={a._id}>{a.name}</option>
                  ))}
                </select>
              </>
            )}
          </div>

          <div className="card">
            <h3>History</h3>
            <ul className="history-list">
              {ticket.history?.slice().reverse().map((h, idx) => (
                <li key={idx}>
                  <span className="history-detail">{h.detail}</span>
                  <span className="history-time">{new Date(h.at).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
