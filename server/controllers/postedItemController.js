const postedItemModel = require('../models/postedItemModel');
const { isCloudinaryConfigured, uploadBufferToCloudinary } = require('../config/cloudinary');

const ALLOWED_CATEGORIES = [
  'Dessert',
  'Ice Cream',
  'Burger',
  'Fries',
  'Sandwich',
  'Pizza',
  'Cold Coffee',
  'Paratha',
  'Other',
];

const computeStatus = (item) => {
  if (item.is_deactivated) return 'DEACTIVATED';
  if (Number(item.available_quantity) === 0) return 'SOLD OUT';
  if (new Date(item.pickup_end).getTime() < Date.now()) return 'EXPIRED';
  return 'ACTIVE';
};

const postedItemController = {
  // POST /api/posted-items
  createPostedItem: async (req, res) => {
    try {
      const userId = req.user.sub;
      const {
        name,
        category,
        description,
        price,
        total_quantity,
        is_veg,
        pickup_start,
        pickup_end,
      } = req.body;

      if (!req.file) {
        return res.status(400).json({ error: 'Item image is required.' });
      }
      if (!name || !name.trim()) {
        return res.status(400).json({ error: 'Item name is required.' });
      }
      if (!category || !ALLOWED_CATEGORIES.includes(category)) {
        return res.status(400).json({ error: 'Valid category is required.' });
      }
      const parsedPrice = Number(price);
      if (Number.isNaN(parsedPrice) || parsedPrice <= 0) {
        return res.status(400).json({ error: 'Price must be a positive number.' });
      }
      const parsedQty = parseInt(total_quantity, 10);
      if (Number.isNaN(parsedQty) || parsedQty <= 0) {
        return res.status(400).json({ error: 'Quantity must be greater than 0.' });
      }
      if (is_veg === undefined || is_veg === null || is_veg === '') {
        return res.status(400).json({ error: 'Veg / Non-Veg selection is required.' });
      }
      if (!pickup_start || !pickup_end) {
        return res.status(400).json({ error: 'Pickup start and end times are required.' });
      }
      if (new Date(pickup_end).getTime() <= new Date(pickup_start).getTime()) {
        return res.status(400).json({ error: 'Pickup end time must be after pickup start time.' });
      }

      const isVegBool = is_veg === true || is_veg === 'true';
      const imageUrl = isCloudinaryConfigured()
        ? await uploadBufferToCloudinary(req.file.buffer, 'foodloop/items')
        : `/uploads/${req.file.filename}`;

      const created = await postedItemModel.createItem({
        userId,
        name: name.trim(),
        category,
        description: description ? description.trim() : '',
        price: parsedPrice,
        totalQuantity: parsedQty,
        isVeg: isVegBool,
        pickupStart: new Date(pickup_start).toISOString(),
        pickupEnd: new Date(pickup_end).toISOString(),
        imageUrl,
      });

      return res.status(201).json({
        message: 'Item posted successfully',
        item: { ...created, status: computeStatus(created) },
      });
    } catch (error) {
      console.error('Error creating posted item:', error);
      return res.status(500).json({ error: 'Failed to post item', details: error.message });
    }
  },

  // GET /api/posted-items/mine
  getMyPostedItems: async (req, res) => {
    try {
      const userId = req.user.sub;
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.max(1, parseInt(req.query.limit, 10) || 10);
      const offset = (page - 1) * limit;

      const { rows, total } = await postedItemModel.findByUserId(userId, { limit, offset });
      const items = rows.map((row) => ({
        ...row,
        status: computeStatus(row),
      }));
      return res.status(200).json({ items, total, page, limit });
    } catch (error) {
      console.error('Error fetching owner posted items:', error);
      return res.status(500).json({ error: 'Failed to fetch posted items', details: error.message });
    }
  },

  // PATCH /api/posted-items/:id/deactivate
  deactivatePostedItem: async (req, res) => {
    try {
      const userId = req.user.sub;
      const itemId = parseInt(req.params.id, 10);

      if (Number.isNaN(itemId)) {
        return res.status(400).json({ error: 'Invalid item ID.' });
      }

      const existing = await postedItemModel.findById(itemId);
      if (!existing) {
        return res.status(404).json({ error: 'Item not found.' });
      }
      if (existing.user_id !== userId) {
        return res.status(403).json({ error: 'You do not have permission to deactivate this item.' });
      }

      const updated = await postedItemModel.deactivateItem(itemId, userId);
      return res.status(200).json({
        message: 'Item deactivated successfully',
        item: { ...updated, status: computeStatus(updated) },
      });
    } catch (error) {
      console.error('Error deactivating item:', error);
      return res.status(500).json({ error: 'Failed to deactivate item', details: error.message });
    }
  },

  // GET /api/posted-items (public, for Explore & StoreDetails)
  getPublicPostedItems: async (req, res) => {
    try {
      const { category, restaurant_id } = req.query;
      const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = hasPagination ? Math.max(1, parseInt(req.query.limit, 10) || 15) : undefined;
      const offset = hasPagination ? (page - 1) * limit : undefined;

      const { items: rows, imagesByUser, total } = await postedItemModel.findActivePublic(category, {
        restaurantId: restaurant_id || undefined,
        limit,
        offset,
      });
      const items = rows.map((row) => ({
        ...row,
        status: 'ACTIVE',
      }));

      // Group items by restaurant (user_id) for StoreCard & StoreDetails
      const storesMap = {};
      for (const row of rows) {
        if (!storesMap[row.user_id]) {
          const showcaseImages = imagesByUser[row.user_id] || [];
          storesMap[row.user_id] = {
            id: row.user_id,
            name: row.business_name || 'Local Kitchen',
            distance: row.address || 'Nearby',
            showcaseImages: showcaseImages.length > 0 ? showcaseImages : [row.image_url],
            items: [],
          };
        }

        const start = new Date(row.pickup_start);
        const end = new Date(row.pickup_end);
        const timeOpts = { hour: 'numeric', minute: '2-digit', hour12: true };
        const pickupWindow = `${start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${start.toLocaleTimeString('en-IN', timeOpts)} - ${end.toLocaleTimeString('en-IN', timeOpts)}`;

        storesMap[row.user_id].items.push({
          id: row.id,
          name: row.name,
          description: row.description,
          discountedPrice: Number(row.price),
          availableQuantity: row.available_quantity,
          pickupWindow,
          pickupDeadline: row.pickup_end,
          isVeg: row.is_veg,
          category: row.category,
          image: row.image_url,
        });
      }

      return res.status(200).json({
        items,
        stores: Object.values(storesMap),
        total,
        page,
        limit: limit || total,
      });
    } catch (error) {
      console.error('Error fetching public posted items:', error);
      return res.status(500).json({ error: 'Failed to fetch items', details: error.message });
    }
  },
};

module.exports = postedItemController;
