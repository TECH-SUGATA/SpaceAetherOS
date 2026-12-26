// src/config/origins.js
// Exact-match allow list shared by Express CORS and Socket.io
const allowedOrigins = [
  process.env.FRONTEND_URL || 'http://localhost:3000',
  'http://localhost:5500',
  'http://127.0.0.1:5500',
  'http://localhost:5173',
  'https://aetheros.vercel.app',
  'https://space-aether-os.vercel.app',
].map((o) => o.replace(/\/+$/, ''));

module.exports = allowedOrigins;
