// Website announcements & offers: the Super Admin (or a shopkeeper with the "announcements.manage" permission)
// posts a message, offer or new-stock notice that pops up for visitors of the business website.
const router = require('express').Router();
const { q, one } = require('../config/db');
const { can, requireModule } = require('../middleware/auth');
const { bad, notFound, wrap, clip, int } = require('../lib/util');
const { audit } = require('../lib/audit');
const tzu = require('../lib/tz');
const A = require('../lib/announcements');
const { uploadImage, destroyImage, publicIdFromUrl } = require('../lib/cloudinary');

const gate = [requireModule('announcements'), can('announcements.manage')];
const pick = (v, list, fb) => (list.includes(v) ? v : fb);

const shape = (r, tz) => ({
  id: r.id, kind: r.kind, layout: r.layout, display_style: r.display_style,
  title: r.title, title_sw: r.title_sw || '', body: r.body || '', body_sw: r.body_sw || '',
  badge: r.badge || '', badge_sw: r.badge_sw || '', promo_code: r.promo_code || '', image_url: r.image_url || '',
  cta_type: r.cta_type, cta_label: r.cta_label || '', cta_label_sw: r.cta_label_sw || '', cta_url: r.cta_url || '', cta_message: r.cta_message || '',
  show_countdown: !!r.show_countdown, frequency: r.frequency, delay_seconds: r.delay_seconds, default_lang: r.default_lang, priority: r.priority,
  status: r.status, state: A.stateOf(r), starts_local: A.utcToLocal(r.starts_at, tz), ends_local: A.utcToLocal(r.ends_at, tz),
  starts_at: r.starts_at, ends_at: r.ends_at, rev: r.rev, views: r.views, clicks: r.clicks,
  ctr: r.views ? Math.round((r.clicks / r.views) * 1000) / 10 : 0,
  created_at: r.created_at, updated_at: r.updated_at, created_by_name: r.created_by_name || null
});

