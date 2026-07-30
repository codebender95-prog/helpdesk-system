const cron = require('node-cron');
const Ticket = require('../models/Ticket');

/**
 * Runs every minute. Finds tickets whose response/resolution SLA has
 * newly breached and flips the persistent slaBreached flags so the
 * breach is recorded even after the due date has passed, and emits a
 * socket event so connected dashboards can show a live alert.
 */
const startSLAChecker = (io) => {
  cron.schedule('* * * * *', async () => {
    try {
      const now = new Date();

      // Response SLA breaches: no first response yet, past due, not yet flagged
      const responseBreaches = await Ticket.find({
        firstRespondedAt: null,
        'sla.responseDue': { $lt: now },
        'slaBreached.response': false,
        status: { $nin: ['closed'] },
      });

      for (const ticket of responseBreaches) {
        ticket.slaBreached.response = true;
        ticket.history.push({
          action: 'sla_breach',
          detail: 'Response SLA breached',
        });
        await ticket.save();
        if (io) io.emit('sla:breach', { ticketId: ticket._id, ticketNumber: ticket.ticketNumber, type: 'response' });
      }

      // Resolution SLA breaches: not resolved/closed yet, past due, not yet flagged
      const resolutionBreaches = await Ticket.find({
        status: { $nin: ['resolved', 'closed'] },
        'sla.resolutionDue': { $lt: now },
        'slaBreached.resolution': false,
      });

      for (const ticket of resolutionBreaches) {
        ticket.slaBreached.resolution = true;
        ticket.history.push({
          action: 'sla_breach',
          detail: 'Resolution SLA breached',
        });
        await ticket.save();
        if (io) io.emit('sla:breach', { ticketId: ticket._id, ticketNumber: ticket.ticketNumber, type: 'resolution' });
      }

      if (responseBreaches.length || resolutionBreaches.length) {
        console.log(
          `[SLA Checker] Flagged ${responseBreaches.length} response and ${resolutionBreaches.length} resolution breaches`
        );
      }
    } catch (err) {
      console.error('[SLA Checker] Error:', err.message);
    }
  });

  console.log('[SLA Checker] Scheduled to run every minute');
};

module.exports = startSLAChecker;
