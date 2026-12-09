const express = require('express');
const verifySupabaseToken = require('../middleware/authMiddleware');
const { requireRestaurantOwner } = require('../middleware/roleMiddleware');
const aiAgentController = require('../controllers/aiAgentController');

const router = express.Router();

router.post('/chat', verifySupabaseToken, requireRestaurantOwner, aiAgentController.chat);
router.post('/generate-description', verifySupabaseToken, requireRestaurantOwner, aiAgentController.generateDescription);

module.exports = router;
