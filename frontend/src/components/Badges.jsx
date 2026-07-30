import React from 'react';

const STATUS_LABELS = {
  open: 'Open',
  in_progress: 'In Progress',
  on_hold: 'On Hold',
  resolved: 'Resolved',
  closed: 'Closed',
  reopened: 'Reopened',
};

export function StatusBadge({ status }) {
  return <span className={`badge badge-status status-${status}`}>{STATUS_LABELS[status] || status}</span>;
}

export function PriorityBadge({ priority }) {
  return <span className={`badge badge-priority priority-${priority}`}>{priority}</span>;
}

/**
 * Shows the SLA state for either the "response" or "resolution" stage.
 * stage: 'response' | 'resolution'
 * slaStatus: the object returned by computeSLAStatus() on the backend
 */
export function SLABadge({ stage, slaStatus, dueDate }) {
  if (!slaStatus) return null;
  const state = slaStatus[stage];

  const labelMap = {
    met: 'Met',
    'breached-met-late': 'Met (late)',
    'on-track': 'On track',
    'at-risk': 'At risk',
    breached: 'Breached',
  };

  const dueLabel = dueDate ? new Date(dueDate).toLocaleString() : null;

  return (
    <span className={`badge badge-sla sla-${state}`} title={dueLabel ? `Due: ${dueLabel}` : undefined}>
      {stage === 'response' ? 'Response' : 'Resolution'}: {labelMap[state] || state}
    </span>
  );
}
