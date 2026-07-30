const asyncHandler = require('express-async-handler');
const Comment = require('../models/Comment');
const Ticket = require('../models/Ticket');

// @desc    Get all comments (threaded) for a ticket
// @route   GET /api/tickets/:ticketId/comments
// @access  Private
const getComments = asyncHandler(async (req, res) => {
  const ticket = await Ticket.findById(req.params.ticketId);
  if (!ticket) {
    res.status(404);
    throw new Error('Ticket not found');
  }

  if (req.user.role === 'customer' && String(ticket.requester) !== String(req.user._id)) {
    res.status(403);
    throw new Error('You do not have access to this ticket');
  }

  const filter = { ticket: req.params.ticketId };
  // Customers never see internal agent-only notes
  if (req.user.role === 'customer') {
    filter.isInternalNote = false;
  }

  const flatComments = await Comment.find(filter)
    .populate('author', 'name role avatarColor')
    .sort('createdAt');

  // Build a threaded tree: top-level comments with nested replies
  const byId = {};
  flatComments.forEach((c) => {
    byId[c._id] = { ...c.toObject(), replies: [] };
  });

  const tree = [];
  flatComments.forEach((c) => {
    const node = byId[c._id];
    if (c.parent && byId[c.parent]) {
      byId[c.parent].replies.push(node);
    } else {
      tree.push(node);
    }
  });

  res.json({ success: true, count: flatComments.length, comments: tree });
});

// @desc    Add a comment or reply to a ticket
// @route   POST /api/tickets/:ticketId/comments
// @access  Private
const addComment = asyncHandler(async (req, res) => {
  const { body, parent, isInternalNote } = req.body;

  if (!body || !body.trim()) {
    res.status(400);
    throw new Error('Comment body is required');
  }

  const ticket = await Ticket.findById(req.params.ticketId);
  if (!ticket) {
    res.status(404);
    throw new Error('Ticket not found');
  }

  const isStaff = ['agent', 'admin'].includes(req.user.role);
  const isOwner = String(ticket.requester) === String(req.user._id);

  if (!isStaff && !isOwner) {
    res.status(403);
    throw new Error('You do not have access to this ticket');
  }

  // Only staff can post internal notes
  const internal = isStaff && isInternalNote === true;

  if (parent) {
    const parentComment = await Comment.findById(parent);
    if (!parentComment || String(parentComment.ticket) !== String(ticket._id)) {
      res.status(400);
      throw new Error('Invalid parent comment');
    }
  }

  const comment = await Comment.create({
    ticket: ticket._id,
    author: req.user._id,
    parent: parent || null,
    body,
    isInternalNote: internal,
  });

  // Track first agent response for SLA response-time purposes
  if (isStaff && !ticket.firstRespondedAt && !internal) {
    ticket.firstRespondedAt = new Date();
    ticket.history.push({
      action: 'first_response',
      detail: 'Agent posted the first response',
      performedBy: req.user._id,
    });
    // Auto-move a fresh ticket into progress once an agent replies
    if (ticket.status === 'open') ticket.status = 'in_progress';
    await ticket.save();
  }

  // A customer reply on a resolved ticket automatically reopens it
  if (!isStaff && isOwner && ticket.status === 'resolved') {
    ticket.status = 'reopened';
    ticket.history.push({
      action: 'status_changed',
      detail: 'Ticket automatically reopened after customer reply',
      performedBy: req.user._id,
    });
    await ticket.save();
  }

  const populated = await Comment.findById(comment._id).populate('author', 'name role avatarColor');

  const io = req.app.get('io');
  if (io) io.emit('comment:created', { ticketId: ticket._id, comment: populated });

  res.status(201).json({ success: true, comment: populated });
});

// @desc    Edit a comment (author only)
// @route   PUT /api/comments/:id
// @access  Private
const editComment = asyncHandler(async (req, res) => {
  const comment = await Comment.findById(req.params.id);
  if (!comment) {
    res.status(404);
    throw new Error('Comment not found');
  }

  if (String(comment.author) !== String(req.user._id)) {
    res.status(403);
    throw new Error('You can only edit your own comments');
  }

  comment.body = req.body.body || comment.body;
  comment.isEdited = true;
  comment.editedAt = new Date();
  await comment.save();

  res.json({ success: true, comment });
});

// @desc    Delete a comment (author or admin)
// @route   DELETE /api/comments/:id
// @access  Private
const deleteComment = asyncHandler(async (req, res) => {
  const comment = await Comment.findById(req.params.id);
  if (!comment) {
    res.status(404);
    throw new Error('Comment not found');
  }

  const isAuthor = String(comment.author) === String(req.user._id);
  if (!isAuthor && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('You do not have permission to delete this comment');
  }

  await Comment.deleteMany({ $or: [{ _id: comment._id }, { parent: comment._id }] });
  res.json({ success: true, message: 'Comment deleted' });
});

module.exports = { getComments, addComment, editComment, deleteComment };
