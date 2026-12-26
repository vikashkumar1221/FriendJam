const express = require('express');
const router = express.Router();
const Message = require('../models/Message');
const User = require('../models/User');
const { authenticateToken } = require('../middleware/auth');

// List all conversation threads for current user
router.get('/threads', authenticateToken, async (req, res) => {
  try {
    const myId = req.user._id.toString();
    const allMessages = await Message.find({
      $or: [{ sender: req.user._id }, { recipient: req.user._id }]
    })
      .populate('sender', 'username displayName primaryRole avatar')
      .populate('recipient', 'username displayName primaryRole avatar')
      .sort({ createdAt: 1 })
      .limit(500);

    const threadMap = new Map();

    for (const msg of allMessages) {
      const isMe = msg.sender._id.toString() === myId;
      const partner = isMe ? msg.recipient : msg.sender;
      if (!partner) continue;
      const key = partner.username;

      if (!threadMap.has(key)) {
        threadMap.set(key, {
          user: {
            _id: partner._id,
            username: partner.username,
            displayName: partner.displayName,
            primaryRole: partner.primaryRole,
            avatar: partner.avatar
          },
          unread: 0,
          messages: []
        });
      }

      const thread = threadMap.get(key);
      if (!isMe && !msg.isRead) thread.unread += 1;
      thread.messages.push({
        id: msg._id,
        sender: msg.sender.username,
        recipient: msg.recipient.username,
        text: msg.content,
        stemRef: msg.stemRef,
        createdAt: msg.createdAt,
        isRead: msg.isRead
      });
    }

    // Include other studio users without messages yet so user can start any DM
    const otherUsers = await User.find({ _id: { $ne: req.user._id } })
      .select('username displayName primaryRole avatar')
      .limit(25);

    for (const u of otherUsers) {
      if (!threadMap.has(u.username)) {
        threadMap.set(u.username, {
          user: {
            _id: u._id,
            username: u.username,
            displayName: u.displayName,
            primaryRole: u.primaryRole,
            avatar: u.avatar
          },
          unread: 0,
          messages: []
        });
      }
    }

    res.json({ threads: Object.fromEntries(threadMap.entries()) });
  } catch (err) {
    console.error('Error loading message threads:', err);
    res.status(500).json({ error: 'Failed to load messages.' });
  }
});

// Send a direct message to a musician by username
router.post('/send', authenticateToken, async (req, res) => {
  try {
    const { recipientUsername, content, stemRef, repositoryId } = req.body;
    if (!recipientUsername || !content || !content.trim()) {
      return res.status(400).json({ error: 'Recipient and message content are required.' });
    }

    const recipient = await User.findOne({ username: recipientUsername.trim().toLowerCase() });
    if (!recipient) {
      return res.status(404).json({ error: `User @${recipientUsername} not found.` });
    }

    const message = new Message({
      sender: req.user._id,
      recipient: recipient._id,
      content: content.trim().slice(0, 2000),
      stemRef: (stemRef || '').trim(),
      repository: repositoryId || null,
      isRead: false
    });

    await message.save();

    const payload = {
      id: message._id,
      sender: req.user.username,
      senderDisplayName: req.user.displayName,
      senderRole: req.user.primaryRole,
      recipient: recipient.username,
      text: message.content,
      stemRef: message.stemRef,
      createdAt: message.createdAt,
      isRead: false
    };

    if (req.io) {
      req.io.to(`user:${recipient._id.toString()}`).emit('dm_received', payload);
    }

    res.status(201).json({ message: payload });
  } catch (err) {
    console.error('Error sending DM:', err);
    res.status(500).json({ error: 'Failed to send message.' });
  }
});

// Mark messages from a user as read
router.put('/read/:username', authenticateToken, async (req, res) => {
  try {
    const sender = await User.findOne({ username: req.params.username.trim().toLowerCase() });
    if (!sender) return res.status(404).json({ error: 'User not found.' });

    await Message.updateMany(
      { sender: sender._id, recipient: req.user._id, isRead: false },
      { isRead: true }
    );

    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to mark messages as read.' });
  }
});

module.exports = router;
