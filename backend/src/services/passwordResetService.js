// src/services/passwordResetService.js
// Firebase emails the reset link. MongoDB stays the place where logins are checked:
// the first sign-in with the new password proves ownership and saves it here.
const crypto = require('crypto');
const User = require('../models/User');
const { getFirebaseAuth } = require('../config/firebase');
const { generateToken } = require('../utils/jwt');

const WINDOW_MS = 24 * 60 * 60 * 1000;
const fail = (message, statusCode) => Object.assign(new Error(message), { statusCode });

function requireFirebase() {
  const auth = getFirebaseAuth();
  if (!auth) throw fail('Password reset is not available right now.', 503);
  return auth;
}

// Make sure Firebase knows this email, so it can send the link
async function requestReset(email) {
  const auth = requireFirebase();
  const user = await User.findOne({ email }).select('+resetRequestedAt');
  if (!user || !user.isActive || user.authProvider !== 'local') return;
  if (user.resetRequestedAt && Date.now() - user.resetRequestedAt < 60000) return;

  // A random, unverified password shuts out anyone who registered this email in Firebase first
  const locked = { password: crypto.randomBytes(32).toString('base64url'), emailVerified: false };
  try {
    const existing = await auth.getUserByEmail(email);
    await auth.updateUser(existing.uid, locked);
  } catch (err) {
    if (err.code !== 'auth/user-not-found') throw err;
    await auth.createUser({ email, ...locked });
  }
  await User.updateOne({ _id: user._id }, { resetRequestedAt: new Date() });
}

async function finishReset(idToken, password) {
  const invalid = () => fail('Invalid credentials.', 401);
  let token;
  try {
    token = await requireFirebase().verifyIdToken(idToken, true);
  } catch (err) {
    if (err.statusCode) throw err;
    throw invalid();
  }
  // Only a password sign-in from an email owner (the reset link verifies the email)
  if (token.firebase?.sign_in_provider !== 'password' || !token.email_verified) throw invalid();

  const user = await User.findOne({ email: token.email.toLowerCase() }).select('+resetRequestedAt');
  const asked = user?.resetRequestedAt?.getTime();
  if (!user || !user.isActive || user.authProvider !== 'local' || !asked) throw invalid();
  if (Date.now() - asked > WINDOW_MS || token.auth_time < Math.floor(asked / 1000)) throw invalid();

  user.password = password;
  user.passwordChangedAt = new Date();
  user.resetRequestedAt = undefined;
  user.lastLogin = new Date();
  await user.save();
  return { user: user.toPublicJSON(), token: generateToken({ id: user._id, email: user.email, role: user.role }) };
}

module.exports = { requestReset, finishReset };
