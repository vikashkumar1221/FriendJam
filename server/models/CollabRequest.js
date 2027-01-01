const mongoose = require('mongoose');

const collabRequestSchema = new mongoose.Schema({
  repository: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SongRepository',
    required: true,
    index: true
  },
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  requester: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  roleRequested: {
    type: String,
    trim: true,
    default: 'Collaborator',
    maxlength: 60
  },
  message: {
    type: String,
    trim: true,
    default: '',
    maxlength: 500
  },
  portfolioUrl: {
    type: String,
    trim: true,
    default: '',
    maxlength: 300
  },
  sampleAudioUrl: {
    type: String,
    trim: true,
    default: '',
    maxlength: 300
  },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'declined', 'changes_requested', 'withdrawn'],
    default: 'pending',
    index: true
  },
  respondedAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

collabRequestSchema.index({ repository: 1, requester: 1, status: 1 });

module.exports = mongoose.model('CollabRequest', collabRequestSchema);
