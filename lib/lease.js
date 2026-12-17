// Per-vehicle accounts and leasing cycles (Car rental).
//
// Every vehicle can have a monthly leasing fee and a "lease day" (the day of the month the fee is paid).
// A vehicle's accounting cycle runs from its lease day to the day before the next lease day, e.g. lease day 9:
//   9 Nov → 8 Dec, then 9 Dec → 8 Jan ...   On the lease day the old cycle is CLOSED and a new one starts from zero.
// Vehicles without a lease day use calendar months (1st → end of month) and a lease fee of 0 unless one is set.
//
//   revenue         = rentals of the vehicle billed in the cycle (by pickup date, same rule as the rest of the system)
//   expenses        = approved, non-voided expenses tagged to the vehicle (servicing, repairs, fuel, ...)
//   net before lease= revenue - expenses
//   profit          = net before lease - lease fee   (can be negative = the car has not covered its lease yet)
//
// Closed cycles are stored permanently in `vehicle_cycles` (refreshed whenever the figures are read, so a late
// correction of a booking is reflected; the lease fee that applied when the cycle closed is never overwritten).
const { q } = require('../config/db');
const { addDays, round2 } = require('./util');

const pad = n => String(n).padStart(2, '0');
const dim = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m = 1..12
const mk = (y, m, d) => `${y}-${pad(m)}-${pad(Math.min(d, dim(y, m)))}`;
const ymd = s => [Number(s.slice(0, 4)), Number(s.slice(5, 7)), Number(s.slice(8, 10))];
const validDay = d => Number.isInteger(d) && d >= 1 && d <= 31;
const dayOf = v => (validDay(Number(v)) ? Number(v) : 1);

/** First day of the cycle that contains `date`. */
function cycleStart(date, day) {
  const d = dayOf(day); let [y, m] = ymd(date);
  let s = mk(y, m, d);
  if (s > date) { m -= 1; if (m < 1) { m = 12; y -= 1; } s = mk(y, m, d); }
  return s;
}
function nextStart(start, day) { const d = dayOf(day); let [y, m] = ymd(start); m += 1; if (m > 12) { m = 1; y += 1; } return mk(y, m, d); }
function prevStart(start, day) { const d = dayOf(day); let [y, m] = ymd(start); m -= 1; if (m < 1) { m = 12; y -= 1; } return mk(y, m, d); }
/** { start, end, next } of the cycle containing `date` (end is the last day of the cycle). */
function cycleOf(date, day) { const start = cycleStart(date, day); const next = nextStart(start, day); return { start, end: addDays(next, -1), next }; }
const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 86400000);

const dateStr = v => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v || '').slice(0, 10));

/** Loads what is needed to account for one vehicle between two dates, in two queries (bucketing is done in JS). */
async function loadActivity(bizId, vehicleId, from, to) {
  const sales = await q(`SELECT s.sale_date AS d, s.total, s.amount_paid, IF(b.rate_type='half',0.5,b.days) AS days FROM sales s JOIN rental_bookings b ON b.id=s.booking_id
    WHERE s.business_id=? AND s.sale_type='rental' AND s.status='completed' AND b.vehicle_id=? AND b.status IN ('confirmed','ongoing','completed','cancelled') AND s.sale_date BETWEEN ? AND ?`, [bizId, vehicleId, from, to]);
  const exp = await q(`SELECT expense_date AS d, amount, category FROM expenses WHERE business_id=? AND vehicle_id=? AND voided=0 AND status='approved' AND expense_date BETWEEN ? AND ?`, [bizId, vehicleId, from, to]);
  return { sales, exp };
}

function bucket(act, c) {
  let revenue = 0, collected = 0, bookings = 0, days = 0, expenses = 0;
  for (const s of act.sales) if (dateStr(s.d) >= c.start && dateStr(s.d) <= c.end) { revenue += Number(s.total); collected += Number(s.amount_paid); bookings += 1; days += Number(s.days || 0); }
  for (const e of act.exp) if (dateStr(e.d) >= c.start && dateStr(e.d) <= c.end) expenses += Number(e.amount);
  return { revenue: round2(revenue), collected: round2(collected), expenses: round2(expenses), bookings, days_rented: days };
}

function statement(c, fig, fee, closed) {
  const net = round2(fig.revenue - fig.expenses); const profit = round2(net - fee);
  return { start: c.start, end: c.end, next_lease_date: c.next, lease_fee: round2(fee), ...fig, net_before_lease: net, profit, lease_covered: net >= fee - 0.009, lease_remaining: round2(Math.max(0, fee - net)), lease_progress_pct: fee > 0 ? Math.max(0, Math.min(100, round2(net / fee * 100))) : 100, closed: !!closed };
}

