// Shared rules for website announcements & offers (used by the admin routes and the public website routes).
const tzu = require('./tz');

const KINDS = ['announcement', 'offer', 'new_stock', 'info', 'event', 'notice'];
const LAYOUTS = ['center', 'image_top', 'split'];
const DISPLAYS = ['popup', 'banner', 'corner'];
const FREQUENCIES = ['once', 'session', 'daily', 'always'];
const CTA_TYPES = ['none', 'shop', 'whatsapp', 'call', 'link'];
const LANGS = ['auto', 'en', 'sw'];
const MAX_PER_BUSINESS = 60;

/** 'YYYY-MM-DDTHH:mm' typed in the business time zone  ->  Date (UTC). Returns null for empty, undefined for invalid. */
function localToUtc(str, tz) {
  if (str === null || str === undefined || String(str).trim() === '') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(str).trim());
  if (!m) return undefined;
  const asUtc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  if (!Number.isFinite(asUtc)) return undefined;
  const first = new Date(asUtc - tzu.offsetMinutes(tz, new Date(asUtc)) * 60000);
  return new Date(asUtc - tzu.offsetMinutes(tz, first) * 60000); // second pass settles daylight-saving edges
}
/** Date (UTC)  ->  'YYYY-MM-DDTHH:mm' in the business time zone (what <input type="datetime-local"> expects). */
function utcToLocal(d, tz) {
  if (!d) return '';
  const date = d instanceof Date ? d : new Date(d); if (isNaN(date)) return '';
  return new Date(date.getTime() + tzu.offsetMinutes(tz, date) * 60000).toISOString().slice(0, 16);
}

/** live | scheduled | expired | paused */
function stateOf(r, now = new Date()) {
  if (r.status === 'paused') return 'paused';
  if (r.starts_at && new Date(r.starts_at) > now) return 'scheduled';
  if (r.ends_at && new Date(r.ends_at) <= now) return 'expired';
  return 'live';
}

module.exports = { KINDS, LAYOUTS, DISPLAYS, FREQUENCIES, CTA_TYPES, LANGS, MAX_PER_BUSINESS, localToUtc, utcToLocal, stateOf };
