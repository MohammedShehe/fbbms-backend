# Update: Website announcements & offers (English + Kiswahili)

**Deploy:** upload the new backend and frontend, restart the backend. The `announcements` table is created automatically
(or run `npm run migrate`). No new `.env` settings. Upload the new `ZanLux` folder to the website host.

**New**
* Admin page *Announcements & offers* (Sell menu) with templates, bilingual form, scheduling, countdown, promo code, picture, live preview, statistics.
* New permission `announcements.manage` (Super Admin has it; give it to shopkeepers in Team & access → group "Website").
* New feature module `announcements` (on by default; the Developer can switch it off per business).
* Website widget `embed/fbbms-announce.js` (pop-up / top banner / corner card), themed with the business colours, responsive, accessible, English + Kiswahili.
* Public routes `/api/public/:slug/announcements` (+ view/click counters) and keyed `/api/v1/announcements`; widget served at `/embed/fbbms-announce.js`.
* Kiswahili translations for the whole new screen, the permission and the module.

**Changed files:** `backend/server.js, routes/{announcements,public,v1,business,admin}.js, lib/{announcements,announcement-schema,permissions,modules}.js, scripts/migrate.js`;
`frontend/js/{app.js,i18n.sw.js}, js/views/{announcements,settings}.js, embed/`; `ZanLux/{index.html,css/style.css,js/config.js,js/announcements.js}`.
