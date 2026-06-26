const { body, validationResult } = require('express-validator');
const { errorResponse } = require('../utils/apiResponse');

// Handle validation errors
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map(e => ({ field: e.path, message: e.msg })),
      timestamp: new Date().toISOString(),
    });
  }
  next();
};

// ─── Auth Validators ──────────────────────────────────────────────────────────
const validateRegister = [
  body('name')
    .trim()
    .notEmpty().withMessage('Name is required')
    .isLength({ min: 2, max: 50 }).withMessage('Name must be 2-50 characters'),
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Invalid email format')
    .normalizeEmail(),
  body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage('Password must contain uppercase, lowercase, and number'),
  handleValidationErrors,
];

const validateLogin = [
  body('email').trim().notEmpty().withMessage('Email required').isEmail().withMessage('Invalid email'),
  body('password').notEmpty().withMessage('Password required'),
  handleValidationErrors,
];

// ─── Meeting Validators ───────────────────────────────────────────────────────
const validateMeetingUpload = [
  body('title')
    .trim()
    .notEmpty().withMessage('Meeting title is required')
    .isLength({ min: 2, max: 200 }).withMessage('Title must be 2-200 characters'),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('date').optional().isISO8601().withMessage('Invalid date format'),
  handleValidationErrors,
];

const validateChatMessage = [
  body('message')
    .trim()
    .notEmpty().withMessage('Message is required')
    .isLength({ min: 1, max: 2000 }).withMessage('Message too long (max 2000 chars)'),
  handleValidationErrors,
];

module.exports = {
  validateRegister,
  validateLogin,
  validateMeetingUpload,
  validateChatMessage,
  handleValidationErrors,
};
