const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  repository: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SongRepository'
  },
  type: {
    type: String,
    enum: [
      'pr_opened',
      'pr_merged',
      'pr_closed',
      'review_requested',
      'review_submitted',
      'take_uploaded',
      'conflict_detected',
      'branch_created',
      'commit_created',
      'member_invited',
      'collab_request',
      'collab_accepted',
      'collab_declined',
      'repo_forked',
      'comment_added',
      'mention'
    ],
    required: true
  },
  title: {
    type: String,
    required: true
  },
  message: {
    type: String,
    required: true
  },
  link: {
    type: String,
    default: ''
  },
  isRead: {
    type: Boolean,
    default: false,
    index: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Notification', notificationSchema);