/** Validates the request body and returns the column values. Nothing from the browser is trusted. */
function clean(b, biz) {
  const tz = tzu.bizTz(biz); b = b || {};
  const title = clip(b.title, 140); if (title.length < 2) throw bad('Give the announcement a title (at least 2 letters)');
  const kind = pick(b.kind, A.KINDS, 'announcement'), layout = pick(b.layout, A.LAYOUTS, 'center'), display = pick(b.display_style, A.DISPLAYS, 'popup');
  const frequency = pick(b.frequency, A.FREQUENCIES, 'once'), default_lang = pick(b.default_lang, A.LANGS, 'auto');
  const cta_type = pick(b.cta_type, A.CTA_TYPES, 'none');
  let cta_url = clip(b.cta_url, 400);
  if (cta_type === 'link') {
    if (!cta_url) throw bad('Enter the web address (link) the button should open');
    if (!/^(https:\/\/|http:\/\/|\/|#|mailto:|tel:)/i.test(cta_url)) throw bad('The button link must start with https:// (or # for a section of your website)');
  } else if (cta_type === 'shop') { cta_url = cta_url && cta_url.startsWith('#') ? cta_url : '#shop'; } else cta_url = '';
  let image_url = clip(b.image_url, 500);
  if (image_url) { try { const u = new URL(image_url); if (u.protocol !== 'https:') throw new Error('x'); } catch { throw bad('The image address must be a secure https:// link'); } }
  const promo_code = clip(b.promo_code, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const starts = A.localToUtc(b.starts_local, tz), ends = A.localToUtc(b.ends_local, tz);
  if (starts === undefined || ends === undefined) throw bad('Dates must look like 2026-12-24 08:00');
  if (starts && ends && ends <= starts) throw bad('The end date must be after the start date');
  const show_countdown = b.show_countdown === true || b.show_countdown === 1 || b.show_countdown === '1';
  if (show_countdown && !ends) throw bad('A countdown needs an end date. Set “Ends” or switch the countdown off.');
  return {
    kind, layout, display_style: display, title, title_sw: clip(b.title_sw, 140) || null,
    body: clip(b.body, 1200) || null, body_sw: clip(b.body_sw, 1200) || null,
    badge: clip(b.badge, 24) || null, badge_sw: clip(b.badge_sw, 24) || null, promo_code: promo_code || null, image_url: image_url || null,
    cta_type, cta_label: clip(b.cta_label, 40) || null, cta_label_sw: clip(b.cta_label_sw, 40) || null, cta_url: cta_url || null, cta_message: clip(b.cta_message, 300) || null,
    show_countdown: show_countdown ? 1 : 0, frequency, delay_seconds: Math.min(60, Math.max(0, int(b.delay_seconds, 2))), default_lang,
    priority: Math.min(99, Math.max(0, int(b.priority, 0))), starts_at: starts, ends_at: ends
  };
}
const COLS = ['kind', 'layout', 'display_style', 'title', 'title_sw', 'body', 'body_sw', 'badge', 'badge_sw', 'promo_code', 'image_url', 'cta_type', 'cta_label', 'cta_label_sw', 'cta_url', 'cta_message', 'show_countdown', 'frequency', 'delay_seconds', 'default_lang', 'priority', 'starts_at', 'ends_at'];

/** Removes an image from Cloudinary only when we uploaded it for announcements and no other announcement still uses it. */
async function dropImage(biz, url, exceptId) {
  const id = publicIdFromUrl(url); if (!id || !id.startsWith(`fbbms/${biz.slug}/announcements/`)) return;
  const still = await one('SELECT 1 AS x FROM announcements WHERE business_id=? AND image_url=? AND id<>? LIMIT 1', [biz.id, url, exceptId || 0]);
  if (!still) destroyImage(id).catch(() => {});
}

router.get('/announcements', gate, wrap(async (req, res) => {
  const tz = tzu.bizTz(req.biz);
  const rows = await q(`SELECT a.*, u.name AS created_by_name FROM announcements a LEFT JOIN users u ON u.id=a.created_by WHERE a.business_id=? ORDER BY a.id DESC`, [req.biz.id]);
  res.json({ rows: rows.map(r => shape(r, tz)), max: A.MAX_PER_BUSINESS, timezone: tz, uploads: require('../lib/cloudinary').configured() });
}));

router.post('/announcements', gate, wrap(async (req, res) => {
  const n = (await one('SELECT COUNT(*) AS n FROM announcements WHERE business_id=?', [req.biz.id])).n;
  if (n >= A.MAX_PER_BUSINESS) throw bad(`You can keep up to ${A.MAX_PER_BUSINESS} announcements. Delete old ones first.`);
  const d = clean(req.body, req.biz); const status = req.body && req.body.status === 'paused' ? 'paused' : 'active';
  const r = await q(`INSERT INTO announcements (business_id,${COLS.join(',')},status,created_by) VALUES (?,${COLS.map(() => '?').join(',')},?,?)`, [req.biz.id, ...COLS.map(c => d[c]), status, req.user.id]);
  await audit(req, { action: 'announcement.create', entity: 'announcement', entity_id: r.insertId, details: { title: d.title, kind: d.kind, display: d.display_style } });
  res.json({ ok: true, id: r.insertId });
}));

router.put('/announcements/:id', gate, wrap(async (req, res) => {
  const a = await one('SELECT * FROM announcements WHERE id=? AND business_id=?', [int(req.params.id), req.biz.id]); if (!a) throw notFound('Announcement not found');
  const d = clean(req.body, req.biz); const reshow = req.body && req.body.reshow === true;
  await q(`UPDATE announcements SET ${COLS.map(c => `${c}=?`).join(',')}, rev=rev+? WHERE id=?`, [...COLS.map(c => d[c]), reshow ? 1 : 0, a.id]);
  if (a.image_url && a.image_url !== d.image_url) await dropImage(req.biz, a.image_url, a.id);
  await audit(req, { action: 'announcement.update', entity: 'announcement', entity_id: a.id, details: { title: d.title, reshow } });
  res.json({ ok: true });
}));

router.post('/announcements/:id/status', gate, wrap(async (req, res) => {
  const status = req.body && req.body.status === 'paused' ? 'paused' : 'active';
  const r = await q('UPDATE announcements SET status=? WHERE id=? AND business_id=?', [status, int(req.params.id), req.biz.id]); if (!r.affectedRows) throw notFound('Announcement not found');
  await audit(req, { action: 'announcement.' + (status === 'paused' ? 'pause' : 'resume'), entity: 'announcement', entity_id: int(req.params.id) });
  res.json({ ok: true, status });
}));

router.post('/announcements/:id/duplicate', gate, wrap(async (req, res) => {
  const a = await one('SELECT * FROM announcements WHERE id=? AND business_id=?', [int(req.params.id), req.biz.id]); if (!a) throw notFound('Announcement not found');
  const n = (await one('SELECT COUNT(*) AS n FROM announcements WHERE business_id=?', [req.biz.id])).n; if (n >= A.MAX_PER_BUSINESS) throw bad(`You can keep up to ${A.MAX_PER_BUSINESS} announcements. Delete old ones first.`);
  const r = await q(`INSERT INTO announcements (business_id,${COLS.join(',')},status,created_by) SELECT business_id,${COLS.map(c => (c === 'title' ? "LEFT(CONCAT(title,' (copy)'),140)" : c)).join(',')},'paused',? FROM announcements WHERE id=?`, [req.user.id, a.id]);
  await audit(req, { action: 'announcement.duplicate', entity: 'announcement', entity_id: r.insertId, details: { from: a.id } });
  res.json({ ok: true, id: r.insertId });
}));

router.delete('/announcements/:id', gate, wrap(async (req, res) => {
  const a = await one('SELECT * FROM announcements WHERE id=? AND business_id=?', [int(req.params.id), req.biz.id]); if (!a) throw notFound('Announcement not found');
  await q('DELETE FROM announcements WHERE id=?', [a.id]);
  if (a.image_url) await dropImage(req.biz, a.image_url, a.id);
  await audit(req, { action: 'announcement.delete', entity: 'announcement', entity_id: a.id, details: { title: a.title } });
  res.json({ ok: true });
}));

// Image for an announcement -> Cloudinary (the browser sends a resized JPEG/PNG/WebP data URL)
router.post('/announcements/upload', gate, wrap(async (req, res) => {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String((req.body && req.body.data) || ''));
  if (!m) throw bad('Upload a JPEG, PNG or WebP image');
  const buf = Buffer.from(m[2], 'base64'); if (buf.length > 3 * 1024 * 1024) throw bad('Image is too large (max 3 MB)');
  const sig = buf.slice(0, 12).toString('hex');
  const okSig = (m[1] === 'image/jpeg' && sig.startsWith('ffd8ff')) || (m[1] === 'image/png' && sig.startsWith('89504e47')) || (m[1] === 'image/webp' && buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP');
  if (!okSig) throw bad('That file is not a valid image');
  const r = await uploadImage(req.body.data, `fbbms/${req.biz.slug}/announcements`);
  await audit(req, { action: 'image.upload', entity: 'announcement', details: { public_id: r.public_id } });
  res.json({ url: r.url });
}));

module.exports = router;
