const asyncHandler = require('express-async-handler');
const Ticket = require('../models/Ticket');
const Comment = require('../models/Comment');
const { calculateSLADueDates, computeSLAStatus } = require('../utils/slaCalculator');

const populateFields = [
  { path: 'requester', select: 'name email avatarColor' },
  { path: 'assignedTo', select: 'name email avatarColor' },
];

// Helper: attach a live-computed SLA status to a ticket JSON object
const withSLAStatus = (ticketDoc) => {
  const obj = ticketDoc.toObject ? ticketDoc.toObject() : ticketDoc;
  obj.slaStatus = computeSLAStatus(obj);
  return obj;
};

// @desc    Create a new ticket
// @route   POST /api/tickets
// @access  Private (any authenticated user)
const createTicket = asyncHandler(async (req, res) => {
  const { subject, description, priority, category, tags } = req.body;

  if (!subject || !description) {
    res.status(400);
    throw new Error('Subject and description are required');
  }

  const now = new Date();
  const { responseDue, resolutionDue } = calculateSLADueDates(priority || 'medium', now);

  const ticket = await Ticket.create({
    subject,
    description,
    priority: priority || 'medium',
    category: category || 'general',
    tags: tags || [],
    requester: req.user._id,
    sla: { responseDue, resolutionDue },
    history: [
      {
        action: 'created',
        detail: `Ticket created with priority "${priority || 'medium'}"`,
        performedBy: req.user._id,
      },
    ],
  });

  const populated = await Ticket.findById(ticket._id).populate(populateFields);
  const io = req.app.get('io');
  if (io) io.emit('ticket:created', withSLAStatus(populated));

  res.status(201).json({ success: true, ticket: withSLAStatus(populated) });
});

// @desc    Get all tickets (role-scoped, filterable)
// @route   GET /api/tickets
// @access  Private
const getTickets = asyncHandler(async (req, res) => {
  const { status, priority, assignedTo, category, search, unassigned, breached, page = 1, limit = 20 } = req.query;

  const filter = {};

  // Customers can only see their own tickets. Agents/admins see everything
  // unless they filter down further.
  if (req.user.role === 'customer') {
    filter.requester = req.user._id;
  }

  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (category) filter.category = category;
  if (assignedTo) filter.assignedTo = assignedTo === 'me' ? req.user._id : assignedTo;
  if (unassigned === 'true') filter.assignedTo = null;
  if (search) filter.$text = { $search: search };

  const skip = (Number(page) - 1) * Number(limit);

  let tickets = await Ticket.find(filter)
    .populate(populateFields)
    .sort('-createdAt')
    .skip(skip)
    .limit(Number(limit));

  let withStatus = tickets.map(withSLAStatus);

  if (breached === 'true') {
    withStatus = withStatus.filter(
      (t) => t.slaStatus.response === 'breached' || t.slaStatus.resolution === 'breached'
    );
  }

  const total = await Ticket.countDocuments(filter);

  res.json({
    success: true,
    count: withStatus.length,
    total,
    page: Number(page),
    pages: Math.ceil(total / Number(limit)),
    tickets: withStatus,
  });
});

// @desc    Get a single ticket by ID (with SLA status)
// @route   GET /api/tickets/:id
// @access  Private
const getTicketById = asyncHandler(async (req, res) => {
  const ticket = await Ticket.findById(req.params.id)
    .populate(populateFields)
    .populate('history.performedBy', 'name avatarColor');

  if (!ticket) {
    res.status(404);
    throw new Error('Ticket not found');
  }

  if (req.user.role === 'customer' && String(ticket.requester._id) !== String(req.user._id)) {
    res.status(403);
    throw new Error('You do not have access to this ticket');
  }

  res.json({ success: true, ticket: withSLAStatus(ticket) });
});

// @desc    Update ticket status (lifecycle transitions)
// @route   PATCH /api/tickets/:id/status
// @access  Private (agent, admin) - customers may only reopen/close their own
const updateTicketStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const validStatuses = ['open', 'in_progress', 'on_hold', 'resolved', 'closed', 'reopened'];

  if (!validStatuses.includes(status)) {
    res.status(400);
    throw new Error(`Status must be one of: ${validStatuses.join(', ')}`);
  }

  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) {
    res.status(404);
    throw new Error('Ticket not found');
  }

  const isOwner = String(ticket.requester) === String(req.user._id);
  const isStaff = ['agent', 'admin'].includes(req.user.role);

  if (!isStaff && !isOwner) {
    res.status(403);
    throw new Error('You do not have permission to update this ticket');
  }
  // Customers can only reopen or close their own resolved ticket
  if (!isStaff && isOwner && !['reopened', 'closed'].includes(status)) {
    res.status(403);
    throw new Error('Customers may only reopen or close their own tickets');
  }

  const previousStatus = ticket.status;
  ticket.status = status;

  if (status === 'resolved' && !ticket.resolvedAt) {
    ticket.resolvedAt = new Date();
  }
  if (status === 'closed' && !ticket.closedAt) {
    ticket.closedAt = new Date();
  }
  if (status === 'reopened') {
    ticket.resolvedAt = null;
    ticket.closedAt = null;
  }

  ticket.history.push({
    action: 'status_changed',
    detail: `Status changed from "${previousStatus}" to "${status}"`,
    performedBy: req.user._id,
  });

  await ticket.save();
  const populated = await Ticket.findById(ticket._id).populate(populateFields);

  const io = req.app.get('io');
  if (io) io.emit('ticket:updated', withSLAStatus(populated));

  res.json({ success: true, ticket: withSLAStatus(populated) });
});

