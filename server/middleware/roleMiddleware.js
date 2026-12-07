const userModel = require('../models/userModel');

const requireRestaurantOwner = async (req, res, next) => {
  try {
    const userId = req.user?.sub;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const user = await userModel.findById(userId);
    if (!user || user.role !== 'restaurant_owner') {
      return res.status(403).json({ error: 'Access denied. Restaurant owner role required.' });
    }

    next();
  } catch (error) {
    console.error('Role verification error:', error);
    return res.status(500).json({ error: 'Failed to verify user role' });
  }
};

const requireCustomer = async (req, res, next) => {
  try {
    const userId = req.user?.sub;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const user = await userModel.findById(userId);
    if (!user || user.role !== 'customer') {
      return res.status(403).json({ error: 'Access denied. Customer role required.' });
    }

    next();
  } catch (error) {
    console.error('Role verification error:', error);
    return res.status(500).json({ error: 'Failed to verify user role' });
  }
};

module.exports = { requireRestaurantOwner, requireCustomer };
