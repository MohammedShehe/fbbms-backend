# Website announcements & offers

Super Admins (and shopkeepers given the **"Post and manage website announcements and offers"** permission) post a notice in
FBBMS → **Announcements & offers**. It pops up for visitors of that business's website, in the business's brand colours,
in English and Kiswahili.

## What an admin can do
* Start from a template (Flash offer, New stock arrived, General announcement, Free delivery, Holiday/closing hours, Shop update) or write their own.
* Write the message in **English** and, optionally, **Kiswahili**. Visitors get an EN | SW switch.
* Choose how it appears: **Pop-up**, **Top banner** or **Corner card**; pop-ups can be centred, image on top, or image beside text.
* Add a badge (e.g. `-25%`, `NEW`), a promo code with a Copy button, a picture, and a countdown to the end date.
* Add a button: go to the shop, chat on WhatsApp, call the shop, or open a link.
* Schedule start/end (business time zone), set how often a visitor sees it (once, once per visit, daily, every time), a delay, priority.
* Pause / publish, duplicate, edit, delete. See how many times it was shown and clicked. Tick *"Show again to visitors who already closed it"* after an important edit.
* Live preview (computer / phone, dark / light website) before publishing.

The page only appears for businesses that have a website (`has_website`) and the module **Website announcements & offers**
(Developer console → Feature modules; on by default).

## Adding it to a website (any business)
1. In `ALLOWED_ORIGINS` (backend `.env`) include the website address, e.g. `https://mybusiness.com`.
2. Add one line before `</body>` (the business `slug` is the one shown in FBBMS):
```html
<script src="https://backend.fourbrothers.online/embed/fbbms-announce.js" data-slug="my-business" defer></script>
```
That is all. The pop-up draws itself inside a Shadow DOM (the site's CSS cannot break it), takes the business colours from FBBMS,
copies the website's heading font and detects a light or dark website automatically.

Optional settings (before the script): `window.FBBMS_ANNOUNCE = { api, slug, lang: 'en'|'sw', theme: 'auto'|'dark'|'light', headingFont, bodyFont, zIndex }`.
* A website with a **fixed header** can follow the top banner with the CSS variable `--fbbms-banner-h` (e.g. `header{top:var(--fbbms-banner-h,0px)}`).
* The corner card sits bottom-left; raise it above a floating chat button with `:root{--fbbms-corner-bottom:88px}`.
* Add `?fb_noannounce=1` to a page address to see the page without the pop-up.
* The site can react to the button: `document.addEventListener('fbbms-announce-cta', e => { /* e.detail.href */ })` (call `e.preventDefault()` to handle it yourself).

ZanLux already has this wired (`js/config.js` + `js/announcements.js`).

## API
* Public (no key, used by the widget): `GET /api/public/:slug/announcements`, `POST /api/public/:slug/announcements/:id/event` (`{type:'view'|'click'}`).
* Keyed v1 API: `GET /api/v1/announcements` (scope `store:read`) for apps that draw their own notices.
* Admin (signed in): `GET/POST /api/b/announcements`, `PUT/DELETE /api/b/announcements/:id`, `POST …/:id/status|duplicate`, `POST /api/b/announcements/upload`.

## Setup notes
* Database: table `announcements` is created automatically when the server starts (and by `npm run migrate`). Nothing to run by hand.
* Pictures use the existing Cloudinary settings. Without Cloudinary, announcements work but picture upload is refused.
* The widget file lives in three places and must stay identical: `frontend/embed/fbbms-announce.js` (admin preview),
  `backend/embed/fbbms-announce.js` (served to other websites) and `ZanLux/js/announcements.js`.
