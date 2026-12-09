const analyticsModel = require('../models/analyticsModel');

const analyticsController = {
  // GET /api/analytics (restaurant_owner only)
  getAnalytics: async (req, res) => {
    try {
      const restaurantId = req.user.sub;
      const analytics = await analyticsModel.getRestaurantAnalytics(restaurantId);
      return res.status(200).json(analytics);
    } catch (error) {
      console.error('Error fetching analytics:', error);
      return res.status(500).json({ error: 'Failed to fetch analytics' });
    }
  },
};

module.exports = analyticsController;
