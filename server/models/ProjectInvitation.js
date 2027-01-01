const mongoose = require('mongoose');

const projectInvitationSchema = new mongoose.Schema({
  repository: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SongRepository',
    required: true,
    index: true
  },
  inviter: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  invitee: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  role: {
    type: String,
    trim: true,
    default: 'Collaborator',
    maxlength: 60
  },
  memberRole: {
    type: String,
    enum: ['viewer', 'contributor', 'reviewer', 'maintainer'],
    default: 'contributor'
  },
  message: {
    type: String,
    trim: true,
    default: '',
    maxlength: 600
  },
  collaborationType: {
    type: String,
    enum: ['free', 'paid', 'revenue_share', 'negotiable'],
    default: 'free'
  },
  deadline: {
    type: Date,
    default: null
  },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'declined'],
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

projectInvitationSchema.index({ repository: 1, invitee: 1, status: 1 });

module.exports = mongoose.model('ProjectInvitation', projectInvitationSchema);
