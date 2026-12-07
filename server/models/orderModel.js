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
};

module.exports = orderModel;
