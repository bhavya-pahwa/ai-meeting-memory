const { verifyToken } = require('../utils/jwt');
const User = require('../models/User');
const { errorResponse } = require('../utils/apiResponse');

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return errorResponse(res, 'Authentication required. Please log in.', 401);
    }

    const token = authHeader.split(' ')[1];

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return errorResponse(res, 'Session expired. Please log in again.', 401);
      }
      return errorResponse(res, 'Invalid authentication token.', 401);
    }

    const user = await User.findById(decoded.userId).select('-password');
    if (!user || !user.isActive) {
      return errorResponse(res, 'User account not found or deactivated.', 401);
    }

    req.user = user;
    req.userId = user._id;
    next();
  } catch (error) {
    return errorResponse(res, 'Authentication failed.', 500);
  }
};

// Verify meeting belongs to user
const authorizesMeeting = async (req, res, next) => {
  const Meeting = require('../models/Meeting');
  const { id } = req.params;

  const meeting = await Meeting.findOne({ _id: id, userId: req.userId });
  if (!meeting) {
    return errorResponse(res, 'Meeting not found or access denied.', 404);
  }

  req.meeting = meeting;
  next();
};

module.exports = { authenticate, authorizesMeeting };
