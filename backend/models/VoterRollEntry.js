const mongoose = require('mongoose');

const voterRollEntrySchema = new mongoose.Schema(
  {
    voterId: {
      type: String,
      required: true,
      trim: true,
      uppercase: true
    },
    fullName: {
      type: String,
      required: true,
      trim: true
    },
    aadhar: {
      type: String,
      required: true,
      trim: true
    },
    dob: {
      type: String,
      default: ''
    },
    constituency: {
      type: String,
      required: true,
      trim: true
    },
    district: {
      type: String,
      default: '',
      trim: true
    },
    state: {
      type: String,
      required: true,
      trim: true
    },
    isActive: {
      type: Boolean,
      default: true
    },
    importBatch: {
      type: String,
      default: ''
    },
    importedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null
    }
  },
  { timestamps: true }
);

voterRollEntrySchema.index({ voterId: 1 }, { unique: true });
voterRollEntrySchema.index({ aadhar: 1, state: 1 });
voterRollEntrySchema.index({ constituency: 1, state: 1 });

module.exports = mongoose.model('VoterRollEntry', voterRollEntrySchema);

