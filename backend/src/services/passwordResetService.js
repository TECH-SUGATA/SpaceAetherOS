// src/services/passwordResetService.js
// Firebase emails the reset link. Most accounts already exist there; this only prepares
// accounts made before email sign-in moved to Firebase.
const crypto = require('crypto');
const validator = require('validator');
const User = require('../models/User');
const { getFirebaseAuth } = require('../config/firebase');

const emailForms = (email) => [...new Set([email.toLowerCase(), validator.normalizeEmail(email) || email.toLowerCase()])];

// Returns the address the app should ask Firebase to email
async function requestReset(typed) {
  const auth = getFirebaseAuth();
  if (!auth) throw Object.assign(new Error('Password reset is not available right now.'), { statusCode: 503 });

  const email = typed.toLowerCase();
  const user = await User.findOne({ email: { $in: emailForms(email) } }).select('+resetRequestedAt');
  // Accounts already linked to Firebase (including Google) need no preparation
  if (!user || !user.isActive || user.firebaseUid || user.authProvider !== 'local') return email;

  // A random, unverified password shuts out anyone who registered this email in Firebase first
  const locked = { password: crypto.randomBytes(32).toString('base64url'), emailVerified: false };
  try {
    const existing = await auth.getUserByEmail(user.email);
    // Already locked by an earlier request. Changing it again would break links already emailed.
    if (user.resetRequestedAt) return user.email;
    await auth.updateUser(existing.uid, locked);
  } catch (err) {
    if (err.code !== 'auth/user-not-found') throw err;
    await auth.createUser({ email: user.email, ...locked });
  }
  await User.updateOne({ _id: user._id }, { resetRequestedAt: new Date() });
  return user.email;
}

module.exports = { requestReset, emailForms };
