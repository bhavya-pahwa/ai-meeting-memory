const express = require('express');
const router = express.Router();
const { semanticSearch, textSearch } = require('../controllers/search.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.use(authenticate);
router.get('/semantic', semanticSearch);
router.get('/text', textSearch);

module.exports = router;
