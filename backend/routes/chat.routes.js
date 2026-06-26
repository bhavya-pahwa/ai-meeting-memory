// routes/chat.routes.js
const express = require('express');
const router = express.Router();
const { sendMessage, getChatHistory, getSessions } = require('../controllers/chat.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { validateChatMessage } = require('../middleware/validate.middleware');

router.use(authenticate);
router.post('/message', validateChatMessage, sendMessage);
router.get('/history', getChatHistory);
router.get('/sessions', getSessions);

module.exports = router;
