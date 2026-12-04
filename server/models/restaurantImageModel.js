const db = require('../config/db');

const restaurantImageModel = {
  getByUserId: async (userId) => {
    const res = await db.query(
      'SELECT * FROM restaurant_images WHERE user_id = $1 ORDER BY display_order ASC',
      [userId]
    );
    return res.rows;
  },

  replaceUserImages: async (userId, imageUrls) => {
    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM restaurant_images WHERE user_id = $1', [userId]);

      const inserted = [];
      for (let i = 0; i < imageUrls.length; i++) {
        const res = await client.query(
          `INSERT INTO restaurant_images (user_id, image_url, display_order, created_at, updated_at)
           VALUES ($1, $2, $3, now(), now())
           RETURNING *;`,
          [userId, imageUrls[i], i]
        );
        inserted.push(res.rows[0]);
      }

      await client.query('COMMIT');
      return inserted;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },
};

module.exports = restaurantImageModel;
