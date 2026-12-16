// Developer console: seasonal themes (Normal · Winter · Christmas & New Year) for the FBBMS interfaces and the business websites.
const router = require('express').Router();
const { q, one } = require('../config/db');
const { authenticate, requireDeveloper } = require('../middleware/auth');
const { bad, notFound, wrap, int, safeJSON } = require('../lib/util');
const { audit } = require('../lib/audit');
const rt = require('../lib/realtime');
const S = require('../lib/season');

router.use(authenticate, requireDeveloper);

async function view() {
  const season = await S.get();
  const rows = await q('SELECT id,slug,name,short_name,status,template,settings FROM businesses ORDER BY id');
  const businesses = rows.map(b => { b.settings = safeJSON(b.settings, {}); return { id: b.id, slug: b.slug, name: b.name, short_name: b.short_name, status: b.status, template: b.template, has_website: !!b.settings.has_website, choice: S.choiceOf(b), effective: S.effectiveSite(b, season) }; });
  return { season, labels: S.LABELS, businesses };
}

router.get('/season', wrap(async (req, res) => res.json(await view())));

// Platform-wide: the FBBMS look (app), the default look of all business websites (sites), and whether business admins may change their own website theme.
router.put('/season', wrap(async (req, res) => {
  const b = req.body || {}; const before = await S.get();
  const patch = {}; ['app', 'sites'].forEach(k => { if (b[k] !== undefined) patch[k] = b[k]; });
  if (b.admins_can_change !== undefined) patch.admins_can_change = !!b.admins_can_change;
  const after = await S.save(patch, req.user.name);
  let cleared = 0;
  if (b.apply_all) { // every website follows the platform default again (removes each business's own choice)
    const rows = await q('SELECT id,settings FROM businesses');
    for (const r of rows) { const s = safeJSON(r.settings, {}); if (s.site_season !== undefined) { delete s.site_season; await q('UPDATE businesses SET settings=? WHERE id=?', [JSON.stringify(s), r.id]); cleared++; } }
  }
  await audit(req, { business_id: null, action: 'platform.season', details: { from: { app: before.app, sites: before.sites }, to: { app: after.app, sites: after.sites }, admins_can_change: after.admins_can_change, apply_all: !!b.apply_all, cleared } });
  if (after.app !== before.app) rt.broadcastAll('season.changed', { app: after.app });
  res.json({ ...(await view()), cleared });
}));

// One business website: set its own season or let it follow the platform default ('inherit').
router.put('/businesses/:id/season', wrap(async (req, res) => {
  const biz = await one('SELECT id,name,settings FROM businesses WHERE id=?', [int(req.params.id)]); if (!biz) throw notFound('Business not found');
  const v = (req.body || {}).site_season; if (v !== 'inherit' && !S.clean(v)) throw bad('Choose Normal, Winter, Christmas & New Year, or follow the platform');
  const s = safeJSON(biz.settings, {}); if (v === 'inherit') delete s.site_season; else s.site_season = v;
  await q('UPDATE businesses SET settings=? WHERE id=?', [JSON.stringify(s), biz.id]);
  await audit(req, { business_id: biz.id, action: 'website.season', entity: 'business', entity_id: biz.id, details: { site_season: v } });
  rt.broadcast(biz.id, 'settings.changed', {});
  res.json(await view());
}));

module.exports = router;
