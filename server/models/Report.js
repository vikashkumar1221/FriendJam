const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema({
  reporter: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  targetType: {
    type: String,
    enum: ['user', 'project', 'copyright'],
    required: true
  },
  targetUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  targetRepo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SongRepository',
    default: null
  },
  reason: {
    type: String,
    required: true,
    trim: true,
    maxlength: 120
  },
  details: {
    type: String,
    default: '',
    trim: true,
    maxlength: 1500
  },
  status: {
    type: String,
    enum: ['open', 'reviewing', 'resolved', 'dismissed'],
    default: 'open'
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Report', reportSchema);
