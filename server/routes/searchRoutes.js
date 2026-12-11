const express = require('express');
const verifySupabaseToken = require('../middleware/authMiddleware');
const { requireCustomer } = require('../middleware/roleMiddleware');
const searchController = require('../controllers/searchController');

const router = express.Router();

router.get('/suggestions', verifySupabaseToken, requireCustomer, searchController.getSuggestions);

module.exports = router;
