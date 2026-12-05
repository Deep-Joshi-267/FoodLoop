const db = require('../config/db');

const postedItemModel = {
  createItem: async ({
    userId,
    name,
    category,
    description,
    price,
    totalQuantity,
    isVeg,
    pickupStart,
    pickupEnd,
    imageUrl,
  }) => {
    const query = `
      INSERT INTO posted_items (
        user_id, name, category, description, price,
        total_quantity, available_quantity, is_veg,
        pickup_start, pickup_end, image_url, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8, $9, $10, now(), now())
      RETURNING *;
    `;
    const res = await db.query(query, [
      userId,
      name,
      category,
      description,
      price,
      totalQuantity,
      isVeg,
      pickupStart,
      pickupEnd,
      imageUrl,
    ]);
    return res.rows[0];
  },

  findByUserId: async (userId) => {
    const res = await db.query(
      'SELECT * FROM posted_items WHERE user_id = $1 ORDER BY created_at DESC',
      [userId]
    );
    return res.rows;
  },

  findById: async (id) => {
    const res = await db.query('SELECT * FROM posted_items WHERE id = $1', [id]);
    return res.rows[0];
  },

  deactivateItem: async (id, userId) => {
    const res = await db.query(
      `UPDATE posted_items
       SET is_deactivated = true, updated_at = now()
       WHERE id = $1 AND user_id = $2
       RETURNING *;`,
      [id, userId]
    );
    return res.rows[0];
  },

  findActivePublic: async (category) => {
    const baseWhere = `
      WHERE is_deactivated = false
        AND pickup_end > now()
        AND available_quantity > 0
    `;

    if (!category || category === 'All') {
      const res = await db.query(
        `SELECT * FROM posted_items ${baseWhere} ORDER BY created_at DESC`
      );
      return res.rows;
    }

    const res = await db.query(
      `SELECT * FROM posted_items ${baseWhere} AND category = $1 ORDER BY created_at DESC`,
      [category]
    );
    return res.rows;
  },
};

module.exports = postedItemModel;
