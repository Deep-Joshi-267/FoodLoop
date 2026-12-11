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

  findByUserId: async (userId, { limit, offset } = {}) => {
    const countRes = await db.query(
      'SELECT COUNT(*)::int AS total FROM posted_items WHERE user_id = $1',
      [userId]
    );
    const total = countRes.rows[0]?.total || 0;

    if (limit !== undefined && offset !== undefined) {
      const res = await db.query(
        'SELECT * FROM posted_items WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
        [userId, limit, offset]
      );
      return { rows: res.rows, total };
    }

    const res = await db.query(
      'SELECT * FROM posted_items WHERE user_id = $1 ORDER BY created_at DESC',
      [userId]
    );
    return { rows: res.rows, total };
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

  findActivePublic: async (category, { restaurantId, limit, offset } = {}) => {
    const conditions = [
      'p.is_deactivated = false',
      'p.pickup_end > now()',
      'p.available_quantity > 0',
    ];
    const params = [];

    if (category && category !== 'All') {
      params.push(category);
      conditions.push(`p.category = $${params.length}`);
    }

    if (restaurantId) {
      params.push(restaurantId);
      conditions.push(`p.user_id = $${params.length}`);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const countRes = await db.query(
      `SELECT COUNT(*)::int AS total FROM posted_items p ${whereClause}`,
      params
    );
    const total = countRes.rows[0]?.total || 0;

    const selectSql = `
      SELECT p.*, u.business_name, u.address
      FROM posted_items p
      JOIN users u ON u.id = p.user_id
      ${whereClause}
      ORDER BY p.created_at DESC
    `;

    let itemsRes;
    if (limit !== undefined && offset !== undefined) {
      const pageParams = [...params, limit, offset];
      itemsRes = await db.query(
        `${selectSql} LIMIT $${pageParams.length - 1} OFFSET $${pageParams.length}`,
        pageParams
      );
    } else {
      itemsRes = await db.query(selectSql, params);
    }

    const items = itemsRes.rows;
    if (items.length === 0) {
      return { items: [], imagesByUser: {}, total };
    }

    const userIds = [...new Set(items.map((item) => item.user_id))];
    const imgsRes = await db.query(
      `SELECT user_id, image_url FROM restaurant_images
       WHERE user_id = ANY($1::uuid[])
       ORDER BY display_order ASC`,
      [userIds]
    );

    const imagesByUser = {};
    for (const row of imgsRes.rows) {
      if (!imagesByUser[row.user_id]) imagesByUser[row.user_id] = [];
      imagesByUser[row.user_id].push(row.image_url);
    }

    return { items, imagesByUser, total };
  },
};

module.exports = postedItemModel;
