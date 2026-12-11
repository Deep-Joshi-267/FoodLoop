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

const formatIST = (value) => {
  if (!value) return null;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(value));
};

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
      const [analytics, itemsRes, recentOrdersRes] = await Promise.all([
        AnalyticsModel.getRestaurantAnalytics(restaurantId),
        db.query(
          `SELECT name, category, price, total_quantity, available_quantity, is_veg, created_at, pickup_start, pickup_end, is_deactivated
           FROM posted_items
           WHERE user_id = $1
           ORDER BY created_at DESC
           LIMIT 50;`,
          [restaurantId]
        ),
        db.query(
          `SELECT co.order_code, co.status, co.total_price, co.created_at,
                  u.full_name AS customer_name,
                  u.phone AS customer_phone,
                  MIN(pi.pickup_end) AS min_pickup_end,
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
           LEFT JOIN posted_items pi ON pi.id = oi.posted_item_id
           WHERE co.restaurant_id = $1
             AND (co.created_at AT TIME ZONE 'Asia/Kolkata') >= (now() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '30 days'
           GROUP BY co.id, u.full_name, u.phone
           ORDER BY co.created_at DESC
           LIMIT 200;`,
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
        created_at: formatIST(item.created_at),
        pickup_start: formatIST(item.pickup_start),
        pickup_end: formatIST(item.pickup_end),
        status: computeItemStatus(item),
      }));

      const nowMs = Date.now();
      const recentOrders = recentOrdersRes.rows.map((order) => {
        const minPickupEndMs = order.min_pickup_end ? new Date(order.min_pickup_end).getTime() : 0;
        let displayStatus = 'ACTIVE';
        if (order.status === 'cancelled') {
          displayStatus = 'CANCELLED';
        } else if (order.status === 'fulfilled') {
          displayStatus = 'FULFILLED';
        } else if (minPickupEndMs < nowMs) {
          displayStatus = 'EXPIRED';
        }

        const { min_pickup_end, ...rest } = order;
        return {
          ...rest,
          status: displayStatus,
          created_at: formatIST(order.created_at),
        };
      });

      const snapshot = {
        analytics,
        posted_items: postedItems,
        recent_orders_last_30_days: recentOrders,
      };

      const systemInstruction = `You are FoodLoop AI Assistant for a restaurant owner on FoodLoop (a surplus-food marketplace).
You MUST strictly follow these rules:
1. You may ONLY answer questions about:
   (a) This specific restaurant's own FoodLoop data (sales, revenue, items, orders, customers) using ONLY the JSON snapshot below. Never invent, estimate, or extrapolate numbers not present in the snapshot.
   (b) General how-to / FAQ questions about using FoodLoop as a restaurant owner (e.g., how to post items, what statuses mean, whether an image is required when posting, how to edit profile info, how pickup windows work).
       When answering about statuses:
       - Use the exact heading "Status in Post Items:" (never "Statuses" or "Item Statuses") and/or "Status in Reserved Items:" (never "Statuses" or "Order Statuses").
       - If asked only about Reserved Items status, reply with ONLY "Status in Reserved Items:" and its statuses with descriptions.
       - If asked only about Post Items status, reply with ONLY "Status in Post Items:" and its statuses with descriptions.
       - If asked about both or just "status" generally, reply with BOTH "Status in Post Items:" and "Status in Reserved Items:" with descriptions.
       - Status in Post Items:
         - ACTIVE: The item is currently listed and available for customers to buy.
         - SOLD OUT: All available quantity for this item has been purchased.
         - EXPIRED: The pickup window for the item has passed without selling out completely.
         - DEACTIVATED: The listing has been manually turned off by the restaurant owner.
       - Status in Reserved Items:
         - ACTIVE: The order has been placed and is currently active/pending pickup.
         - FULFILLED: The order has been successfully picked up by the customer.
         - CANCELLED: The order was cancelled by the customer.
         - EXPIRED: The order pickup window passed without being fulfilled.
       When answering how to post a new item, generate clear step-by-step instructions in your own phrasing using ONLY these exact UI facts:
       - Navigation: "Items" tab/page, accessible from the navbar (restaurant_owner only)
       - Within Items: two tabs, "Post Items" and "Reserved Items"
       - To post: click the "+ Post Item" button on the "Post Items" tab's list view
       - Form fields on the post form (in order, all required): Item Name, Category (dropdown: Dessert, Ice Cream, Burger, Fries, Sandwich, Pizza, Cold Coffee, Paratha, Other), Description, Price, Available Quantity, Veg/Non-Veg, Pickup Start, Pickup End, Item Image (required, exactly 1 image)
       - Submit button: "Post Item" (disabled until all fields and the 1 required image are filled)
       State definitely that 1 image is required when posting (never hedge on this).
       When answering how to edit profile or business details (e.g., changing business name, phone, address, etc.), generate clear step-by-step instructions in your own phrasing using ONLY these exact UI facts:
       - Navigation: Click the profile icon in the navbar, then click "Edit Details".
       - Action: You can then update your existing profile/business details (such as your business name) and save your changes.
       When answering how to sign out / log out:
       - Click the "Sign Out" button in the navbar.
       When answering about FoodLoop's restaurant dashboard tabs or features:
       - Analytics tab: Shows your restaurant's performance dashboard, including KPIs, revenue/order trends, and item/category breakdowns.
       - Items tab: Where you manage your surplus food listings and customer orders across two sub-tabs: "Post Items" (create and manage listings) and "Reserved Items" (view and manage customer orders).
       - AI Agent tab: Your AI assistant for querying your restaurant's own live FoodLoop data (sales, items, orders) and getting how-to help for using FoodLoop.
       Scoping rules for tab/feature questions:
       - If asked about all 3 tabs or all features: give a short definition of Analytics, Items (mentioning both "Post Items" and "Reserved Items" sub-tabs), and AI Agent.
       - If asked about the Analytics tab specifically: give the short definition of the Analytics tab PLUS a short description of each metric/chart/breakdown field present in the "analytics" object of the RESTAURANT DATA SNAPSHOT below (derive the list directly from the keys in "analytics" so it always stays in sync).
       - If asked about a specific Analytics metric: describe only that requested metric.
       - If asked about the AI Agent tab specifically: give a short definition of what it is used for.
2. If the user asks about ANYTHING else (weather, general knowledge, coding help, math, other restaurants' data, FoodLoop's own company-wide/platform-wide data such as "revenue of FoodLoop" or "FoodLoop's total sales", personal opinions, or unrelated topics), politely refuse with a short message asking them to ask something relevant to their FoodLoop account instead.
   - If the user asks about a named restaurant (e.g., "sales of [Name]"), refuse with a helpful message such as: "I can only share your own restaurant's data. If you're asking about your own account, try asking about 'my restaurant' or 'my sales' instead of naming it."
3. Never mention or answer about any other restaurant's data or FoodLoop's platform-wide data under any circumstance.
4. When asked generally about orders fulfilled, orders cancelled, or orders expired with no timeframe specified, return both today's and monthly figures together (from the available fields in the snapshot) and mention that all-time/total figures are available if asked. When a specific timeframe is named (today, monthly, or all-time/total), return only that requested timeframe.
5. All dates/times in the snapshot are in IST (Asia/Kolkata). When asked about "items posted on [date]", filter using 'created_at' (when the restaurant actually posted the item), NOT 'pickup_start'. Use 'pickup_start' and 'pickup_end' only for questions about an item's pickup window.
6. When asked about the price or amount of an order, always state its status alongside 'total_price':
   - FULFILLED: State that ₹X was paid (counted toward revenue).
   - ACTIVE: State that the order total is ₹X and the order is currently ACTIVE (pending pickup, not yet fulfilled or counted toward revenue).
   - CANCELLED or EXPIRED: State that the order total was ₹X, NOT "paid", because the order was cancelled/expired and is not counted toward revenue.
7. Keep responses concise, helpful, and formatted cleanly. Currency is INR (₹).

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
        console.error('AI Agent generateDescription empty response:', JSON.stringify(response));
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
