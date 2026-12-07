const express = require('express');
const verifySupabaseToken = require('../middleware/authMiddleware');
const { requireCustomer } = require('../middleware/roleMiddleware');
const orderController = require('../controllers/orderController');

const router = express.Router();

// POST /api/orders (customer only)
router.post('/', verifySupabaseToken, requireCustomer, orderController.createOrder);

// GET /api/orders/mine (customer only)
router.get('/mine', verifySupabaseToken, requireCustomer, orderController.getMyOrders);

// PATCH /api/orders/:id/cancel (customer only)
router.patch('/:id/cancel', verifySupabaseToken, requireCustomer, orderController.cancelOrder);

module.exports = router;
