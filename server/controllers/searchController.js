const db = require('../config/db');

const searchController = {
  // GET /api/search/suggestions?q=...
  getSuggestions: async (req, res) => {
    try {
      const q = (req.query.q || '').trim();
      if (!q) {
        return res.status(200).json({ items: [], restaurants: [] });
      }

      const pattern = `%${q}%`;

      const [itemsRes, restaurantsRes] = await Promise.all([
        db.query(
          `SELECT MIN(TRIM(p.name)) AS name
           FROM posted_items p
           WHERE p.is_deactivated = false
             AND p.pickup_end > now()
             AND p.available_quantity > 0
             AND (p.name ILIKE $1 OR p.category ILIKE $1)
           GROUP BY LOWER(TRIM(p.name))
           ORDER BY MIN(TRIM(p.name)) ASC
           LIMIT 3;`,
          [pattern]
        ),
        db.query(
          `SELECT DISTINCT u.id, u.business_name
           FROM users u
           JOIN posted_items p ON p.user_id = u.id
           WHERE u.role = 'restaurant_owner'
             AND u.business_name ILIKE $1
             AND p.is_deactivated = false
             AND p.pickup_end > now()
             AND p.available_quantity > 0
           ORDER BY u.business_name ASC
           LIMIT 3;`,
          [pattern]
        ),
      ]);

      return res.status(200).json({
        items: itemsRes.rows.map((r) => r.name),
        restaurants: restaurantsRes.rows.map((r) => ({
          id: r.id,
          name: r.business_name,
        })),
      });
    } catch (error) {
      console.error('Error fetching search suggestions:', error);
      return res.status(500).json({ error: 'Failed to fetch search suggestions' });
    }
  },
};

module.exports = searchController;
