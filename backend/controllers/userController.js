const asyncHandler = require('express-async-handler');
const User = require('../models/User');

// @desc    Get all users (optionally filter by role) - for assignment dropdowns etc.
// @route   GET /api/users?role=agent
// @access  Private (agent, admin)
const getUsers = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.active) filter.isActive = req.query.active === 'true';

  const users = await User.find(filter).select('-password').sort('name');
  res.json({ success: true, count: users.length, users });
});

// @desc    Create an agent or admin account
// @route   POST /api/users
// @access  Private (admin)
const createStaffUser = asyncHandler(async (req, res) => {
  const { name, email, password, role, department } = req.body;

  if (!name || !email || !password) {
    res.status(400);
    throw new Error('Please provide name, email, and password');
  }

  const exists = await User.findOne({ email: email.toLowerCase() });
  if (exists) {
    res.status(400);
    throw new Error('A user with this email already exists');
  }

  const user = await User.create({
    name,
    email,
    password,
    role: ['agent', 'admin', 'customer'].includes(role) ? role : 'agent',
    department: department || 'General',
  });

  res.status(201).json({ success: true, user: user.toSafeObject() });
});

// @desc    Update a user's role/status/department
// @route   PUT /api/users/:id
// @access  Private (admin)
const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  const { role, isActive, department, name } = req.body;
  if (role) user.role = role;
  if (typeof isActive === 'boolean') user.isActive = isActive;
  if (department) user.department = department;
  if (name) user.name = name;

  await user.save();
  res.json({ success: true, user: user.toSafeObject() });
});

module.exports = { getUsers, createStaffUser, updateUser };
