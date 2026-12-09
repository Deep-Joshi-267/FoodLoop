const { GoogleGenAI } = require('@google/genai');
const db = require('../config/db');
const AnalyticsModel = require('../models/analyticsModel');

const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured');
  }
  return new GoogleGenAI({ apiKey });
};

const getModelName = () => process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

const computeItemStatus = (row) => {
  if (row.is_deactivated) return 'DEACTIVATED';
  if (Number(row.available_quantity) === 0) return 'SOLD OUT';
  if (new Date(row.pickup_end) < new Date()) return 'EXPIRED';
  return 'ACTIVE';
};

const aiAgentController = {
  async chat(req, res) {
    try {
      const restaurantId = req.user.sub;
      const { message, history } = req.body || {};

      if (!message || typeof message !== 'string' || !message.trim()) {
        return res.status(400).json({ error: 'Message is required.' });
      }

      // 1. Assemble pre-scoped snapshot for ONLY this restaurant
      const [analytics, itemsRes, todayOrdersRes] = await Promise.all([
        AnalyticsModel.getRestaurantAnalytics(restaurantId),
        db.query(
          `SELECT name, category, price, total_quantity, available_quantity, is_veg, pickup_start, pickup_end, is_deactivated
           FROM posted_items
           WHERE user_id = $1
           ORDER BY created_at DESC
           LIMIT 50;`,
          [restaurantId]
        ),
        db.query(
          `SELECT co.order_code, co.status, co.total_price, co.created_at,
                  u.full_name AS customer_name,
                  COALESCE(
                    json_agg(
                      json_build_object(
                        'item_name', oi.item_name,
                        'quantity', oi.quantity,
                        'price_per_unit', oi.price_per_unit
                      )
                    ) FILTER (WHERE oi.id IS NOT NULL),
                    '[]'::json
                  ) AS items
           FROM customer_orders co
           JOIN users u ON u.id = co.customer_id
           LEFT JOIN order_items oi ON oi.order_id = co.id
           WHERE co.restaurant_id = $1
             AND (co.created_at AT TIME ZONE 'Asia/Kolkata')::date = (now() AT TIME ZONE 'Asia/Kolkata')::date
           GROUP BY co.id, u.full_name
           ORDER BY co.created_at DESC
           LIMIT 50;`,
          [restaurantId]
        ),
      ]);

      const postedItems = itemsRes.rows.map((item) => ({
        name: item.name,
        category: item.category,
        price: Number(item.price),
        total_quantity: item.total_quantity,
        available_quantity: item.available_quantity,
        is_veg: item.is_veg,
        pickup_start: item.pickup_start,
        pickup_end: item.pickup_end,
        status: computeItemStatus(item),
      }));

      const snapshot = {
        analytics,
        posted_items: postedItems,
        todays_received_orders: todayOrdersRes.rows,
      };

      const systemInstruction = `You are FoodLoop AI Assistant for a restaurant owner on FoodLoop (a surplus-food marketplace).
You MUST strictly follow these rules:
1. You may ONLY answer questions about:
   (a) This specific restaurant's own FoodLoop data (sales, revenue, items, orders, customers) using ONLY the JSON snapshot below. Never invent, estimate, or extrapolate numbers not present in the snapshot.
   (b) General how-to / FAQ questions about using FoodLoop as a restaurant owner (e.g., how to post items, what statuses mean — ACTIVE, SOLD OUT, EXPIRED, DEACTIVATED for items; ACTIVE, FULFILLED, CANCELLED, EXPIRED for orders — whether an image is required when posting, how to edit profile info, how pickup windows work).
2. If the user asks about ANYTHING else (weather, general knowledge, coding help, math, other restaurants' data, personal opinions, or unrelated topics), politely refuse with a short message asking them to ask something relevant to their FoodLoop account instead.
3. Never mention or answer about any other restaurant's data under any circumstance.
4. Keep responses concise, helpful, and formatted cleanly. Currency is INR (₹).

RESTAURANT DATA SNAPSHOT (ONLY THIS RESTAURANT):
${JSON.stringify(snapshot)}`;

      const safeHistory = Array.isArray(history)
        ? history
            .filter(
              (turn) =>
                turn &&
                (turn.role === 'user' || turn.role === 'model') &&
                typeof turn.text === 'string' &&
                turn.text.trim()
            )
            .slice(-20)
            .map((turn) => ({
              role: turn.role,
              parts: [{ text: turn.text }],
            }))
        : [];

      const contents = [
        ...safeHistory,
        { role: 'user', parts: [{ text: message.trim() }] },
      ];

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: getModelName(),
        config: { systemInstruction },
        contents,
      });

      const reply = (response.text || '').trim();
      if (!reply) {
        return res.status(502).json({ error: 'No response generated. Please try again.' });
      }

      return res.json({ reply });
    } catch (err) {
      console.error('AI Agent chat error:', err);
      return res.status(500).json({ error: 'Failed to get AI response. Please try again.' });
    }
  },

  async generateDescription(req, res) {
    try {
      const { item_name } = req.body || {};

      if (!item_name || typeof item_name !== 'string' || !item_name.trim()) {
        return res.status(400).json({ error: 'Please enter an item name first.' });
      }

      const systemInstruction = `You are a food copywriter for FoodLoop, a surplus-food marketplace.
Given an item name:
1. First, judge whether it plausibly names a real, actual food or drink item.
2. If it is NOT a plausible food or drink item (e.g., gibberish, random characters, non-food objects, empty), respond with the exact prefix "INVALID_ITEM:" followed by a short, polite message asking the user to enter a valid food item name.
3. If it IS a plausible food or drink item, write a short, appetizing description of roughly 20-25 words suitable for a surplus-food listing. Return ONLY the description text — no quotes, no labels, no extra commentary.`;

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: getModelName(),
        config: { systemInstruction },
        contents: `Item name: ${item_name.trim()}`,
      });

      const text = (response.text || '').trim();
      if (!text) {
        return res.status(502).json({ error: 'Failed to generate description. Please try again.' });
      }

      if (text.startsWith('INVALID_ITEM:')) {
        const msg = text.replace(/^INVALID_ITEM:\s*/i, '').trim() || 'Please enter a valid food item name.';
        return res.status(400).json({ error: msg });
      }

      return res.json({ description: text });
    } catch (err) {
      console.error('AI Agent generateDescription error:', err);
      return res.status(500).json({ error: 'Failed to generate description. Please try again.' });
    }
  },
};

module.exports = aiAgentController;
