# Amendment – Car Rental (requested by the user)  

Run after deploying:  `npm run migrate`  (also runs automatically when the server starts – safe to repeat, no data is lost).
Optional: `npm run lease:defaults` (dry run) then `node scripts/apply-lease-defaults.js --apply` sets RM 2,000 /
lease day 9 for plates starting **RAR** and day 25 for **VLC** (only cars that have no leasing yet). Or set it in **Vehicles → Edit → Leasing**.

## 1. Phone number optional + shared numbers
* Rental bookings, rental customers, POS and credit sales no longer need a phone number.
* One number can belong to several customers (e.g. a broker). A customer is "the same person" only when the **name** matches;
  a new name on a used number creates a new customer and the booking keeps the name that was typed (the old name is never forced on it).
* DB: unique index on `customers(business_id, phone)` removed (normal index kept); `rental_bookings.customer_phone` is now nullable.
* Website/API orders still identify customers by phone (unchanged).

## 2. Edit / delete bookings
* **Edit** works in every state except cancelled – pending, confirmed, **out on rental** and **completed**: vehicle, customer, dates, price/charge,
  actual return date, notes. Changing the car of a booking that is out frees the old car and marks the new one rented. Double-booking protection still applies.
  The sale, balance, payments and the vehicle accounts follow automatically.
* **Delete** (new permission `bookings.delete`; Super Admin has it): for a booking entered by mistake. Reason required. If money was paid you choose
  *refund* (a real refund is recorded) or *discard* (the payment was a mistake too, money records are removed). The sale is voided, a full snapshot goes to the
  audit trail and the Super Admin is notified.

## 3. Per-car income and expenses
* Expenses can be tagged to a vehicle (Expenses page, the car's *Accounts* window, and servicing records are tagged automatically; old servicing costs are back-filled).
* **Vehicles → Accounts** (and the dashboard cards): income, the car's own expenses, net, lease and profit for the current cycle, plus every past cycle with its bookings and expenses.
* Expenses can now be **edited** (amount, date, category, note, vehicle) – useful for every business. Audited.

## 4. Leasing fee and cycles
* Per car: monthly leasing fee, the lease day of the month (e.g. 9 / 25) and an optional "leasing started" date.
* Cycle = lease day → day before the next lease day (9 Nov → 8 Dec …). On the lease date the car **closes its accounts** and a new cycle starts from zero.
* Profit = income − the car's expenses − lease fee. A car only shows profit once it has covered its lease; until then the screen shows how much is still needed.
  A closed cycle that did not cover the lease shows the shortfall (negative profit).
* Closed cycles are stored permanently (`vehicle_cycles`); the lease fee that applied at closing is never rewritten if the fee changes later.
  The daily scheduler closes cycles and notifies the Super Admin on the lease date.
* **Rental reports** has two new tabs: *Cars: leasing cycles* and *Seasons & monthly history* (month by month, same month across years, busiest / quietest months).
* Note: leasing is shown in the rental screens/reports. It is not posted as a general expense, so the shop-wide Finance statement does not deduct it.

## 5. Improvements for every business
* **Edit a sale** (new permission `sales.edit`): items, quantities, prices, customer, discount, payments, date, notes. Same receipt number; stock, points, profit and
  customer balance are recalculated in one transaction; reason required; audited; Super Admin is notified when a shopkeeper edits. Shopkeepers can edit sales up to
  `sale_edit_window_days` old (default 2); Super Admin any age. Sales with refunds, website-order sales and rental/service sales are excluded (use their own screens).
* Credit sales need only the customer's **name** (phone optional).
* Expense editing and optional vehicle tag (above).
