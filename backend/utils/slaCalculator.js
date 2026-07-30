/**
 * SLA Calculator
 * Determines response/resolution targets based on ticket priority,
 * and computes due dates + breach/at-risk status.
 *
 * Targets are configurable via .env (minutes).
 */

const getSLAConfig = () => ({
  urgent: {
    response: parseInt(process.env.SLA_URGENT_RESPONSE || '15', 10),
    resolution: parseInt(process.env.SLA_URGENT_RESOLUTION || '240', 10),
  },
  high: {
    response: parseInt(process.env.SLA_HIGH_RESPONSE || '30', 10),
    resolution: parseInt(process.env.SLA_HIGH_RESOLUTION || '480', 10),
  },
  medium: {
    response: parseInt(process.env.SLA_MEDIUM_RESPONSE || '120', 10),
    resolution: parseInt(process.env.SLA_MEDIUM_RESOLUTION || '1440', 10),
  },
  low: {
    response: parseInt(process.env.SLA_LOW_RESPONSE || '480', 10),
    resolution: parseInt(process.env.SLA_LOW_RESOLUTION || '4320', 10),
  },
});

/**
 * Given a priority and a creation date, return the due dates for
 * first response and resolution.
 */
function calculateSLADueDates(priority, createdAt = new Date()) {
  const config = getSLAConfig();
  const target = config[priority] || config.medium;
  const created = new Date(createdAt);

  const responseDue = new Date(created.getTime() + target.response * 60 * 1000);
  const resolutionDue = new Date(created.getTime() + target.resolution * 60 * 1000);

  return { responseDue, resolutionDue };
}

/**
 * Compute the live SLA status of a ticket for display purposes.
 * Returns one of: 'met', 'on-track', 'at-risk', 'breached'
 * for both response and resolution stages.
 */
function computeSLAStatus(ticket) {
  const now = new Date();
  const result = {
    response: 'on-track',
    resolution: 'on-track',
  };

  // Response SLA
  if (ticket.firstRespondedAt) {
    result.response = new Date(ticket.firstRespondedAt) <= new Date(ticket.sla.responseDue)
      ? 'met'
      : 'breached-met-late';
  } else if (now > new Date(ticket.sla.responseDue)) {
    result.response = 'breached';
  } else if (ticket.sla.responseDue - now < 15 * 60 * 1000) {
    result.response = 'at-risk';
  }

  // Resolution SLA
  if (['resolved', 'closed'].includes(ticket.status)) {
    result.resolution = ticket.resolvedAt && new Date(ticket.resolvedAt) <= new Date(ticket.sla.resolutionDue)
      ? 'met'
      : 'breached-met-late';
  } else if (now > new Date(ticket.sla.resolutionDue)) {
    result.resolution = 'breached';
  } else if (ticket.sla.resolutionDue - now < 60 * 60 * 1000) {
    result.resolution = 'at-risk';
  }

  return result;
}

module.exports = { getSLAConfig, calculateSLADueDates, computeSLAStatus };
