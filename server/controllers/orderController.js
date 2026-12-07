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
};

module.exports = orderController;
