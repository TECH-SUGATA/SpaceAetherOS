// src/routes/auth.js
const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const { authLimiter, resetLimiter } = require('../middleware/rateLimiter');
const ctrl = require('../controllers/authController');

const registerRules = [
  body('name').trim().isLength({ min: 2, max: 50 }).withMessage('Name must be 2–50 characters'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
];
const loginRules = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password required'),
];

const emailRule = body('email').isString().bail().isEmail().normalizeEmail().withMessage('Valid email required');
const resetRules = [
  emailRule,
  body('code').isString().bail().matches(/^\d{6}$/).withMessage('Enter the 6-digit code'),
  body('password').isString().bail().isLength({ min: 6, max: 72 }).withMessage('Password must be 6 to 72 characters'),
];

router.post('/forgot-password', resetLimiter, validate([emailRule]), ctrl.forgotPassword);
router.post('/reset-password', resetLimiter, validate(resetRules), ctrl.resetPassword);
router.post('/register', authLimiter, validate(registerRules), ctrl.register);
router.post('/login', authLimiter, validate(loginRules), ctrl.login);
router.post('/google', authLimiter, ctrl.googleLogin);
router.get('/me', protect, ctrl.getMe);
router.put('/profile', protect, ctrl.updateProfile);
router.put('/password', protect, ctrl.changePassword);
router.post('/logout', protect, ctrl.logout);

module.exports = router;
