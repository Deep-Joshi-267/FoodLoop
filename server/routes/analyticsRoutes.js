const express = require('express');
const verifySupabaseToken = require('../middleware/authMiddleware');
const { requireRestaurantOwner } = require('../middleware/roleMiddleware');
const analyticsController = require('../controllers/analyticsController');

const router = express.Router();

// GET /api/analytics
router.get('/', verifySupabaseToken, requireRestaurantOwner, analyticsController.getAnalytics);

module.exports = router;
