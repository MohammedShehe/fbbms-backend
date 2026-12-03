// One-off helper: sets the leasing terms the owner gave for the two Honda City cars.
//   RM 2,000 per month; plate starting RAR -> lease day 9; plate starting VLC -> lease day 25.
// Only vehicles that have NO leasing set yet are touched. Default is a dry run; add --apply to save.
//   node scripts/apply-lease-defaults.js            (shows what would change)
//   node scripts/apply-lease-defaults.js --apply    (saves it)
// You can also set the same values from the app: Vehicles -> Edit -> Leasing.
require('dotenv').config();
const { q, pool } = require('../config/db');
const RULES = [{ prefix: 'RAR', day: 9 }, { prefix: 'VLC', day: 25 }]; const FEE = 2000;
(async () => {
  const apply = process.argv.includes('--apply'); let n = 0;
  for (const r of RULES) {
    const rows = await q("SELECT v.id,v.make,v.model,v.plate,b.name AS biz FROM vehicles v JOIN businesses b ON b.id=v.business_id WHERE v.archived=0 AND REPLACE(UPPER(v.plate),' ','') LIKE ? AND v.lease_fee=0 AND v.lease_day IS NULL", [r.prefix + '%']);
    for (const v of rows) { n++; console.log(`${apply ? 'SET ' : 'WOULD SET'} ${v.biz}: ${v.make} ${v.model} (${v.plate}) -> lease fee ${FEE}, lease day ${r.day}`); if (apply) await q('UPDATE vehicles SET lease_fee=?, lease_day=? WHERE id=?', [FEE, r.day, v.id]); }
  }
  if (!n) console.log('Nothing to change (no matching vehicle without leasing).'); else if (!apply) console.log('\nDry run only. Run again with --apply to save.');
  await pool.end();
})().catch(e => { console.error(e.message); process.exit(1); });
