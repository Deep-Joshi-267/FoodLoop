const db = require('../config/db');

const generateOrderCode = () => {
  return String(Math.floor(100000 + Math.random() * 900000));
};

const orderModel = {
  placeOrder: async ({ customerId, restaurantId, items }) => {
    const client = await db.pool.connect();

    try {
      await client.query('BEGIN');

      const snapshots = [];
      let totalPrice = 0;

      // 1. Guarded stock deduction for each item
      for (const reqItem of items) {
        const updateRes = await client.query(
          `UPDATE posted_items
           SET available_quantity = available_quantity - $1,
               updated_at = now()
           WHERE id = $2
             AND user_id = $3
             AND is_deactivated = false
             AND pickup_end > now()
             AND available_quantity >= $1
           RETURNING id, name, price, is_veg, available_quantity;`,
          [reqItem.quantity, reqItem.postedItemId, restaurantId]
        );

        if (updateRes.rows.length === 0) {
          const checkRes = await client.query(
            'SELECT name, available_quantity, is_deactivated, pickup_end FROM posted_items WHERE id = $1',
            [reqItem.postedItemId]
          );
          const row = checkRes.rows[0];
          const err = new Error(
            row
              ? `${row.name}: only ${row.available_quantity} left`
              : `Item #${reqItem.postedItemId} is no longer available`
          );
          err.statusCode = 409;
          throw err;
        }

        const dbItem = updateRes.rows[0];
        const pricePerUnit = Number(dbItem.price);
        const lineTotal = Number((pricePerUnit * reqItem.quantity).toFixed(2));
        totalPrice += lineTotal;

        snapshots.push({
          postedItemId: dbItem.id,
          itemName: dbItem.name,
          pricePerUnit,
          isVeg: dbItem.is_veg,
          quantity: reqItem.quantity,
          lineTotal,
        });
      }

      totalPrice = Number(totalPrice.toFixed(2));

      // 2. Insert into customer_orders with unique 6-digit order_code (retry on collision)
      let orderRow = null;
      let attempts = 0;
      while (!orderRow && attempts < 10) {
        attempts++;
        const orderCode = generateOrderCode();
        try {
          const orderRes = await client.query(
            `INSERT INTO customer_orders (order_code, customer_id, restaurant_id, total_price, created_at)
             VALUES ($1, $2, $3, $4, now())
             RETURNING *;`,
            [orderCode, customerId, restaurantId, totalPrice]
          );
          orderRow = orderRes.rows[0];
        } catch (err) {
          if (err.code === '23505') {
            // Unique violation on order_code, retry
            continue;
          }
          throw err;
        }
      }

      if (!orderRow) {
        throw new Error('Failed to generate unique order code. Please try again.');
      }

      // 3. Insert snapshot rows into order_items
      for (const snap of snapshots) {
        await client.query(
          `INSERT INTO order_items (
             order_id, posted_item_id, item_name, price_per_unit, is_veg, quantity, line_total
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7);`,
          [
            orderRow.id,
            snap.postedItemId,
            snap.itemName,
            snap.pricePerUnit,
            snap.isVeg,
            snap.quantity,
            snap.lineTotal,
          ]
        );
      }

      await client.query('COMMIT');
      return {
        order_code: orderRow.order_code,
        total_price: Number(orderRow.total_price),
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },

  findByCustomerId: async (customerId) => {
    const ordersRes = await db.query(
      `SELECT
         co.id,
         co.order_code,
         co.restaurant_id,
         co.total_price,
         co.status,
         co.created_at,
         u.business_name AS restaurant_name,
         (
           SELECT ri.image_url
           FROM restaurant_images ri
           WHERE ri.user_id = co.restaurant_id
           ORDER BY ri.display_order ASC
           LIMIT 1
         ) AS restaurant_image
       FROM customer_orders co
       JOIN users u ON u.id = co.restaurant_id
       WHERE co.customer_id = $1
       ORDER BY co.created_at DESC;`,
      [customerId]
    );

    const orders = ordersRes.rows;
    if (orders.length === 0) return [];

    const orderIds = orders.map((o) => o.id);
    const itemsRes = await db.query(
      `SELECT
         oi.order_id,
         oi.posted_item_id,
         oi.item_name,
         oi.price_per_unit,
         oi.is_veg,
         oi.quantity,
         oi.line_total,
         pi.pickup_end
       FROM order_items oi
       JOIN posted_items pi ON pi.id = oi.posted_item_id
       WHERE oi.order_id = ANY($1::int[])
       ORDER BY oi.id ASC;`,
      [orderIds]
    );

    const itemsByOrder = {};
    for (const row of itemsRes.rows) {
      if (!itemsByOrder[row.order_id]) itemsByOrder[row.order_id] = [];
      itemsByOrder[row.order_id].push(row);
    }

    const nowMs = Date.now();
    const mappedOrders = orders.map((order) => {
      const orderItems = itemsByOrder[order.id] || [];
      const allPickupWindowsValid =
        orderItems.length > 0 &&
        orderItems.every((it) => new Date(it.pickup_end).getTime() > nowMs);

      const canCancel = order.status === 'active' && allPickupWindowsValid;

      return {
        id: order.id,
        order_code: order.order_code,
        restaurant_name: order.restaurant_name || 'Local Kitchen',
        restaurant_image: order.restaurant_image || null,
        created_at: order.created_at,
        status: order.status,
        total_price: Number(order.total_price),
        can_cancel: canCancel,
        items: orderItems.map((it) => ({
          name: it.item_name,
          quantity: it.quantity,
          is_veg: it.is_veg,
          price_per_unit: Number(it.price_per_unit),
        })),
      };
    });

    return { orders: mappedOrders, total };
  },

  cancelOrder: async ({ orderId, customerId }) => {
    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');

      const orderRes = await client.query(
        'SELECT * FROM customer_orders WHERE id = $1 FOR UPDATE;',
        [orderId]
      );
      const order = orderRes.rows[0];

      if (!order) {
        const err = new Error('Order not found.');
        err.statusCode = 404;
        throw err;
      }
      if (order.customer_id !== customerId) {
        const err = new Error('You do not have permission to cancel this order.');
        err.statusCode = 403;
        throw err;
      }
      if (order.status === 'cancelled') {
        const err = new Error('This order is already cancelled.');
        err.statusCode = 400;
        throw err;
      }

      const itemsRes = await client.query(
        `SELECT oi.posted_item_id, oi.quantity, pi.pickup_end
         FROM order_items oi
         JOIN posted_items pi ON pi.id = oi.posted_item_id
         WHERE oi.order_id = $1;`,
        [orderId]
      );

      const nowMs = Date.now();
      const hasExpiredItem = itemsRes.rows.some(
        (it) => new Date(it.pickup_end).getTime() <= nowMs
      );
      if (hasExpiredItem) {
        const err = new Error('Cannot cancel order because the pickup window has already passed.');
        err.statusCode = 400;
        throw err;
      }

      for (const item of itemsRes.rows) {
        await client.query(
          `UPDATE posted_items
           SET available_quantity = available_quantity + $1,
               updated_at = now()
           WHERE id = $2;`,
          [item.quantity, item.posted_item_id]
        );
      }

      await client.query(
        `UPDATE customer_orders
         SET status = 'cancelled',
             cancelled_at = now()
         WHERE id = $1;`,
        [orderId]
      );

      await client.query('COMMIT');
      return { id: orderId, status: 'cancelled', can_cancel: false };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },

  findByRestaurantId: async (restaurantId, { limit, offset } = {}) => {
    const countRes = await db.query(
      'SELECT COUNT(*)::int AS total FROM customer_orders WHERE restaurant_id = $1',
      [restaurantId]
    );
    const total = countRes.rows[0]?.total || 0;

    const baseQuery = `SELECT
         co.id,
         co.order_code,
         co.total_price,
         co.status,
         co.created_at,
         u.full_name AS customer_name,
         u.phone AS customer_phone
       FROM customer_orders co
       JOIN users u ON u.id = co.customer_id
       WHERE co.restaurant_id = $1
       ORDER BY co.created_at DESC`;

    const ordersRes =
      limit !== undefined && offset !== undefined
        ? await db.query(`${baseQuery} LIMIT $2 OFFSET $3;`, [restaurantId, limit, offset])
        : await db.query(`${baseQuery};`, [restaurantId]);

    const orders = ordersRes.rows;
    if (orders.length === 0) return { orders: [], total };

    const orderIds = orders.map((o) => o.id);
    const itemsRes = await db.query(
      `SELECT
         oi.order_id,
         oi.item_name,
         oi.price_per_unit,
         oi.quantity,
         pi.pickup_end
       FROM order_items oi
       JOIN posted_items pi ON pi.id = oi.posted_item_id
       WHERE oi.order_id = ANY($1::int[])
       ORDER BY oi.id ASC;`,
      [orderIds]
    );

    const itemsByOrder = {};
    for (const row of itemsRes.rows) {
      if (!itemsByOrder[row.order_id]) itemsByOrder[row.order_id] = [];
      itemsByOrder[row.order_id].push(row);
    }

    const nowMs = Date.now();
    const mappedOrders = orders.map((order) => {
      const orderItems = itemsByOrder[order.id] || [];
      const minPickupEndMs =
        orderItems.length > 0
          ? Math.min(...orderItems.map((it) => new Date(it.pickup_end).getTime()))
          : 0;

      let displayStatus = 'ACTIVE';
      if (order.status === 'cancelled') {
        displayStatus = 'CANCELLED';
      } else if (order.status === 'fulfilled') {
        displayStatus = 'FULFILLED';
      } else if (minPickupEndMs < nowMs) {
        displayStatus = 'EXPIRED';
      }

      const canFulfill = order.status === 'active' && minPickupEndMs > nowMs;

      return {
        id: order.id,
        order_code: order.order_code,
        customer_name: order.customer_name || 'Customer',
        customer_phone: order.customer_phone || 'N/A',
        total_price: Number(order.total_price),
        created_at: order.created_at,
        status: displayStatus,
        can_fulfill: canFulfill,
        items: orderItems.map((it) => ({
          name: it.item_name,
          quantity: it.quantity,
          price_per_unit: Number(it.price_per_unit),
        })),
      };
    });

    return { orders: mappedOrders, total };
  },

  fulfillOrder: async ({ orderId, restaurantId }) => {
    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');

      const orderRes = await client.query(
        'SELECT * FROM customer_orders WHERE id = $1 FOR UPDATE;',
        [orderId]
      );
      const order = orderRes.rows[0];

      if (!order) {
        const err = new Error('Order not found.');
        err.statusCode = 404;
        throw err;
      }
      if (order.restaurant_id !== restaurantId) {
        const err = new Error('You do not have permission to fulfill this order.');
        err.statusCode = 403;
        throw err;
      }
      if (order.status !== 'active') {
        const err = new Error(`Cannot fulfill order with status "${order.status}".`);
        err.statusCode = 400;
        throw err;
      }

      const itemsRes = await client.query(
        `SELECT pi.pickup_end
         FROM order_items oi
         JOIN posted_items pi ON pi.id = oi.posted_item_id
         WHERE oi.order_id = $1;`,
        [orderId]
      );

      const nowMs = Date.now();
      const minPickupEndMs =
        itemsRes.rows.length > 0
          ? Math.min(...itemsRes.rows.map((it) => new Date(it.pickup_end).getTime()))
          : 0;

      if (minPickupEndMs <= nowMs) {
        const err = new Error('Cannot fulfill order because the pickup window has already passed.');
        err.statusCode = 400;
        throw err;
      }

      await client.query(
        `UPDATE customer_orders
         SET status = 'fulfilled',
             fulfilled_at = now()
         WHERE id = $1;`,
        [orderId]
      );

      await client.query('COMMIT');
      return { id: orderId, status: 'FULFILLED', can_fulfill: false };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },
};

module.exports = orderModel;
