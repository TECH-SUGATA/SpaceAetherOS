// src/routes/auth.js
const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const { authLimiter, resetLimiter } = require('../middleware/rateLimiter');
const ctrl = require('../controllers/authController');

const loginRules = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password required'),
];

const emailRule = body('email').isString().bail().isEmail().withMessage('Valid email required');

router.post('/forgot-password', resetLimiter, validate([emailRule]), ctrl.forgotPassword);
router.post('/login', authLimiter, validate(loginRules), ctrl.login);
router.post('/firebase', authLimiter, ctrl.googleLogin);
router.post('/google', authLimiter, ctrl.googleLogin); // kept for open tabs
router.get('/me', protect, ctrl.getMe);
router.put('/profile', protect, ctrl.updateProfile);
router.put('/password', protect, ctrl.changePassword);
router.post('/logout', protect, ctrl.logout);

module.exports = router;