/** The earliest date the vehicle has any activity (or its leasing start date) - older cycles are not shown. */
async function firstDate(biz, v) {
  const [r] = await q(`SELECT LEAST(
      COALESCE((SELECT MIN(pickup_date) FROM rental_bookings WHERE vehicle_id=?), '9999-12-31'),
      COALESCE((SELECT MIN(expense_date) FROM expenses WHERE vehicle_id=? AND voided=0), '9999-12-31'),
      COALESCE(DATE(?), '9999-12-31')) AS d`, [v.id, v.id, v.created_at || null]);
  return dateStr(r && r.d) === '9999-12-31' ? null : dateStr(r.d);
}

/**
 * Full accounts of one vehicle: the open cycle plus up to `cycles` closed ones (newest first).
 * Closed cycles are written to vehicle_cycles. `at` = any date inside the cycle to show as "current" (default today).
 */
async function accounts(biz, v, today, { cycles = 12, persist = true } = {}) {
  const day = v.lease_day ? Number(v.lease_day) : null; const fee = Number(v.lease_fee || 0);
  const cur = cycleOf(today, day);
  let lower = v.lease_since ? dateStr(v.lease_since) : await firstDate(biz, v);
  let oldest = lower ? cycleStart(lower, day) : cur.start;
  const cap = Math.min(60, Math.max(1, cycles)); let floor = cur.start; for (let i = 0; i < cap; i++) floor = prevStart(floor, day);
  if (oldest < floor) oldest = floor; if (oldest > cur.start) oldest = cur.start;
  const act = await loadActivity(biz.id, v.id, oldest, cur.end);
  const saved = await q('SELECT cycle_start, lease_fee FROM vehicle_cycles WHERE vehicle_id=?', [v.id]);
  const savedFee = new Map(saved.map(r => [dateStr(r.cycle_start), Number(r.lease_fee)]));
  const current = statement(cur, bucket(act, cur), fee, false);
  const closed = []; let s = prevStart(cur.start, day);
  while (s >= oldest) {
    const c = cycleOf(s, day); const fig = bucket(act, c); const f = savedFee.has(c.start) ? savedFee.get(c.start) : fee;
    closed.push(statement(c, fig, f, true)); s = prevStart(s, day);
  }
  if (persist) for (const c of closed) {
    if (!c.revenue && !c.expenses && !savedFee.has(c.start) && !fee) continue; // nothing happened and nothing is owed: do not store empty history
    await q(`INSERT INTO vehicle_cycles (business_id,vehicle_id,cycle_start,cycle_end,lease_fee,revenue,collected,expenses,bookings,days_rented,profit) VALUES (?,?,?,?,?,?,?,?,?,?,?)
      ON DUPLICATE KEY UPDATE cycle_end=VALUES(cycle_end), revenue=VALUES(revenue), collected=VALUES(collected), expenses=VALUES(expenses), bookings=VALUES(bookings), days_rented=VALUES(days_rented), profit=VALUES(revenue)-VALUES(expenses)-lease_fee`,
      [biz.id, v.id, c.start, c.end, c.lease_fee, c.revenue, c.collected, c.expenses, c.bookings, c.days_rented, c.profit]).catch(() => {});
  }
  return { vehicle_id: v.id, lease: { fee, day, since: v.lease_since ? dateStr(v.lease_since) : null, configured: !!(fee > 0 || day) }, today, days_to_close: daysBetween(today, cur.next), current, closed };
}

