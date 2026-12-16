// Seasonal themes: Normal · Winter · Christmas & New Year.
//  - platform_settings key "season"  = { app, sites, admins_can_change, updated_at, updated_by }
//      app   → look of the FBBMS interfaces for EVERY user (login page, Developer console, all business admins)
//      sites → default look of the public business websites
//  - businesses.settings.site_season = 'inherit' | 'normal' | 'winter' | 'christmas'  (per-business website override)
// Only colours/decorations change. No feature, permission or business logic depends on the season.
const platform = require('./platform');
const { bad } = require('./util');
const SEASONS = ['normal', 'winter', 'christmas'];
const LABELS = { normal: 'Normal', winter: 'Winter', christmas: 'Christmas & New Year' };
const DEFAULTS = { app: 'normal', sites: 'normal', admins_can_change: true, updated_at: null, updated_by: null };

const clean = v => (SEASONS.includes(v) ? v : null);
const get = async () => { const s = await platform.get('season', DEFAULTS); return { ...DEFAULTS, ...s, app: clean(s.app) || 'normal', sites: clean(s.sites) || 'normal', admins_can_change: s.admins_can_change !== false }; };
const save = async (patch, userName) => {
  const cur = await get(); const n = { ...cur };
  if (patch.app !== undefined) { if (!clean(patch.app)) throw bad('Choose Normal, Winter or Christmas & New Year'); n.app = patch.app; }
  if (patch.sites !== undefined) { if (!clean(patch.sites)) throw bad('Choose Normal, Winter or Christmas & New Year'); n.sites = patch.sites; }
  if (patch.admins_can_change !== undefined) n.admins_can_change = !!patch.admins_can_change;
  n.updated_at = new Date().toISOString(); n.updated_by = userName || null;
  await platform.set('season', n); return n;
};
/** What a business chose for its own website: a season, or 'inherit' (follow the platform default). */
const choiceOf = biz => { const v = biz && biz.settings && biz.settings.site_season; return clean(v) || 'inherit'; };
const effectiveSite = (biz, ps) => { const c = choiceOf(biz); return c === 'inherit' ? ps.sites : c; };

module.exports = { SEASONS, LABELS, DEFAULTS, get, save, choiceOf, effectiveSite, clean };
