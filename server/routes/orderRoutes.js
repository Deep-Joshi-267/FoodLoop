const express = require('express');
const verifySupabaseToken = require('../middleware/authMiddleware');
const { requireCustomer } = require('../middleware/roleMiddleware');
const orderController = require('../controllers/orderController');

const router = express.Router();

// POST /api/orders (customer only)
router.post('/', verifySupabaseToken, requireCustomer, orderController.createOrder);

module.exports = router;
