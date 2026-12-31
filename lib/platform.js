// Platform-wide settings stored in platform_settings (theme, AI, API policy, maintenance...). Small in-memory cache.
const { q, one } = require('../config/db');
const { safeJSON } = require('./util');
const cache = new Map();
async function get(k, fallback = {}) {
  const c = cache.get(k); if (c && Date.now() - c.at < 5000) return c.v;
  const r = await one('SELECT v FROM platform_settings WHERE k=?', [k]);
  const v = safeJSON(r && r.v, null); const out = v === null ? fallback : (typeof fallback === 'object' && !Array.isArray(fallback) && typeof v === 'object' ? { ...fallback, ...v } : v);
  cache.set(k, { v: out, at: Date.now() }); return out;
}
async function set(k, v) { await q('INSERT INTO platform_settings (k,v) VALUES (?,?) ON DUPLICATE KEY UPDATE v=VALUES(v)', [k, JSON.stringify(v)]); cache.delete(k); return v; }

const AI_DEFAULTS = { enabled: false, provider: 'groq', model: 'openai/gpt-oss-20b', base_url: 'https://api.groq.com/openai/v1', temperature: 0.2, max_tokens: 1800, max_rounds: 6, reasoning_effort: 'low', daily_limit_per_business: 200, per_user_per_minute: 6, extra_instructions: '', api_key_enc: '' };
const API_DEFAULTS = { enabled: true, default_rate_limit: 120, max_keys_per_business: 10, max_webhooks_per_business: 5 };
const PLATFORM_DEFAULTS = {
  maintenance: false,
  maintenance_message: 'FBBMS is undergoing scheduled maintenance. Your data is safe — we will be back shortly.',
  maintenance_title: 'We will be right back',
  default_language: 'en',
  // Schedule (ISO 8601 strings or null). When both set and maintenance is true, active only inside the window.
  // When schedule is set but maintenance flag is false, auto-activates during the window.
  schedule_start: null,
  schedule_end: null,
  // Estimated end for countdown display (ISO). Falls back to schedule_end.
  estimated_end: null,
  // Who is blocked while maintenance is active
  stop_admins: true,      // block all non-developer app users (admins, staff, super admins)
  stop_websites: true,    // block public / website APIs (e.g. Zanlux)
  // Soft notice mode: show banner but do not block. When both stop_* are false and maintenance is true.
  soft_notice: false
};
const BACKUP_DEFAULTS = { enabled: false, hour: 2, keep: 7 };

/** Evaluate whether maintenance is currently active given platform settings. */
function isActive(p) {
  if (!p) return false;
  const now = Date.now();
  const start = p.schedule_start ? Date.parse(p.schedule_start) : null;
  const end = p.schedule_end ? Date.parse(p.schedule_end) : null;
  // Explicit flag ON: respect schedule window if present
  if (p.maintenance) {
    if (start && now < start) return false;
    if (end && now > end) return false;
    return true;
  }
  // Flag OFF but schedule in the future window → auto-active during window
  if (start && end && now >= start && now <= end) return true;
  return false;
}

/** Public-safe status payload for overlays and websites. */
function statusPayload(p) {
  const active = isActive(p);
  const endIso = p.estimated_end || p.schedule_end || null;
  return {
    active,
    soft: !!(p.soft_notice && active && !p.stop_admins && !p.stop_websites),
    stop_admins: !!(p.stop_admins && active),
    stop_websites: !!(p.stop_websites && active),
    title: p.maintenance_title || PLATFORM_DEFAULTS.maintenance_title,
    message: p.maintenance_message || PLATFORM_DEFAULTS.maintenance_message,
    schedule_start: p.schedule_start || null,
    schedule_end: p.schedule_end || null,
    estimated_end: endIso,
    server_time: new Date().toISOString()
  };
}

module.exports = {
  get, set, AI_DEFAULTS, API_DEFAULTS, PLATFORM_DEFAULTS, BACKUP_DEFAULTS,
  ai: () => get('ai', AI_DEFAULTS),
  api: () => get('api_policy', API_DEFAULTS),
  platform: () => get('platform', PLATFORM_DEFAULTS),
  backup: () => get('backup', BACKUP_DEFAULTS),
  isActive, statusPayload
};
