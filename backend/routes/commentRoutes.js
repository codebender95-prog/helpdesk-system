const express = require('express');
const { editComment, deleteComment } = require('../controllers/commentController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.route('/:id')
  .put(editComment)
  .delete(deleteComment);

module.exports = router;