// @desc    Assign a ticket to an agent (or unassign)
// @route   PATCH /api/tickets/:id/assign
// @access  Private (agent, admin)
const assignTicket = asyncHandler(async (req, res) => {
  const { assignedTo } = req.body; // userId or null to unassign

  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) {
    res.status(404);
    throw new Error('Ticket not found');
  }

  const previousAssignee = ticket.assignedTo;
  ticket.assignedTo = assignedTo || null;

  if (assignedTo && ticket.status === 'open') {
    ticket.status = 'in_progress';
  }

  ticket.history.push({
    action: 'assigned',
    detail: assignedTo
      ? `Ticket assigned to agent ${assignedTo}${previousAssignee ? ` (previously ${previousAssignee})` : ''}`
      : 'Ticket unassigned',
    performedBy: req.user._id,
  });

  await ticket.save();
  const populated = await Ticket.findById(ticket._id).populate(populateFields);

  const io = req.app.get('io');
  if (io) io.emit('ticket:updated', withSLAStatus(populated));

  res.json({ success: true, ticket: withSLAStatus(populated) });
});

// @desc    Update priority/category/tags
// @route   PATCH /api/tickets/:id
// @access  Private (agent, admin)
const updateTicket = asyncHandler(async (req, res) => {
  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) {
    res.status(404);
    throw new Error('Ticket not found');
  }

  const { priority, category, tags, subject, description } = req.body;

  if (priority && priority !== ticket.priority) {
    ticket.priority = priority;
    // Recalculate SLA due dates based on new priority, anchored to original creation time
    const { responseDue, resolutionDue } = calculateSLADueDates(priority, ticket.createdAt);
    ticket.sla.responseDue = responseDue;
    ticket.sla.resolutionDue = resolutionDue;
    ticket.history.push({
      action: 'priority_changed',
      detail: `Priority changed to "${priority}"; SLA recalculated`,
      performedBy: req.user._id,
    });
  }

  if (category) ticket.category = category;
  if (tags) ticket.tags = tags;
  if (subject) ticket.subject = subject;
  if (description) ticket.description = description;

  await ticket.save();
  const populated = await Ticket.findById(ticket._id).populate(populateFields);

  const io = req.app.get('io');
  if (io) io.emit('ticket:updated', withSLAStatus(populated));

  res.json({ success: true, ticket: withSLAStatus(populated) });
});

// @desc    Dashboard stats (counts by status, SLA breaches, avg resolution time)
// @route   GET /api/tickets/stats/overview
// @access  Private (agent, admin)
const getStats = asyncHandler(async (req, res) => {
  const [statusCounts, priorityCounts, all] = await Promise.all([
    Ticket.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Ticket.aggregate([{ $group: { _id: '$priority', count: { $sum: 1 } } }]),
    Ticket.find({ status: { $nin: ['closed'] } }),
  ]);

  let breachedResponse = 0;
  let breachedResolution = 0;
  let atRisk = 0;

  all.forEach((t) => {
    const s = computeSLAStatus(t);
    if (s.response === 'breached') breachedResponse += 1;
    if (s.resolution === 'breached') breachedResolution += 1;
    if (s.response === 'at-risk' || s.resolution === 'at-risk') atRisk += 1;
  });

  res.json({
    success: true,
    stats: {
      byStatus: statusCounts,
      byPriority: priorityCounts,
      slaBreachedResponse: breachedResponse,
      slaBreachedResolution: breachedResolution,
      slaAtRisk: atRisk,
      openTickets: all.length,
    },
  });
});

// @desc    Delete a ticket (admin only, rarely used - mostly for test data cleanup)
// @route   DELETE /api/tickets/:id
// @access  Private (admin)
const deleteTicket = asyncHandler(async (req, res) => {
  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) {
    res.status(404);
    throw new Error('Ticket not found');
  }
  await Comment.deleteMany({ ticket: ticket._id });
  await ticket.deleteOne();
  res.json({ success: true, message: 'Ticket deleted' });
});

module.exports = {
  createTicket,
  getTickets,
  getTicketById,
  updateTicketStatus,
  assignTicket,
  updateTicket,
  getStats,
  deleteTicket,
};
