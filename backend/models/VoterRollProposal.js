const mongoose = require('mongoose');

const voterRollProposalSchema = new mongoose.Schema(
  {
    rollHash: {
      type: String,
      required: true,
      index: true
    },
    rowCount: {
      type: Number,
      required: true
    },
    rows: {
      type: [Object],
      default: []
    },
    proposedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true
    },
    approvals: {
      type: [
        {
          adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
          role: { type: String, required: true },
          approvedAt: { type: Date, default: Date.now }
        }
      ],
      default: []
    },
    status: {
      type: String,
      enum: ['pending', 'applied', 'rejected'],
      default: 'pending'
    },
    appliedAt: {
      type: Date,
      default: null
    },
    appliedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null
    },
    anchorTxHash: {
      type: String,
      default: ''
    },
    anchorBlockNumber: {
      type: Number,
      default: null
    },
    anchoredAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('VoterRollProposal', voterRollProposalSchema);
