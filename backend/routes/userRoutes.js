const express = require('express');
const { getUsers, createStaffUser, updateUser } = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/', authorize('agent', 'admin'), getUsers);
router.post('/', authorize('admin'), createStaffUser);
router.put('/:id', authorize('admin'), updateUser);

module.exports = router;