/** The statement of the cycle that contains `date` (any cycle, open or closed) with its bookings and expenses listed. */
async function cycleDetail(biz, v, date, today) {
  const day = v.lease_day ? Number(v.lease_day) : null; const c = cycleOf(date, day);
  const isClosed = c.end < today; const saved = await q('SELECT lease_fee FROM vehicle_cycles WHERE vehicle_id=? AND cycle_start=?', [v.id, c.start]);
  const fee = isClosed && saved.length ? Number(saved[0].lease_fee) : Number(v.lease_fee || 0);
  const act = await loadActivity(biz.id, v.id, c.start, c.end);
  const bookings = await q(`SELECT b.id,b.booking_no,b.customer_name,b.pickup_date,b.return_date,b.days,b.rate_type,b.status,s.total,s.amount_paid FROM sales s JOIN rental_bookings b ON b.id=s.booking_id
    WHERE s.business_id=? AND s.sale_type='rental' AND s.status='completed' AND b.vehicle_id=? AND s.sale_date BETWEEN ? AND ? ORDER BY b.pickup_date`, [biz.id, v.id, c.start, c.end]);
  const expenses = await q(`SELECT e.id,e.expense_date,e.category,e.description,e.amount FROM expenses e WHERE e.business_id=? AND e.vehicle_id=? AND e.voided=0 AND e.status='approved' AND e.expense_date BETWEEN ? AND ? ORDER BY e.expense_date DESC, e.id DESC`, [biz.id, v.id, c.start, c.end]);
  const byCat = {}; expenses.forEach(e => { byCat[e.category] = round2((byCat[e.category] || 0) + Number(e.amount)); });
  return { statement: statement(c, bucket(act, c), fee, isClosed), bookings, expenses, expenses_by_category: Object.entries(byCat).map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total) };
}

/** Fleet history: totals per cycle-start month, per vehicle, plus a season view (calendar month across years). */
async function history(biz, vehicles, today, months = 24) {
  const perVehicle = []; const byMonth = new Map(); const byMoy = new Map();
  for (const v of vehicles) {
    const a = await accounts(biz, v, today, { cycles: months, persist: true });
    const all = [a.current, ...a.closed].filter(c => c.revenue || c.expenses || c.lease_fee);
    perVehicle.push({ id: v.id, make: v.make, model: v.model, plate: v.plate, lease_fee: Number(v.lease_fee || 0), lease_day: v.lease_day || null, cycles: all.map(c => ({ ...c })) });
    for (const c of all) {
      const key = c.start.slice(0, 7); const m = byMonth.get(key) || { month: key, revenue: 0, collected: 0, expenses: 0, lease_fee: 0, profit: 0, bookings: 0, days_rented: 0, vehicles: 0, open: false };
      m.revenue += c.revenue; m.collected += c.collected; m.expenses += c.expenses; m.lease_fee += c.lease_fee; m.profit += c.profit; m.bookings += c.bookings; m.days_rented += c.days_rented; m.vehicles += 1; if (!c.closed) m.open = true; byMonth.set(key, m);
    }
  }
  const monthsList = [...byMonth.values()].map(m => ({ ...m, revenue: round2(m.revenue), collected: round2(m.collected), expenses: round2(m.expenses), lease_fee: round2(m.lease_fee), profit: round2(m.profit) })).sort((a, b) => (a.month < b.month ? -1 : 1));
  for (const m of monthsList) {
    if (m.open) continue; // a cycle that is still running would distort the season comparison
    const moy = Number(m.month.slice(5, 7)); const yr = m.month.slice(0, 4); const e = byMoy.get(moy) || { month: moy, years: {}, n: 0, revenue: 0, profit: 0, days_rented: 0 };
    e.years[yr] = { revenue: m.revenue, profit: m.profit, bookings: m.bookings, days_rented: m.days_rented }; e.n += 1; e.revenue += m.revenue; e.profit += m.profit; e.days_rented += m.days_rented; byMoy.set(moy, e);
  }
  const seasons = [...byMoy.values()].sort((a, b) => a.month - b.month).map(e => ({ month: e.month, years: e.years, avg_revenue: round2(e.revenue / e.n), avg_profit: round2(e.profit / e.n), avg_days_rented: Math.round(e.days_rented / e.n) }));
  const best = seasons.length ? seasons.reduce((a, b) => (b.avg_revenue > a.avg_revenue ? b : a)) : null; const worst = seasons.length > 1 ? seasons.reduce((a, b) => (b.avg_revenue < a.avg_revenue ? b : a)) : null;
  return { months: monthsList, vehicles: perVehicle, seasons, best_month: best && best.month, slowest_month: worst && worst.month };
}

/** Number of lease dates (cycle closings) that fall inside [from, to] for a vehicle with a lease day. */
function leaseDatesIn(day, from, to) {
  const d = day ? Number(day) : null; if (!d) return 0; let n = 0; let s = cycleStart(from, d); if (s < from) s = nextStart(s, d);
  for (let i = 0; s <= to && i < 60; i++) { n++; s = nextStart(s, d); } return n;
}

module.exports = { cycleStart, nextStart, prevStart, cycleOf, accounts, cycleDetail, history, leaseDatesIn, validDay, daysBetween };
