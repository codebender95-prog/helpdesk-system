const express = require('express');
const {
  createTicket,
  getTickets,
  getTicketById,
  updateTicketStatus,
  assignTicket,
  updateTicket,
  getStats,
  deleteTicket,
} = require('../controllers/ticketController');
const { getComments, addComment } = require('../controllers/commentController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/stats/overview', authorize('agent', 'admin'), getStats);

router.route('/')
  .get(getTickets)
  .post(createTicket);

router.route('/:id')
  .get(getTicketById)
  .patch(authorize('agent', 'admin'), updateTicket)
  .delete(authorize('admin'), deleteTicket);

router.patch('/:id/status', updateTicketStatus);
router.patch('/:id/assign', authorize('agent', 'admin'), assignTicket);

// Threaded replies nested under a ticket
router.route('/:ticketId/comments')
  .get(getComments)
  .post(addComment);

module.exports = router;
