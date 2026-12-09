const db = require('../config/db');

const analyticsModel = {
  getRestaurantAnalytics: async (restaurantId) => {
    // 1. Posted items KPIs (IST: Asia/Kolkata)
    const itemsRes = await db.query(
      `SELECT
         COUNT(*)::int AS total_items_posted,
         COUNT(*) FILTER (
           WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date = (now() AT TIME ZONE 'Asia/Kolkata')::date
         )::int AS items_posted_today,
         COUNT(*) FILTER (
           WHERE is_deactivated = false AND available_quantity > 0 AND pickup_end > now()
         )::int AS active_listings
       FROM posted_items
       WHERE user_id = $1;`,
      [restaurantId]
    );
    const itemStats = itemsRes.rows[0];

    // 2. Orders with earliest item pickup_end for computed display status
    const ordersRes = await db.query(
      `SELECT
         co.id,
         co.total_price,
         co.status,
         co.created_at,
         (co.created_at AT TIME ZONE 'Asia/Kolkata')::date AS ist_date,
         (now() AT TIME ZONE 'Asia/Kolkata')::date AS ist_today,
         date_trunc('month', co.created_at AT TIME ZONE 'Asia/Kolkata') AS ist_month,
         date_trunc('month', now() AT TIME ZONE 'Asia/Kolkata') AS ist_current_month,
         MIN(pi.pickup_end) AS min_pickup_end
       FROM customer_orders co
       JOIN order_items oi ON oi.order_id = co.id
       JOIN posted_items pi ON pi.id = oi.posted_item_id
       WHERE co.restaurant_id = $1
       GROUP BY co.id;`,
      [restaurantId]
    );

    const nowMs = Date.now();
    let totalOrders = 0;
    let ordersToday = 0;
    let ordersFulfilled = 0;
    let ordersCancelled = 0;
    let ordersExpired = 0;
    let ordersFulfilledToday = 0;
    let ordersCancelledToday = 0;
    let ordersExpiredToday = 0;
    let todayRevenue = 0;
    let monthlyRevenue = 0;
    let monthlyTotalOrders = 0;
    let monthlyFulfilled = 0;
    let monthlyCancelled = 0;

    const ordersByDate = {};
    const revenueByDate = {};

    for (const row of ordersRes.rows) {
      totalOrders++;
      const isToday = String(row.ist_date) === String(row.ist_today);
      const isCurrentMonth = String(row.ist_month) === String(row.ist_current_month);

      let displayStatus = 'ACTIVE';
      if (row.status === 'cancelled') {
        displayStatus = 'CANCELLED';
      } else if (row.status === 'fulfilled') {
        displayStatus = 'FULFILLED';
      } else if (new Date(row.min_pickup_end).getTime() < nowMs) {
        displayStatus = 'EXPIRED';
      }

      if (displayStatus === 'FULFILLED') ordersFulfilled++;
      else if (displayStatus === 'CANCELLED') ordersCancelled++;
      else if (displayStatus === 'EXPIRED') ordersExpired++;

      if (isToday) {
        ordersToday++;
        if (displayStatus === 'FULFILLED') {
          ordersFulfilledToday++;
          todayRevenue += Number(row.total_price);
        } else if (displayStatus === 'CANCELLED') {
          ordersCancelledToday++;
        } else if (displayStatus === 'EXPIRED') {
          ordersExpiredToday++;
        }
      }

      if (isCurrentMonth) {
        monthlyTotalOrders++;
        if (displayStatus === 'FULFILLED') {
          monthlyFulfilled++;
          monthlyRevenue += Number(row.total_price);
        } else if (displayStatus === 'CANCELLED') {
          monthlyCancelled++;
        }
      }

      // Format IST date YYYY-MM-DD
      const d = new Date(row.ist_date);
      const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      ordersByDate[dateKey] = (ordersByDate[dateKey] || 0) + 1;
      if (displayStatus === 'FULFILLED') {
        revenueByDate[dateKey] = (revenueByDate[dateKey] || 0) + Number(row.total_price);
      }
    }

    const fulfillmentRate =
      monthlyTotalOrders > 0 ? Number(((monthlyFulfilled / monthlyTotalOrders) * 100).toFixed(1)) : 0;
    const cancellationRate =
      monthlyTotalOrders > 0 ? Number(((monthlyCancelled / monthlyTotalOrders) * 100).toFixed(1)) : 0;

    // 3. Build 30-day gapless series (IST)
    const seriesRes = await db.query(
      `SELECT to_char(d::date, 'YYYY-MM-DD') AS date_key,
              to_char(d::date, 'DD Mon') AS label
       FROM generate_series(
         (now() AT TIME ZONE 'Asia/Kolkata')::date - INTERVAL '29 days',
         (now() AT TIME ZONE 'Asia/Kolkata')::date,
         INTERVAL '1 day'
       ) AS d;`
    );

    const ordersOverTime = seriesRes.rows.map((r) => ({
      date: r.label,
      count: ordersByDate[r.date_key] || 0,
    }));

    const revenueOverTime = seriesRes.rows.map((r) => ({
      date: r.label,
      revenue: Number((revenueByDate[r.date_key] || 0).toFixed(2)),
    }));

    // 4. Top 5 selling items (fulfilled orders only, case-insensitive)
    const topItemsRes = await db.query(
      `SELECT MIN(oi.item_name) AS item_name, SUM(oi.quantity)::int AS total_quantity
       FROM order_items oi
       JOIN customer_orders co ON co.id = oi.order_id
       WHERE co.restaurant_id = $1 AND co.status = 'fulfilled'
       GROUP BY LOWER(TRIM(oi.item_name))
       ORDER BY total_quantity DESC
       LIMIT 5;`,
      [restaurantId]
    );

    // 5. Category breakdown (fulfilled orders only)
    const categoryRes = await db.query(
      `SELECT pi.category, SUM(oi.quantity)::int AS total_quantity
       FROM order_items oi
       JOIN customer_orders co ON co.id = oi.order_id
       JOIN posted_items pi ON pi.id = oi.posted_item_id
       WHERE co.restaurant_id = $1 AND co.status = 'fulfilled'
       GROUP BY pi.category
       ORDER BY total_quantity DESC;`,
      [restaurantId]
    );

    return {
      total_items_posted: itemStats.total_items_posted,
      items_posted_today: itemStats.items_posted_today,
      active_listings: itemStats.active_listings,
      total_orders: totalOrders,
      orders_today: ordersToday,
      orders_fulfilled: ordersFulfilled,
      orders_cancelled: ordersCancelled,
      orders_expired: ordersExpired,
      orders_fulfilled_today: ordersFulfilledToday,
      orders_cancelled_today: ordersCancelledToday,
      orders_expired_today: ordersExpiredToday,
      today_revenue: Number(todayRevenue.toFixed(2)),
      monthly_revenue: Number(monthlyRevenue.toFixed(2)),
      fulfillment_rate: fulfillmentRate,
      cancellation_rate: cancellationRate,
      orders_over_time: ordersOverTime,
      revenue_over_time: revenueOverTime,
      top_selling_items: topItemsRes.rows,
      category_breakdown: categoryRes.rows,
    };
  },
};

module.exports = analyticsModel;
