const express = require('express');
const verifySupabaseToken = require('../middleware/authMiddleware');
const { requireCustomer, requireRestaurantOwner } = require('../middleware/roleMiddleware');
const orderController = require('../controllers/orderController');

const router = express.Router();

// Customer routes
router.post('/', verifySupabaseToken, requireCustomer, orderController.createOrder);
router.get('/mine', verifySupabaseToken, requireCustomer, orderController.getMyOrders);
router.patch('/:id/cancel', verifySupabaseToken, requireCustomer, orderController.cancelOrder);

// Restaurant owner routes
router.get('/received', verifySupabaseToken, requireRestaurantOwner, orderController.getReceivedOrders);
router.patch('/:id/fulfill', verifySupabaseToken, requireRestaurantOwner, orderController.fulfillOrder);

module.exports = router;
