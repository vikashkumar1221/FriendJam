const mongoose = require('mongoose');

const projectTaskSchema = new mongoose.Schema({
  repository: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SongRepository',
    required: true,
    index: true
  },
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 140
  },
  description: {
    type: String,
    default: '',
    trim: true,
    maxlength: 1000
  },
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  dueDate: {
    type: Date,
    default: null
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium'
  },
  status: {
    type: String,
    enum: ['todo', 'in_progress', 'in_review', 'completed'],
    default: 'todo',
    index: true
  },
  timestampSeconds: {
    type: Number,
    default: null
  },
  versionRef: {
    type: String,
    default: ''
  },
  comments: [{
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true, trim: true, maxlength: 800 },
    createdAt: { type: Date, default: Date.now }
  }]
}, {
  timestamps: true
});

projectTaskSchema.index({ repository: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('ProjectTask', projectTaskSchema);
