const mongoose = require('mongoose');

const songRepositorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  slug: {
    type: String,
    required: true,
    trim: true,
    lowercase: true
  },
  description: {
    type: String,
    default: '',
    maxlength: 1000
  },
  genre: {
    type: String,
    default: 'Alternative Rock',
    trim: true
  },
  bpm: {
    type: Number,
    default: null,
    min: 20,
    max: 300
  },
  keySignature: {
    type: String,
    default: '',
    trim: true
  },
  timeSignature: {
    type: String,
    default: '4/4',
    trim: true
  },
  status: {
    type: String,
    enum: ['Idea / Jam', 'Tracking', 'Arrangement', 'Mixing', 'Mastering', 'Released'],
    default: 'Tracking'
  },
  visibility: {
    type: String,
    enum: ['public', 'private', 'unlisted'],
    default: 'public'
  },
  isPinned: {
    type: Boolean,
    default: false
  },
  collaborationStatus: {
    type: String,
    enum: ['open', 'invite_only', 'closed', 'completed'],
    default: 'open'
  },
  collaborationType: {
    type: String,
    enum: ['free', 'paid', 'revenue_share', 'negotiable'],
    default: 'free'
  },
  collaborationDescription: {
    type: String,
    default: '',
    maxlength: 1000
  },
  collaborationDeadline: {
    type: Date,
    default: null
  },
  language: {
    type: String,
    default: '',
    trim: true,
    maxlength: 40
  },
  downloadPermission: {
    type: String,
    enum: ['public', 'members', 'none'],
    default: 'members'
  },
  remixPermission: {
    type: String,
    enum: ['public', 'members', 'none'],
    default: 'public'
  },
  isDraft: {
    type: Boolean,
    default: false
  },
  lookingFor: [{
    type: String,
    trim: true,
    maxlength: 40
  }],
  credits: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    role: { type: String, required: true, trim: true, maxlength: 60 },
    contribution: { type: String, default: '', trim: true, maxlength: 200 },
    confirmed: { type: Boolean, default: false },
    confirmedAt: { type: Date, default: null },
    addedAt: { type: Date, default: Date.now }
  }],
  agreements: [{
    version: { type: Number, default: 1 },
    title: { type: String, default: 'Collaboration Split Proposal', trim: true, maxlength: 120 },
    notes: { type: String, default: '', maxlength: 1500 },
    splits: [{
      user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      name: { type: String, required: true, trim: true, maxlength: 80 },
      role: { type: String, default: '', trim: true, maxlength: 60 },
      percentage: { type: Number, required: true, min: 0, max: 100 },
      accepted: { type: Boolean, default: false },
      acceptedAt: { type: Date, default: null }
    }],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    createdAt: { type: Date, default: Date.now }
  }],
  forkedFrom: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SongRepository',
    default: null
  },
  forkCount: {
    type: Number,
    default: 0
  },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  defaultBranch: {
    type: String,
    default: 'main'
  },
  protectedBranches: {
    type: [String],
    default: ['main']
  },
  coverArt: {
    type: String,
    default: ''
  },
  mood: {
    type: String,
    default: '',
    trim: true
  },
  tags: [{
    type: String,
    trim: true
  }],
  starredBy: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  isArchived: {
    type: Boolean,
    default: false
  },
  trash: [{
    assetId: { type: mongoose.Schema.Types.ObjectId, ref: 'Asset' },
    assetName: String,
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    deletedAt: { type: Date, default: Date.now },
    metadata: mongoose.Schema.Types.Mixed
  }]
}, {
  timestamps: true
});

songRepositorySchema.index({ owner: 1, slug: 1 }, { unique: true });

module.exports = mongoose.model('SongRepository', songRepositorySchema);
