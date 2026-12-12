import React, { useState, useEffect } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts';
import { Container } from '../components/common/Container/Container';
import { useAuth } from '../context/AuthContext';
import { useCountUp } from '../hooks/useCountUp';
import { APP_CONFIG } from '../config/appConfig';
import './Analytics.css';

const BACKEND_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const STATUS_COLORS = {
  Fulfilled: '#10B981',
  Cancelled: '#CBD5E1',
  Expired: '#F43F5E',
};

const CATEGORY_COLORS = ['#E23744', '#F59E0B', '#10B981', '#3B82F6', '#6366F1', '#8B5CF6'];

const KpiCard = ({
  label,
  value,
  subLabel,
  prefix = '',
  suffix = '',
  accent = 'default',
  delay = 0,
}) => {
  const animatedValue = useCountUp(Math.round(value || 0), 1000, true);

  return (
    <div className={`kpi-card kpi-card--${accent}`} style={{ animationDelay: `${delay}ms` }}>
      <span className="kpi-label">{label}</span>
      <div className="kpi-value">
        {prefix}{animatedValue.toLocaleString('en-IN')}{suffix}
      </div>
      {subLabel && <span className="kpi-sublabel">{subLabel}</span>}
    </div>
  );
};

const CustomTooltip = ({ active, payload, label, valuePrefix = '', valueSuffix = '' }) => {
  if (!active || !payload || !payload.length) return null;
  const entry = payload[0];
  return (
    <div className="analytics-tooltip">
      {label && <p className="analytics-tooltip-label">{label}</p>}
      <p className="analytics-tooltip-val">
        {entry.name}: <strong>{valuePrefix}{Number(entry.value).toLocaleString('en-IN')}{valueSuffix}</strong>
      </p>
    </div>
  );
};

const DonutTooltip = ({ active, payload, total }) => {
  if (!active || !payload || !payload.length) return null;
  const entry = payload[0];
  const pct = total > 0 ? ((entry.value / total) * 100).toFixed(1) : 0;
  return (
    <div className="analytics-tooltip">
      <p className="analytics-tooltip-label">{entry.name}</p>
      <p className="analytics-tooltip-val">
        <strong>{entry.value}</strong> ({pct}%)
      </p>
    </div>
  );
};

const WrappedXAxisTick = ({ x, y, payload }) => {
  const words = String(payload.value || '').split(' ');
  const lines = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length > 12 && current) {
      lines.push(current.trim());
      current = word;
    } else {
      current = (current + ' ' + word).trim();
    }
  }
  if (current) lines.push(current.trim());

  return (
    <g transform={`translate(${x},${y})`}>
      {lines.slice(0, 2).map((line, i) => (
        <text
          key={i}
          x={0}
          y={0}
          dy={12 + i * 13}
          textAnchor="middle"
          fill="#1C1C1C"
          fontSize={11}
          fontWeight={500}
        >
          {line}
        </text>
      ))}
    </g>
  );
};

