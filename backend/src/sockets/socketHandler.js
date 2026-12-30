// src/sockets/socketHandler.js
const issService = require('../services/issService');
const metrics = require('../utils/metrics');
const { verifyToken } = require('../utils/jwt');
const User = require('../models/User');
const passPredictorService = require('../services/passPredictorService');

let issInterval = null;

const initSockets = (io) => {
  console.log('🔌 Socket.io initialized');

  io.on('connection', (socket) => {
    console.log(`⚡ Client connected: ${socket.id}`);

    // ── ISS LIVE TRACKING ──
    socket.on('subscribe:iss', () => {
      console.log(`📡 ${socket.id} subscribed to ISS tracking`);
      socket.join('iss-room');

      // Send immediately
      issService.getPosition()
        .then((pos) => socket.emit('iss:update', pos))
        .catch(() => {});
    });

    socket.on('unsubscribe:iss', () => {
      socket.leave('iss-room');
    });

    // ── LAUNCH ROOM ──
    socket.on('subscribe:launches', () => {
      socket.join('launch-room');
      socket.emit('launches:joined', { message: 'Subscribed to launch updates' });
    });

    // ── NOTIFICATIONS ──
    // The user ID comes from the verified JWT, never from the client
    socket.on('subscribe:notifications', async (payload) => {
      try {
        const { id, iat } = verifyToken(payload?.token);
        const user = await User.findById(id).select('isActive passwordChangedAt');
        if (!user || !user.isActive || iat < Math.floor((user.passwordChangedAt || 0) / 1000)) throw new Error('Inactive user');
        socket.join(`user-${id}`);
        console.log(`🔔 User ${id} subscribed to notifications`);
      } catch (_) {
        socket.emit('notifications:error', { message: 'Authentication required' });
      }
    });

    // ── PING/PONG ──
    socket.on('ping', () => {
      socket.emit('pong', { timestamp: Date.now() });
    });

    socket.on('disconnect', (reason) => {
      console.log(`💤 Client disconnected: ${socket.id} — ${reason}`);
    });
  });

  // ── BROADCAST ISS POSITION EVERY 5 SECONDS ──
  if (issInterval) clearInterval(issInterval);
  issInterval = setInterval(async () => {
    const room = io.sockets.adapter.rooms.get('iss-room');
    if (!room || room.size === 0) return;

    const start = Date.now();
    try {
      const pos = await issService.getPosition();
      io.to('iss-room').emit('iss:update', pos);
      metrics.recordSocketBroadcast(Date.now() - start);
    } catch (err) {
      io.to('iss-room').emit('iss:error', { message: 'ISS data temporarily unavailable' });
    }
  }, 5000);

  // Helper to send notification to specific user
  io.sendUserNotification = (userId, notification) => {
    io.to(`user-${userId}`).emit('notification:new', notification);
  };

  return io;
};

module.exports = initSockets;
