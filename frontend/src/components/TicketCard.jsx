import React from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge, PriorityBadge, SLABadge } from './Badges.jsx';

export default function TicketCard({ ticket }) {
  return (
    <Link to={`/tickets/${ticket._id}`} className="ticket-card">
      <div className="ticket-card-top">
        <span className="ticket-number">{ticket.ticketNumber}</span>
        <PriorityBadge priority={ticket.priority} />
      </div>
      <h3 className="ticket-subject">{ticket.subject}</h3>
      <p className="ticket-snippet">{ticket.description?.slice(0, 120)}{ticket.description?.length > 120 ? '…' : ''}</p>
      <div className="ticket-card-bottom">
        <StatusBadge status={ticket.status} />
        <SLABadge stage="response" slaStatus={ticket.slaStatus} dueDate={ticket.sla?.responseDue} />
        <SLABadge stage="resolution" slaStatus={ticket.slaStatus} dueDate={ticket.sla?.resolutionDue} />
      </div>
      <div className="ticket-card-meta">
        <span>Requester: {ticket.requester?.name || 'Unknown'}</span>
        <span>Assigned: {ticket.assignedTo?.name || 'Unassigned'}</span>
        <span>{new Date(ticket.createdAt).toLocaleDateString()}</span>
      </div>
    </Link>
  );
}