export const Analytics = () => {
  const { session, profile } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState(() => {
    const saved = sessionStorage.getItem('foodloop_analytics_range');
    return saved === '7' ? 7 : 30;
  }); // 7 | 30

  useEffect(() => {
    sessionStorage.setItem('foodloop_analytics_range', String(timeRange));
  }, [timeRange]);

  useEffect(() => {
    let isMounted = true;
    const fetchAnalytics = async () => {
      if (!session?.access_token) {
        setLoading(false);
        return;
      }
      try {
        const res = await fetch(`${BACKEND_URL}/api/analytics`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (res.ok) {
          const json = await res.json();
          if (isMounted) setData(json);
        }
      } catch (err) {
        console.error('Failed to fetch analytics:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    fetchAnalytics();
    return () => {
      isMounted = false;
    };
  }, [session?.access_token]);

  const statusDonutData = data
    ? [
        { name: 'Fulfilled', value: data.orders_fulfilled },
        { name: 'Cancelled', value: data.orders_cancelled },
        { name: 'Expired', value: data.orders_expired },
      ].filter((d) => d.value > 0)
    : [];

  const totalStatusCount = statusDonutData.reduce((s, d) => s + d.value, 0);

  const slicedOrdersOverTime = data ? data.orders_over_time.slice(-timeRange) : [];
  const slicedRevenueOverTime = data ? data.revenue_over_time.slice(-timeRange) : [];

  return (
    <main className="analytics-page">
      <Container>
        <div className="analytics-wrapper">
          <div className="analytics-header">
            <span className="analytics-badge">Merchant Analytics</span>
            <h1 className="analytics-title">
              {profile?.business_name ? `${profile.business_name} Analytics` : 'Analytics'}
            </h1>
            <p className="analytics-subtitle">
              Track your surplus food listings, order fulfillment, and revenue recovered.
            </p>
          </div>

          {loading ? (
            <div className="analytics-empty-card">
              <p>Loading analytics...</p>
            </div>
          ) : !data || data.total_orders === 0 ? (
            <div className="analytics-empty-card">
              <h2>No orders yet</h2>
              <p>
                No orders yet — once customers start reserving your items, your analytics will appear here.
              </p>
            </div>
          ) : (
            <>
              {/* KPI Cards Grid */}
              <div className="kpi-grid">
                <KpiCard
                  label="Total Items Posted"
                  value={data.total_items_posted}
                  subLabel={`Today: ${data.items_posted_today}`}
                  delay={0}
                />
                <KpiCard
                  label="Active Listings"
                  value={data.active_listings}
                  subLabel="Live on Explore"
                  accent="primary"
                  delay={30}
                />
                <KpiCard
                  label="Total Orders"
                  value={data.total_orders}
                  subLabel={`Today: ${data.orders_today}`}
                  delay={60}
                />
                <KpiCard
                  label="Fulfilled Orders"
                  value={data.orders_fulfilled}
                  subLabel={`Today: ${data.orders_fulfilled_today}`}
                  accent="success"
                  delay={90}
                />
                <KpiCard
                  label="Cancelled Orders"
                  value={data.orders_cancelled}
                  subLabel={`Today: ${data.orders_cancelled_today}`}
                  delay={120}
                />
                <KpiCard
                  label="Expired Orders"
                  value={data.orders_expired}
                  subLabel={`Today: ${data.orders_expired_today}`}
                  delay={150}
                />
                <KpiCard
                  label="Today's Revenue"
                  value={data.today_revenue}
                  prefix={APP_CONFIG.currency}
                  subLabel="Fulfilled orders"
                  accent="primary"
                  delay={180}
                />
                <KpiCard
                  label="Monthly Revenue"
                  value={data.monthly_revenue}
                  prefix={APP_CONFIG.currency}
                  subLabel="This calendar month"
                  accent="accent"
                  delay={210}
                />
                <KpiCard
                  label="Fulfillment Rate"
                  value={data.fulfillment_rate}
                  suffix="%"
                  subLabel="This month"
                  accent="success"
                  delay={240}
                />
                <KpiCard
                  label="Cancellation Rate"
                  value={data.cancellation_rate}
                  suffix="%"
                  subLabel="This month"
                  delay={270}
                />
              </div>

              {/* Time Range Toggle for Area Charts */}
              <div className="analytics-range-bar">
                <h2 className="analytics-section-title">Performance Over Time</h2>
                <div className="range-toggle-group">
                  <button
                    type="button"
                    className={`range-toggle-btn ${timeRange === 7 ? 'is-active' : ''}`}
                    onClick={() => setTimeRange(7)}
                  >
                    7 Days
                  </button>
                  <button
                    type="button"
                    className={`range-toggle-btn ${timeRange === 30 ? 'is-active' : ''}`}
                    onClick={() => setTimeRange(30)}
                  >
                    30 Days
                  </button>
                </div>
              </div>

              {/* Two Gradient Area Charts */}
              <div className="charts-grid-2">
                <div className="chart-card">
                  <h3 className="chart-card-title">Orders Over Time ({timeRange} Days)</h3>
                  <div className="chart-container">
                    <ResponsiveContainer width="100%" height={260}>
                      <AreaChart data={slicedOrdersOverTime}>
                        <defs>
                          <linearGradient id="ordersGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#E23744" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#E23744" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F0" />
                        <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#696969' }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#696969' }} />
                        <Tooltip content={<CustomTooltip />} />
                        <Area
                          type="monotone"
                          dataKey="count"
                          name="Orders"
                          stroke="#E23744"
                          strokeWidth={2.5}
                          fillOpacity={1}
                          fill="url(#ordersGradient)"
                          activeDot={{ r: 5, fill: '#E23744', stroke: '#FFFFFF', strokeWidth: 2 }}
                          isAnimationActive={true}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="chart-card">
                  <h3 className="chart-card-title">Revenue Over Time ({timeRange} Days)</h3>
                  <div className="chart-container">
                    <ResponsiveContainer width="100%" height={260}>
                      <AreaChart data={slicedRevenueOverTime}>
                        <defs>
                          <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#F5A623" stopOpacity={0.32} />
                            <stop offset="95%" stopColor="#F5A623" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F0" />
                        <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#696969' }} />
                        <YAxis
                          tick={{ fontSize: 11, fill: '#696969' }}
                          tickFormatter={(val) => `${APP_CONFIG.currency}${val}`}
                        />
                        <Tooltip content={<CustomTooltip valuePrefix={APP_CONFIG.currency} />} />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          name="Revenue"
                          stroke="#F5A623"
                          strokeWidth={2.5}
                          fillOpacity={1}
                          fill="url(#revenueGradient)"
                          activeDot={{ r: 5, fill: '#F5A623', stroke: '#FFFFFF', strokeWidth: 2 }}
                          isAnimationActive={true}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Donut + Top Selling Items + Category Breakdown */}
              <div className="charts-grid-3">
                <div className="chart-card">
                  <h3 className="chart-card-title">Order Status Breakdown</h3>
                  <div className="chart-container donut-container">
                    <ResponsiveContainer width="100%" height={260}>
                      <PieChart>
                        <Pie
                          data={statusDonutData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={62}
                          outerRadius={90}
                          paddingAngle={3}
                          isAnimationActive={true}
                        >
                          {statusDonutData.map((entry) => (
                            <Cell key={entry.name} fill={STATUS_COLORS[entry.name]} />
                          ))}
                        </Pie>
                        <Tooltip content={<DonutTooltip total={totalStatusCount} />} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="donut-center-label">
                      <span className="donut-center-num">{totalStatusCount}</span>
                      <span className="donut-center-text">Orders</span>
                    </div>
                  </div>
                  <div className="chart-legend">
                    {statusDonutData.map((entry) => (
                      <div key={entry.name} className="legend-item">
                        <span
                          className="legend-dot"
                          style={{ backgroundColor: STATUS_COLORS[entry.name] }}
                        />
                        <span>{entry.name} ({entry.value})</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="chart-card">
                  <h3 className="chart-card-title">Top Selling Items (Fulfilled)</h3>
                  <div className="chart-container chart-container--scrollable">
                    {data.top_selling_items.length === 0 ? (
                      <div className="chart-no-data">No fulfilled items yet.</div>
                    ) : (
                      <div
                        className="chart-scroll-inner"
                        style={{ '--bar-count': data.top_selling_items.length }}
                      >
                        <ResponsiveContainer width="100%" height={310}>
                        <BarChart data={data.top_selling_items} margin={{ bottom: 10 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F0F0F0" />
                          <XAxis
                            dataKey="item_name"
                            interval={0}
                            height={44}
                            tick={<WrappedXAxisTick />}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#696969' }} axisLine={false} tickLine={false} />
                          <Tooltip content={<CustomTooltip valueSuffix=" units" />} cursor={{ fill: 'rgba(0,0,0,0.03)' }} />
                          <Bar
                            dataKey="total_quantity"
                            name="Sold"
                            fill="#E23744"
                            maxBarSize={44}
                            radius={[6, 6, 0, 0]}
                            isAnimationActive={true}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                      </div>
                    )}
                  </div>
                </div>

                <div className="chart-card chart-card--full">
                  <h3 className="chart-card-title">Category Breakdown (Fulfilled)</h3>
                  <div className="chart-container chart-container--scrollable">
                    {data.category_breakdown.length === 0 ? (
                      <div className="chart-no-data">No fulfilled categories yet.</div>
                    ) : (
                      <div
                        className="chart-scroll-inner"
                        style={{ '--bar-count': data.category_breakdown.length }}
                      >
                        <ResponsiveContainer width="100%" height={310}>
                        <BarChart data={data.category_breakdown} margin={{ bottom: 10 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F0F0F0" />
                          <XAxis
                            dataKey="category"
                            interval={0}
                            height={44}
                            tick={<WrappedXAxisTick />}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#696969' }} axisLine={false} tickLine={false} />
                          <Tooltip content={<CustomTooltip valueSuffix=" units" />} cursor={{ fill: 'rgba(0,0,0,0.03)' }} />
                          <Bar
                            dataKey="total_quantity"
                            name="Sold"
                            maxBarSize={44}
                            radius={[6, 6, 0, 0]}
                            isAnimationActive={true}
                          >
                            {data.category_breakdown.map((entry, idx) => (
                              <Cell
                                key={entry.category}
                                fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </Container>
    </main>
  );
};
