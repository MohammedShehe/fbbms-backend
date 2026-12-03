// Core money + stock logic. Every sale is atomic: stock is locked, checked, deducted and recorded
// in one transaction, so what the Super Admin sees is always what physically left the shop.
const { bad, conflict, forbidden, notFound, round2, int, money, clip, normPhone, isDate, addDays } = require('./util');
const { localDate, bizTz } = require('./tz');
const customers = require('./customers');
const modules = require('./modules');

const PAYMENTS = ['cash', 'mobile_money', 'card', 'bank', 'qr', 'ewallet', 'other'];

function taxOf(biz, taxable) {
  const rate = Math.max(0, Number(biz.settings.tax_rate_pct) || 0);
  if (!rate) return { tax: 0, total: round2(taxable), rate: 0 };
  if (biz.settings.tax_inclusive === false) { const tax = round2(taxable * rate / 100); return { tax, total: round2(taxable + tax), rate }; }
  return { tax: round2(taxable * rate / (100 + rate)), total: round2(taxable), rate };
}

async function createSale(conn, o) {
  const { biz, userId, perms, isSuper, items, source = 'pos', order_id = null, fixedPrices = null, fixedCosts = null, replace = null } = o;
  if (!Array.isArray(items) || !items.length) throw bad('Add at least one item');

  const merged = new Map();
  for (const it of items) {
    const pid = int(it.product_id), qty = int(it.qty);
    if (!pid || qty < 1 || qty > 10000) throw bad('Invalid item or quantity');
    const e = merged.get(pid) || { product_id: pid, qty: 0, unit_price: undefined };
    e.qty += qty;
    if (it.unit_price !== undefined && it.unit_price !== null && it.unit_price !== '') e.unit_price = money(it.unit_price, NaN);
    merged.set(pid, e);
  }
  const ids = [...merged.keys()].sort((a, b) => a - b);
  const [prods] = await conn.query('SELECT * FROM products WHERE business_id=? AND id IN (?) ORDER BY id FOR UPDATE', [biz.id, ids]);
  const byId = new Map(prods.map(p => [p.id, p]));
  const [cats] = await conn.query('SELECT id,name FROM categories WHERE business_id=?', [biz.id]);
  const catName = new Map(cats.map(c => [c.id, c.name]));

  let subtotal = 0, costTotal = 0;
  const lines = [];
  for (const m of merged.values()) {
    const p = byId.get(m.product_id);
    if (!p || p.status !== 'active') throw bad('A selected product is no longer available');
    if (p.track_stock && p.stock_qty < m.qty) throw conflict(`Only ${p.stock_qty} left of "${p.name}"`, { product_id: p.id, available: p.stock_qty });
    let unit = p.price;
    if (fixedPrices && fixedPrices[p.id] !== undefined) unit = fixedPrices[p.id];
    else if (m.unit_price !== undefined && m.unit_price !== p.price) {
      if (!(isSuper || perms.has('sales.price_override'))) throw forbidden('You are not allowed to change prices');
      if (!(m.unit_price >= 0)) throw bad('Invalid price');
      unit = m.unit_price;
    }
    const line = round2(unit * m.qty); const unitCost = fixedCosts && fixedCosts[p.id] !== undefined ? fixedCosts[p.id] : p.cost_price;
    subtotal += line; costTotal += round2(unitCost * m.qty);
    lines.push({ p, qty: m.qty, unit, line, cost: unitCost });
  }
  subtotal = round2(subtotal); costTotal = round2(costTotal);

  let discount = money(o.discount, 0);
  if (discount < 0) throw bad('Invalid discount');
  if (discount > 0) {
    if (discount > subtotal) throw bad('Discount cannot exceed the sale total');
    if (!o.keepDiscount) { // an unchanged discount on a sale being corrected was already approved when the sale was made
      if (!(isSuper || perms.has('sales.discount') || perms.has('orders.manage') && source === 'website')) throw forbidden('You are not allowed to give discounts');
      const cap = Number(biz.settings.max_discount_pct ?? 15);
      if (!isSuper && discount > round2(subtotal * cap / 100)) throw forbidden(`Discount is limited to ${cap}% of the sale`);
    }
  }

  // ---- customer + loyalty ----
  const L = customers.loyalty(biz);
  let cust = null;
  if ((o.customer_id || o.customer_phone) && modules.enabled(biz, 'customers')) cust = await customers.resolve(conn, biz, { id: o.customer_id, name: o.customer_name, phone: o.customer_phone, source: source === 'website' ? 'website' : 'pos', lock: true });
  if (o.customer_id && !cust) throw bad('That customer was not found');
  let redeem = 0, redeemValue = 0;
  if (int(o.redeem_points) > 0) {
    if (!L.on) throw bad('Loyalty points are not switched on for this shop');
    if (!cust) throw bad('Choose a customer to redeem points');
    redeem = Math.min(int(o.redeem_points), cust.loyalty_points);
    redeemValue = round2(redeem * L.value);
    if (discount + redeemValue > subtotal) { redeem = Math.floor((subtotal - discount) / (L.value || 1)); redeemValue = round2(redeem * L.value); }
    if (redeem <= 0) redeemValue = 0;
  }
  const totalDiscount = round2(discount + redeemValue);
  const taxable = round2(subtotal - totalDiscount);
  const T = taxOf(biz, taxable);
  const total = T.total;
  const profit = round2(total - T.tax - costTotal);

  // ---- payments (one or several methods; less than the total = credit) ----
  // o.credit_available: value carried over from returned goods in an exchange; it pays first, as a non-cash "credit_note".
  const creditUsed = o.credit_available > 0 ? Math.min(round2(o.credit_available), total) : 0;
  const remainder = round2(total - creditUsed);
  let pays = Array.isArray(o.payments) && o.payments.length ? o.payments : null;
  if (!pays) pays = [{ method: PAYMENTS.includes(o.payment_method) ? o.payment_method : 'cash', amount: o.amount_paid !== undefined && o.amount_paid !== null && o.amount_paid !== '' ? o.amount_paid : remainder }];
  pays = pays.map(p => ({ method: PAYMENTS.includes(p.method) ? p.method : null, amount: money(p.amount, NaN), reference: clip(p.reference, 80) || null, at: p.at || null }));
  if (pays.some(p => !p.method || !(p.amount >= 0))) throw bad('Invalid payment method or amount');
  pays = pays.filter(p => p.amount > 0);
  // Correcting a sale that was paid in full: it stays paid in full. The difference is added to / taken off the main payment
  // method (an increase becomes a new payment row dated now, so the original row and its till day are not disturbed).
  if (o.settleInFull && pays.length) {
    let big = 0; pays.forEach((p, i) => { if (p.amount > pays[big].amount) big = i; });
    const others = round2(pays.reduce((sum, p, i) => sum + (i === big ? 0 : p.amount), 0)); const want = round2(remainder - others);
    if (want >= 0 && Math.abs(want - pays[big].amount) > 0.004) {
      if (want > pays[big].amount) pays.push({ method: pays[big].method, amount: round2(want - pays[big].amount), reference: null, at: null });
      else pays[big] = { ...pays[big], amount: want };
      pays = pays.filter(p => p.amount > 0);
    }
  }
  const paidCash = round2(pays.reduce((s, p) => s + p.amount, 0));
  if (paidCash > remainder + 0.009) throw bad(`Payments (${paidCash}) are more than the amount due (${remainder})`);
  if (creditUsed > 0) pays.unshift({ method: 'credit_note', amount: creditUsed, reference: 'Exchange credit' });
  const paid = round2(paidCash + creditUsed);
  const paidStatus = total === 0 || paid >= total - 0.009 ? 'paid' : paid > 0 ? 'partial' : 'unpaid';
  if (paidStatus !== 'paid') {
    if (!(isSuper || perms.has('sales.credit'))) throw forbidden('You are not allowed to sell on credit');
    if (biz.settings.allow_credit === false) throw bad('Credit sales are switched off for this shop');
    // The phone number is optional: a name is enough to record who owes the money.
    if (!cust && o.customer_name && modules.enabled(biz, 'customers')) cust = await customers.resolve(conn, biz, { name: o.customer_name, phone: o.customer_phone, source: source === 'website' ? 'website' : 'pos', lock: true });
    if (!cust) throw bad('Choose or add the customer (at least the name) to record a credit sale');
  }
  const primary = pays.filter(p => p.method !== 'credit_note').sort((a, b) => b.amount - a.amount)[0];
  const payment = primary && PAYMENTS.includes(primary.method) ? primary.method : 'cash';

  let receipt_no;
  if (replace) receipt_no = replace.receipt_no; // a corrected sale keeps its receipt number
  else {
    await conn.query('UPDATE businesses SET next_receipt = LAST_INSERT_ID(next_receipt + 1) WHERE id=?', [biz.id]);
    const [[{ seq }]] = await conn.query('SELECT LAST_INSERT_ID() AS seq');
    receipt_no = `${biz.code}-${String(seq).padStart(6, '0')}`;
  }
  const now = new Date();
  const tz = bizTz(biz);
  const today = localDate(now, tz);
  let saleDate = replace ? replace.sale_date : today;
  let soldAt = replace ? replace.sold_at : now;
  const sameDay = !!replace && (!o.sale_date || o.sale_date === replace.sale_date);
  if (o.sale_date && !sameDay) {
    if (!isDate(o.sale_date)) throw bad('Invalid sale date (use YYYY-MM-DD)');
    if (o.sale_date > today) throw bad('Sale date cannot be in the future');
    const maxBackDays = 730; // 2 years
    const earliest = addDays(today, -maxBackDays);
    if (o.sale_date < earliest) throw bad(`Sale date cannot be more than ${maxBackDays} days in the past`);
    if (o.sale_date !== today) {
      if (!(isSuper || perms.has('sales.backdate'))) throw forbidden('You are not allowed to record past sales. Ask a Super Admin to grant the “Record past sales” permission.');
    }
    saleDate = o.sale_date;
    // Keep the current wall-clock time-of-day but place it on the chosen calendar day in the business timezone.
    // Approximate: build ISO from saleDate + current UTC time components (reports key off sale_date).
    const timePart = now.toISOString().slice(11, 19);
    soldAt = new Date(`${saleDate}T${timePart}Z`);
    if (Number.isNaN(soldAt.getTime())) soldAt = now;
  }
  const pointsEarned = L.on && cust ? Math.floor(total / L.per) : 0;
  let notes = clip(o.notes, 255) || null;
  if (replace || (saleDate !== today && notes)) {
    // corrected sales and sales that already have notes keep them as they are
  } else if (saleDate !== today) {
    notes = `Backdated sale (recorded ${today})`;
  }

  const custName = clip(o.customer_name, 120) || (cust ? cust.name : null);
  const custPhone = o.customer_phone ? normPhone(o.customer_phone).slice(0, 30) : (cust ? cust.phone : null);
  let saleId;
  if (replace) {
    saleId = replace.id;
    await conn.query(`UPDATE sales SET customer_id=?,customer_name=?,customer_phone=?,payment_method=?,subtotal=?,discount=?,total=?,tax_amount=?,cost_total=?,profit=?,amount_paid=?,paid_status=?,points_earned=?,points_redeemed=?,notes=?,sold_at=?,sale_date=? WHERE id=? AND business_id=?`,
      [cust ? cust.id : null, custName, custPhone, payment, subtotal, totalDiscount, total, T.tax, costTotal, profit, paid, paidStatus, pointsEarned, redeem, notes, soldAt, saleDate, saleId, biz.id]);
  } else {
    const [ins] = await conn.query(
      `INSERT INTO sales (business_id,receipt_no,source,order_id,customer_id,customer_name,customer_phone,payment_method,subtotal,discount,total,tax_amount,cost_total,profit,amount_paid,paid_status,points_earned,points_redeemed,notes,sold_by,sold_at,sale_date)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [biz.id, receipt_no, source, order_id, cust ? cust.id : null, custName, custPhone, payment, subtotal, totalDiscount, total, T.tax, costTotal, profit, paid, paidStatus, pointsEarned, redeem, notes, userId, soldAt, saleDate]
    );
    saleId = ins.insertId;
  }
  for (const p of pays) await conn.query('INSERT INTO sale_payments (business_id,sale_id,customer_id,method,amount,reference,created_by,created_at) VALUES (?,?,?,?,?,?,?,?)', [biz.id, saleId, cust ? cust.id : null, p.method, p.amount, p.reference, userId, p.at || now]);
  if (cust && redeem) await customers.addPoints(conn, biz.id, cust.id, -redeem, `Redeemed on ${receipt_no}`, 'sale', saleId, userId);
  if (cust && pointsEarned) await customers.addPoints(conn, biz.id, cust.id, pointsEarned, `Earned on ${receipt_no}`, 'sale', saleId, userId);

  const lowStock = [];
  for (const l of lines) {
    await conn.query('INSERT INTO sale_items (sale_id,product_id,name,sku,category,qty,list_price,unit_price,unit_cost,line_total) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [saleId, l.p.id, l.p.name, l.p.sku, catName.get(l.p.category_id) || null, l.qty, l.p.price, l.unit, l.cost, l.line]);
    if (l.p.track_stock) {
      const bal = l.p.stock_qty - l.qty;
      await conn.query('UPDATE products SET stock_qty=? WHERE id=?', [bal, l.p.id]);
      await conn.query("INSERT INTO stock_movements (business_id,product_id,type,qty_change,balance_after,unit_cost,ref_type,ref_id,user_id) VALUES (?,?,'sale',?,?,?,'sale',?,?)",
        [biz.id, l.p.id, -l.qty, bal, l.p.cost_price, saleId, userId]);
      if (bal <= l.p.low_stock_at) lowStock.push({ id: l.p.id, name: l.p.name, stock_qty: bal, low_stock_at: l.p.low_stock_at });
    }
  }
  const priceOverrides = lines.filter(l => l.unit !== l.p.price && !(fixedPrices && fixedPrices[l.p.id] !== undefined)).map(l => ({ name: l.p.name, list: l.p.price, sold: l.unit }));
  return { id: saleId, receipt_no, subtotal, discount: totalDiscount, total, tax: T.tax, profit, cost_total: costTotal, amount_paid: paid, paid_status: paidStatus, balance_due: round2(total - paid), credit_used: creditUsed, customer_id: cust ? cust.id : null, points_earned: pointsEarned, points_redeemed: redeem, lowStock, priceOverrides };
}

async function voidSale(conn, { biz, saleId, userId, reason }) {
  const [[sale]] = await conn.query('SELECT * FROM sales WHERE id=? AND business_id=? FOR UPDATE', [saleId, biz.id]);
  if (!sale) throw notFound('Sale not found');
  if (sale.status === 'voided') throw conflict('This sale was already voided');
  if (Number(sale.refunded_total) > 0) throw conflict('This sale already has refunds. Refund the remaining items instead of voiding it.');
  const [items] = await conn.query('SELECT * FROM sale_items WHERE sale_id=?', [saleId]);
  for (const it of items.sort((a, b) => (a.product_id || 0) - (b.product_id || 0))) {
    if (!it.product_id) continue;
    const [[p]] = await conn.query('SELECT id,track_stock,stock_qty FROM products WHERE id=? FOR UPDATE', [it.product_id]);
    if (p && p.track_stock) {
      const bal = p.stock_qty + it.qty;
      await conn.query('UPDATE products SET stock_qty=? WHERE id=?', [bal, p.id]);
      await conn.query("INSERT INTO stock_movements (business_id,product_id,type,qty_change,balance_after,unit_cost,ref_type,ref_id,note,user_id) VALUES (?,?,'void_return',?,?,?,'sale',?,?,?)",
        [biz.id, p.id, it.qty, bal, it.unit_cost, saleId, `Void of ${sale.receipt_no}`, userId]);
    }
  }
  if (sale.customer_id) {
    if (sale.points_earned) await customers.addPoints(conn, biz.id, sale.customer_id, -sale.points_earned, `Reversed: ${sale.receipt_no} voided`, 'sale', saleId, userId);
    if (sale.points_redeemed) await customers.addPoints(conn, biz.id, sale.customer_id, sale.points_redeemed, `Restored: ${sale.receipt_no} voided`, 'sale', saleId, userId);
  }
  await conn.query("UPDATE sales SET status='voided', void_reason=?, voided_by=?, voided_at=UTC_TIMESTAMP() WHERE id=?", [clip(reason, 255), userId, saleId]);
  if (sale.order_id) await conn.query("UPDATE orders SET status='confirmed', sale_id=NULL, admin_notes=CONCAT(COALESCE(admin_notes,''),' [Sale voided: ', ?, ']') WHERE id=?", [sale.receipt_no, sale.order_id]);
  return sale;
}

/**
 * Corrects a completed sale in place (same receipt number): items, quantities, prices, customer, payments, date, notes.
 * Everything the sale did is first reversed (stock goes back on the shelf, loyalty points are reversed, items and payments are
 * cleared) and then applied again through createSale, so stock, totals, profit, paid status and customer balance are always
 * exact. Lines left unchanged keep their original selling price and cost; payments left unchanged keep their original time
 * (so yesterday's closed till is not disturbed). The whole thing is one transaction.
 */
async function editSale(conn, { biz, saleId, userId, perms, isSuper, body }) {
  const [[sale]] = await conn.query('SELECT * FROM sales WHERE id=? AND business_id=? FOR UPDATE', [saleId, biz.id]);
  if (!sale) throw notFound('Sale not found');
  if (sale.status === 'voided') throw conflict('A voided sale cannot be edited');
  if (sale.sale_type === 'rental') throw conflict('This is a car-rental sale. Edit the booking from Bookings instead.');
  if (sale.sale_type && sale.sale_type !== 'retail') throw conflict('This sale was created by an appointment/service. Void it and record it again if it is wrong.');
  if (sale.order_id) throw conflict('This sale came from a website order. Void it and confirm the order again if it is wrong.');
  if (Number(sale.refunded_total) > 0) throw conflict('This sale already has refunds or exchanges, so it can no longer be edited.');
  if (!isSuper) {
    const days = Number(biz.settings.sale_edit_window_days ?? 2); const today = localDate(new Date(), bizTz(biz));
    if (sale.sale_date < addDays(today, -days)) throw forbidden(`Sales older than ${days} day(s) can only be corrected by a Super Admin`);
  }
  const [oldItems] = await conn.query('SELECT * FROM sale_items WHERE sale_id=? ORDER BY id', [saleId]);
  const [oldPays] = await conn.query('SELECT * FROM sale_payments WHERE sale_id=? ORDER BY id', [saleId]);
  if (oldItems.some(i => !i.product_id)) throw conflict('This sale has lines that are not stock items, so it cannot be edited. Void it and record it again.');
  const L = customers.loyalty(biz);
  const manualDiscount = Math.max(0, round2(Number(sale.discount) - Number(sale.points_redeemed || 0) * L.value));
  const before = { total: sale.total, discount: sale.discount, customer: sale.customer_name, date: sale.sale_date, items: oldItems.map(i => ({ product_id: i.product_id, name: i.name, qty: i.qty, unit_price: i.unit_price })), payments: oldPays.map(p => ({ method: p.method, amount: p.amount })) };

  // 1) take everything the sale did back
  for (const it of [...oldItems].sort((a, b) => a.product_id - b.product_id)) {
    const [[p]] = await conn.query('SELECT id,track_stock,stock_qty FROM products WHERE id=? FOR UPDATE', [it.product_id]);
    if (p && p.track_stock) {
      const bal = p.stock_qty + it.qty;
      await conn.query('UPDATE products SET stock_qty=? WHERE id=?', [bal, p.id]);
      await conn.query("INSERT INTO stock_movements (business_id,product_id,type,qty_change,balance_after,unit_cost,ref_type,ref_id,note,user_id) VALUES (?,?,'adjustment',?,?,?,'sale',?,?,?)", [biz.id, p.id, it.qty, bal, it.unit_cost, saleId, `Correction of ${sale.receipt_no}: returned before re-applying`, userId]);
    }
  }
  if (sale.customer_id) {
    if (sale.points_earned) await customers.addPoints(conn, biz.id, sale.customer_id, -sale.points_earned, `Reversed: ${sale.receipt_no} corrected`, 'sale', saleId, userId);
    if (sale.points_redeemed) await customers.addPoints(conn, biz.id, sale.customer_id, sale.points_redeemed, `Restored: ${sale.receipt_no} corrected`, 'sale', saleId, userId);
  }
  await conn.query('DELETE FROM sale_items WHERE sale_id=?', [saleId]);
  await conn.query('DELETE FROM sale_payments WHERE sale_id=?', [saleId]);

  // 2) work out the corrected sale
  const items = Array.isArray(body.items) && body.items.length ? body.items : oldItems.map(i => ({ product_id: i.product_id, qty: i.qty, unit_price: i.unit_price }));
  const oldPrice = new Map(); const oldCost = {}; oldItems.forEach(i => { if (!oldPrice.has(i.product_id)) oldPrice.set(i.product_id, Number(i.unit_price)); oldCost[i.product_id] = Number(i.unit_cost); });
  const fixedPrices = {};
  for (const it of items) { const pid = int(it.product_id); if (oldPrice.has(pid) && (it.unit_price === undefined || it.unit_price === null || it.unit_price === '' || money(it.unit_price, NaN) === oldPrice.get(pid))) fixedPrices[pid] = oldPrice.get(pid); }
  const keepCust = body.customer_id === undefined && body.customer_name === undefined && body.customer_phone === undefined;
  const credit = oldPays.filter(p => p.method === 'credit_note').reduce((s, p) => s + Number(p.amount), 0);
  const realPays = oldPays.filter(p => p.method !== 'credit_note');
  let payments = null;
  const claimed = new Set();
  const stamp = list => list.map(p => { const i = realPays.findIndex((o, ix) => !claimed.has(ix) && o.method === p.method && Math.abs(Number(o.amount) - Number(p.amount)) < 0.005); if (i >= 0) { claimed.add(i); return { method: p.method, amount: p.amount, reference: p.reference || realPays[i].reference, at: realPays[i].created_at }; } return { method: p.method, amount: p.amount, reference: p.reference }; });
  if (Array.isArray(body.payments)) payments = stamp(body.payments.filter(p => Number(p.amount) > 0));
  else payments = realPays.map(p => ({ method: p.method, amount: p.amount, reference: p.reference, at: p.created_at }));
  const wasPaidInFull = sale.paid_status === 'paid';
  const discount = body.discount !== undefined && body.discount !== '' ? money(body.discount, 0) : manualDiscount;
  const out = await createSale(conn, {
    biz, userId: sale.sold_by, perms, isSuper, items, source: sale.source, replace: sale, fixedPrices, fixedCosts: oldCost, keepDiscount: Math.abs(discount - manualDiscount) < 0.005, discount,
    customer_id: keepCust ? sale.customer_id : (body.customer_id || null), customer_name: keepCust ? sale.customer_name : body.customer_name, customer_phone: keepCust ? sale.customer_phone : body.customer_phone,
    redeem_points: L.on ? (body.redeem_points !== undefined ? body.redeem_points : sale.points_redeemed) : 0,
    payments: payments.length ? payments : null, amount_paid: payments.length ? undefined : 0, payment_method: sale.payment_method, credit_available: credit, settleInFull: wasPaidInFull && !Array.isArray(body.payments),
    notes: body.notes !== undefined ? body.notes : sale.notes, sale_date: body.sale_date || sale.sale_date
  });
  await conn.query('UPDATE sales SET edited_at=UTC_TIMESTAMP(), edited_by=?, edit_count=edit_count+1 WHERE id=?', [userId, saleId]);
  return { ...out, before, after: { total: out.total, discount: out.discount } };
}

module.exports = { createSale, voidSale, editSale, taxOf, PAYMENTS };
