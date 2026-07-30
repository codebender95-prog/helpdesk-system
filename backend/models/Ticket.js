const mongoose = require('mongoose');

const historyEntrySchema = new mongoose.Schema(
  {
    action: { type: String, required: true }, // e.g. 'created', 'assigned', 'status_changed', 'priority_changed'
    detail: { type: String },
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ticketSchema = new mongoose.Schema(
  {
    ticketNumber: { type: String, unique: true, index: true },
    subject: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, required: true },

    status: {
      type: String,
      enum: ['open', 'in_progress', 'on_hold', 'resolved', 'closed', 'reopened'],
      default: 'open',
      index: true,
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
      index: true,
    },
    category: {
      type: String,
      enum: ['technical', 'billing', 'account', 'feature_request', 'bug', 'general'],
      default: 'general',
    },

    requester: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    assignedTeam: { type: String, default: null },

    tags: [{ type: String, trim: true }],

    sla: {
      responseDue: { type: Date },
      resolutionDue: { type: Date },
    },
    firstRespondedAt: { type: Date, default: null },
    resolvedAt: { type: Date, default: null },
    closedAt: { type: Date, default: null },
    slaBreached: {
      response: { type: Boolean, default: false },
      resolution: { type: Boolean, default: false },
    },

    watchers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    attachments: [
      {
        filename: String,
        url: String,
        uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        uploadedAt: { type: Date, default: Date.now },
      },
    ],

    history: [historyEntrySchema],
  },
  { timestamps: true }
);

ticketSchema.index({ subject: 'text', description: 'text' });

// Auto-generate a human friendly ticket number, e.g. HD-000123
ticketSchema.pre('save', async function (next) {
  if (this.isNew && !this.ticketNumber) {
    const Counter = mongoose.model('Counter');
    const counter = await Counter.findOneAndUpdate(
      { name: 'ticketNumber' },
      { $inc: { value: 1 } },
      { new: true, upsert: true }
    );
    this.ticketNumber = `HD-${String(counter.value).padStart(6, '0')}`;
  }
  next();
});

module.exports = mongoose.model('Ticket', ticketSchema);
