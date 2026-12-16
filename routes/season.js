// A business admin's own control of the website theme (Super Admin, or a shopkeeper with "theme.manage").
// The Developer can also lock this so the website always follows the platform default.
const router = require('express').Router();
const { q } = require('../config/db');
const { can, has } = require('../middleware/auth');
const { bad, forbidden, wrap } = require('../lib/util');
const { audit } = require('../lib/audit');
const rt = require('../lib/realtime');
const S = require('../lib/season');

const payload = async (req) => {
  const ps = await S.get();
  return { site_season: S.choiceOf(req.biz), effective: S.effectiveSite(req.biz, ps), platform: { app: ps.app, sites: ps.sites, admins_can_change: ps.admins_can_change }, can_change: (ps.admins_can_change || !!req.user.is_developer) && has(req, 'theme.manage'), labels: S.LABELS, has_website: !!(req.biz.settings || {}).has_website };
};

router.get('/season', wrap(async (req, res) => res.json(await payload(req))));

router.put('/season', can('theme.manage'), wrap(async (req, res) => {
  const ps = await S.get();
  if (!ps.admins_can_change && !req.user.is_developer) throw forbidden('The platform Developer controls the website theme right now.');
  const v = (req.body || {}).site_season; if (v !== 'inherit' && !S.clean(v)) throw bad('Choose Normal, Winter or Christmas & New Year');
  const s = { ...req.biz.settings }; if (v === 'inherit') delete s.site_season; else s.site_season = v;
  await q('UPDATE businesses SET settings=? WHERE id=?', [JSON.stringify(s), req.biz.id]);
  req.biz.settings = s;
  await audit(req, { action: 'website.season', entity: 'business', entity_id: req.biz.id, details: { site_season: v } });
  rt.broadcast(req.biz.id, 'settings.changed', {});
  res.json(await payload(req));
}));

module.exports = router;
