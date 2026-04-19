const mongoose = require('mongoose');

const candidateSchema = new mongoose.Schema({
  candidateId: {
    type: Number,
    required: true,
    unique: true
  },
  name: {
    type: String,
    required: [true, 'Candidate name is required'],
    trim: true
  },
  party: {
    type: String,
    required: [true, 'Party name is required'],
    trim: true
  },
  motto: {
    type: String,
    required: [true, 'Motto is required'],
    trim: true
  },
  imageUrl: {
    type: String,
    required: [true, 'Image URL is required']
  },
  dob: {
    type: String,
    default: ''
  },
  details: {
    type: String,
    default: ''
  },
  criminalCases: {
    type: Number,
    default: 0
  },
  workDone: {
    type: String,
    default: ''
  },
  agenda: {
    type: String,
    default: ''
  },
  assets: {
    type: String,
    default: ''
  },
  constituency: {
    type: String,
    default: ''
  },
  addedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
    required: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Candidate', candidateSchema);
