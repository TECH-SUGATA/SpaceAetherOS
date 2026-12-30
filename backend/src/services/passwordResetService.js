// src/services/passwordResetService.js
const crypto = require('crypto');
const User = require('../models/User');
const email = require('./emailService');

const CODE_MINUTES = 15;
const MAX_ATTEMPTS = 5;

const hash = (code) => crypto.createHmac('sha256', process.env.JWT_SECRET).update(code).digest('hex');
const fail = (message, statusCode) => Object.assign(new Error(message), { statusCode });

// Never reveals whether an account exists
async function requestReset(address) {
  if (!email.isConfigured()) throw fail('Password reset by email is not set up yet.', 503);
  const user = await User.findOne({ email: address }).select('+resetCodeSentAt');
  if (!user || !user.isActive) return;
  if (user.resetCodeSentAt && Date.now() - user.resetCodeSentAt < 60000) return;

  let subject = 'Your AetherOS password reset code';
  let text;
  if (user.authProvider === 'local') {
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    await User.updateOne({ _id: user._id }, {
      resetCodeHash: hash(code),
      resetCodeExpires: new Date(Date.now() + CODE_MINUTES * 60000),
      resetCodeSentAt: new Date(),
      resetAttempts: 0,
    });
    text = `Your code is ${code}. It expires in ${CODE_MINUTES} minutes.\n\nIf you did not ask for this, ignore this email.`;
  } else {
    await User.updateOne({ _id: user._id }, { resetCodeSentAt: new Date() });
    subject = 'Sign in to AetherOS with Google';
    text = 'This account uses Google sign-in, so it has no AetherOS password. Choose "Continue with Google".';
  }
  // Not awaited, so the response time is the same for every address
  email.sendMail(user.email, subject, text).catch((err) => console.error('Reset email failed:', err.response?.status || err.message));
}

async function resetPassword(address, code, password) {
  const invalid = () => fail('That code is wrong or has expired. Request a new one.', 400);
  // Count the attempt first, so parallel guesses cannot get past the limit
  const user = await User.findOneAndUpdate(
    { email: address, authProvider: 'local', isActive: true, resetCodeExpires: { $gt: new Date() }, resetAttempts: { $lt: MAX_ATTEMPTS } },
    { $inc: { resetAttempts: 1 } },
    { new: true }
  ).select('+resetCodeHash');
  if (!user?.resetCodeHash) throw invalid();
  if (!crypto.timingSafeEqual(Buffer.from(user.resetCodeHash), Buffer.from(hash(code)))) throw invalid();

  user.password = password;
  user.passwordChangedAt = new Date();
  user.resetCodeHash = undefined;
  user.resetCodeExpires = undefined;
  await user.save();
}

module.exports = { requestReset, resetPassword };
