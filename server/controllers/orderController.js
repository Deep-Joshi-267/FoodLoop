const orderModel = require('../models/orderModel');

const orderController = {
  // POST /api/orders
  createOrder: async (req, res) => {
    try {
      const customerId = req.user.sub;
      const { restaurantId, items } = req.body;

      if (!restaurantId) {
        return res.status(400).json({ error: 'restaurantId is required.' });
      }
      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Order must contain at least one item.' });
      }

      for (const item of items) {
        if (!item.postedItemId || !Number.isInteger(item.quantity) || item.quantity <= 0) {
          return res.status(400).json({ error: 'Each item must have a valid postedItemId and positive quantity.' });
        }
      }

      const result = await orderModel.placeOrder({
        customerId,
        restaurantId,
        items,
      });

      return res.status(201).json({
        message: 'Order placed successfully',
        order_code: result.order_code,
        total_price: result.total_price,
      });
    } catch (error) {
      console.error('Error placing order:', error.message);
      const status = error.statusCode || 500;
      return res.status(status).json({
        error: error.message || 'Failed to place order',
      });
    }
  },

  // GET /api/orders/mine
  getMyOrders: async (req, res) => {
    try {
      const customerId = req.user.sub;
      const orders = await orderModel.findByCustomerId(customerId);
      return res.status(200).json({ orders });
    } catch (error) {
      console.error('Error fetching order history:', error);
      return res.status(500).json({ error: 'Failed to fetch order history' });
    }
  },

  // PATCH /api/orders/:id/cancel
  cancelOrder: async (req, res) => {
    try {
      const customerId = req.user.sub;
      const orderId = parseInt(req.params.id, 10);

      if (Number.isNaN(orderId)) {
        return res.status(400).json({ error: 'Invalid order ID.' });
      }

      const result = await orderModel.cancelOrder({ orderId, customerId });
      return res.status(200).json({
        message: 'Order cancelled successfully',
        order: result,
      });
    } catch (error) {
      console.error('Error cancelling order:', error.message);
      const status = error.statusCode || 500;
      return res.status(status).json({
        error: error.message || 'Failed to cancel order',
      });
    }
  },

  // GET /api/orders/received (restaurant_owner only)
  getReceivedOrders: async (req, res) => {
    try {
      const restaurantId = req.user.sub;
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.max(1, parseInt(req.query.limit, 10) || 10);
      const offset = (page - 1) * limit;

      const { orders, total } = await orderModel.findByRestaurantId(restaurantId, { limit, offset });
      return res.status(200).json({ orders, total, page, limit });
    } catch (error) {
      console.error('Error fetching received orders:', error);
      return res.status(500).json({ error: 'Failed to fetch received orders' });
    }
  },

  // PATCH /api/orders/:id/fulfill (restaurant_owner only)
  fulfillOrder: async (req, res) => {
    try {
      const restaurantId = req.user.sub;
      const orderId = parseInt(req.params.id, 10);

      if (Number.isNaN(orderId)) {
        return res.status(400).json({ error: 'Invalid order ID.' });
      }

      const result = await orderModel.fulfillOrder({ orderId, restaurantId });
      return res.status(200).json({
        message: 'Order fulfilled successfully',
        order: result,
      });
    } catch (error) {
      console.error('Error fulfilling order:', error.message);
      const status = error.statusCode || 500;
      return res.status(status).json({
        error: error.message || 'Failed to fulfill order',
      });
    }
  },
};

module.exports = orderController;
