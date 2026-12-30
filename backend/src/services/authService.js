// src/services/authService.js
const User = require('../models/User');
const { generateToken } = require('../utils/jwt');
const { verifyFirebaseToken } = require('../config/firebase');
const UserActivity = require('../models/UserActivity');
const { emailForms } = require('./passwordResetService');

class AuthService {
  /**
   * Login with email/password
   */
  async login({ email, password }) {
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user) throw Object.assign(new Error('Invalid credentials.'), { statusCode: 401 });
    // Only accounts that still keep their password here (made before the move to Firebase)
    if (user.authProvider !== 'local' || !user.password) throw Object.assign(new Error('Invalid credentials.'), { statusCode: 401 });

    const valid = await user.comparePassword(password);
    if (!valid) throw Object.assign(new Error('Invalid credentials.'), { statusCode: 401 });

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const token = generateToken({ id: user._id, email: user.email, role: user.role });
    await this._logActivity(user._id, 'login', { method: 'email' });
    return { user: user.toPublicJSON(), token };
  }

  /**
   * Firebase sign-in: Google, or email and password
   */
  async firebaseLogin(idToken) {
    const firebaseUser = await verifyFirebaseToken(idToken);
    if (!firebaseUser) throw Object.assign(new Error('Firebase auth not configured.'), { statusCode: 503 });

    // Never link or create an account from an unverified email
    if (!firebaseUser.email || !firebaseUser.email_verified) {
      throw Object.assign(new Error('A verified email is required.'), { statusCode: 401 });
    }
    const provider = firebaseUser.firebase?.sign_in_provider;
    if (provider !== 'google.com' && provider !== 'password') {
      throw Object.assign(new Error('Unsupported sign-in method.'), { statusCode: 401 });
    }

    let user = await User.findOne({ firebaseUid: firebaseUser.uid });
    if (!user) user = await User.findOne({ email: { $in: emailForms(firebaseUser.email) } }).select('+resetRequestedAt');

    if (!user) {
      user = await User.create({
        name: (firebaseUser.name || firebaseUser.email.split('@')[0]).slice(0, 50).padEnd(2, '_'),
        email: firebaseUser.email.toLowerCase(),
        firebaseUid: firebaseUser.uid,
        avatar: firebaseUser.picture || '',
        authProvider: provider === 'google.com' ? 'google' : 'firebase',
      });
    } else if (user.firebaseUid !== firebaseUser.uid) {
      // An older password account can only move over by Google, or by a reset link it asked for
      const asked = user.resetRequestedAt?.getTime();
      const proved = provider === 'google.com' || (asked && firebaseUser.auth_time >= Math.floor(asked / 1000));
      if (!proved) {
        throw Object.assign(new Error('This email already has an account. Use "Forgot password" to set a new password.'), { statusCode: 409 });
      }
      user.firebaseUid = firebaseUser.uid;
      user.authProvider = provider === 'google.com' ? 'google' : 'firebase';
      user.password = undefined; // the old password stops working
      user.resetRequestedAt = undefined;
      if (provider === 'password') user.passwordChangedAt = new Date();
      if (firebaseUser.picture && !user.avatar) user.avatar = firebaseUser.picture;
    }
    if (!user.isActive) throw Object.assign(new Error('Account is deactivated.'), { statusCode: 401 });

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const token = generateToken({ id: user._id, email: user.email, role: user.role });
    await this._logActivity(user._id, 'login', { method: provider });
    return { user: user.toPublicJSON(), token };
  }

  async _logActivity(userId, action, metadata = {}) {
    try {
      await UserActivity.create({ user: userId, action, metadata });
    } catch (_) {}
  }
}

module.exports = new AuthService();
