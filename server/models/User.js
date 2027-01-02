const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
    minlength: 3,
    maxlength: 30
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },
  passwordHash: {
    type: String,
    required: true
  },
  googleId: {
    type: String,
    default: null,
    index: true
  },
  appleId: {
    type: String,
    default: null,
    index: true
  },
  githubId: {
    type: String,
    default: null,
    index: true
  },
  emailVerified: {
    type: Boolean,
    default: false
  },
  emailVerificationToken: {
    type: String,
    default: null
  },
  passwordResetToken: {
    type: String,
    default: null
  },
  passwordResetExpires: {
    type: Date,
    default: null
  },
  onboardingCompleted: {
    type: Boolean,
    default: false
  },
  displayName: {
    type: String,
    required: true,
    trim: true
  },
  primaryRole: {
    type: String,
    default: 'Musician / Producer',
    trim: true
  },
  roles: [{
    type: String,
    trim: true,
    maxlength: 40
  }],
  skills: [{
    type: String,
    trim: true,
    maxlength: 40
  }],
  instruments: [{
    type: String,
    trim: true
  }],
  genres: [{
    type: String,
    trim: true,
    maxlength: 40
  }],
  languages: [{
    type: String,
    trim: true,
    maxlength: 40
  }],
  software: [{
    type: String,
    trim: true,
    maxlength: 40
  }],
  yearsExperience: {
    type: Number,
    default: 0,
    min: 0,
    max: 70
  },
  collaborationType: {
    type: String,
    enum: ['free', 'paid', 'revenue_share', 'negotiable'],
    default: 'negotiable'
  },
  bio: {
    type: String,
    default: '',
    maxlength: 500
  },
  openToCollaborate: {
    type: Boolean,
    default: true
  },
  location: {
    type: String,
    default: '',
    trim: true,
    maxlength: 80
  },
  avatar: {
    type: String,
    default: ''
  },
  coverImage: {
    type: String,
    default: ''
  },
  socialLinks: {
    spotify: { type: String, default: '', trim: true, maxlength: 250 },
    youtube: { type: String, default: '', trim: true, maxlength: 250 },
    instagram: { type: String, default: '', trim: true, maxlength: 250 },
    website: { type: String, default: '', trim: true, maxlength: 250 }
  },
  followers: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  following: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  savedArtists: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  blockedUsers: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  recentlyPlayed: [{
    songId: { type: String, default: '' },
    repoId: { type: mongoose.Schema.Types.ObjectId, ref: 'SongRepository', default: null },
    title: { type: String, default: '' },
    artistName: { type: String, default: '' },
    playedAt: { type: Date, default: Date.now }
  }],
  preferences: {
    defaultVisibility: { type: String, enum: ['public', 'private', 'unlisted'], default: 'public' },
    defaultDownloadPermission: { type: String, enum: ['public', 'members', 'none'], default: 'members' },
    notifyOnFollow: { type: Boolean, default: true },
    notifyOnRequest: { type: Boolean, default: true },
    notifyOnComment: { type: Boolean, default: true },
    notifyOnMessage: { type: Boolean, default: true },
    notifyOnVersion: { type: Boolean, default: true }
  }
}, {
  timestamps: true
});

userSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

userSchema.statics.hashPassword = async function(password) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
};

module.exports = mongoose.model('User', userSchema);
