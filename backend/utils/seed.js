/**
 * Seed script - creates demo users and tickets for quick local testing.
 * Run with: npm run seed
 */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Ticket = require('../models/Ticket');
const Comment = require('../models/Comment');
require('../models/Counter');
const { calculateSLADueDates } = require('./slaCalculator');

const run = async () => {
  await connectDB();

  console.log('Clearing existing demo data...');
  await Promise.all([User.deleteMany({}), Ticket.deleteMany({}), Comment.deleteMany({})]);

  console.log('Creating users...');
  const admin = await User.create({
    name: 'Ava Admin',
    email: 'admin@helpdesk.test',
    password: 'password123',
    role: 'admin',
    department: 'Operations',
  });

  const agent1 = await User.create({
    name: 'Sam Agent',
    email: 'sam@helpdesk.test',
    password: 'password123',
    role: 'agent',
    department: 'Technical Support',
  });

  const agent2 = await User.create({
    name: 'Priya Support',
    email: 'priya@helpdesk.test',
    password: 'password123',
    role: 'agent',
    department: 'Billing',
  });

  const customer1 = await User.create({
    name: 'Jordan Customer',
    email: 'jordan@example.test',
    password: 'password123',
    role: 'customer',
  });

  const customer2 = await User.create({
    name: 'Riley Client',
    email: 'riley@example.test',
    password: 'password123',
    role: 'customer',
  });

  console.log('Creating tickets...');
  const ticketDefs = [
    {
      subject: 'Cannot log into my account',
      description: 'I keep getting an "invalid credentials" error even after resetting my password.',
      priority: 'urgent',
      category: 'account',
      requester: customer1._id,
      assignedTo: agent1._id,
      status: 'in_progress',
    },
    {
      subject: 'Invoice shows incorrect amount',
      description: 'My March invoice charged me twice for the same subscription period.',
      priority: 'high',
      category: 'billing',
      requester: customer2._id,
      assignedTo: agent2._id,
      status: 'open',
    },
    {
      subject: 'Feature request: dark mode',
      description: 'Would love a dark mode option for the dashboard to reduce eye strain at night.',
      priority: 'low',
      category: 'feature_request',
      requester: customer1._id,
      assignedTo: null,
      status: 'open',
    },
    {
      subject: 'App crashes when exporting reports',
      description: 'Every time I export a report to PDF, the app freezes and I have to force close it.',
      priority: 'high',
      category: 'bug',
      requester: customer2._id,
      assignedTo: agent1._id,
      status: 'resolved',
    },
    {
      subject: 'How do I add a teammate to my workspace?',
      description: 'Looking for the steps to invite a colleague to collaborate on my workspace.',
      priority: 'medium',
      category: 'general',
      requester: customer1._id,
      assignedTo: agent2._id,
      status: 'closed',
    },
  ];

  for (const def of ticketDefs) {
    const { responseDue, resolutionDue } = calculateSLADueDates(def.priority);
    const ticket = await Ticket.create({
      ...def,
      sla: { responseDue, resolutionDue },
      firstRespondedAt: def.status !== 'open' ? new Date() : null,
      resolvedAt: ['resolved', 'closed'].includes(def.status) ? new Date() : null,
      closedAt: def.status === 'closed' ? new Date() : null,
      history: [{ action: 'created', detail: 'Seeded demo ticket', performedBy: def.requester }],
    });

    if (def.assignedTo) {
      await Comment.create({
        ticket: ticket._id,
        author: def.assignedTo,
        body: "Thanks for reaching out — I'm looking into this now and will update you shortly.",
      });
    }
  }

  console.log('\nSeed complete! Demo accounts (all passwords: password123):');
  console.log('  Admin:    admin@helpdesk.test');
  console.log('  Agent:    sam@helpdesk.test');
  console.log('  Agent:    priya@helpdesk.test');
  console.log('  Customer: jordan@example.test');
  console.log('  Customer: riley@example.test');

  await mongoose.disconnect();
  process.exit(0);
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
