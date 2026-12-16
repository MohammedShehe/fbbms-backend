# Seasonal themes: Normal · Winter · Christmas & New Year

Only colours and decorations change. No feature, permission, price or business logic depends on the season.

## Who controls what

| Who | Where | Controls |
|---|---|---|
| **Developer** | Developer console → **Seasonal themes** | The FBBMS look for **everyone** (sign-in page, Developer console, every business owner and shopkeeper) · the default look of **all business websites** · each business website on its own · whether business admins may change their own website theme · "Apply to all" · "Return everything to Normal" |
| **Super Admin / authorised admin** (permission *Switch the website theme*) | Business menu → **Website theme** | Their own website: *Follow the platform*, *Normal*, *Winter* or *Christmas & New Year*. Back to Normal at any time (unless the Developer locked it) |
| **Anyone using FBBMS** | Snowflake / tree button at the top | Switch the *effects* on or off for themselves (colours stay). The choice is remembered on that device |
| **Website visitors** | Small round button, bottom-left of the website | Same: effects on/off |

A change is **live**: open FBBMS screens update immediately (server push), websites follow within about a minute. Nothing to deploy, nothing to reload.

## What each theme shows

**Winter** – icy palette (dark and light mode), three-layer snowfall with wind gusts and real six-armed crystals, icicles and a snow lip on the top bar, frosted corners, snow drift at the bottom, a little snow cap on the logo, a "Winter is here" greeting.

**Christmas & New Year** – red / green / gold palette, a pine garland with twinkling lights, hanging baubles and bows, candy-cane stripe on the top bar, Santa hat on the logo, Santa's sleigh with reindeer crossing the sky now and then (more often on 24–25 Dec), lighter snowfall, and a greeting card with a **live countdown**. It follows the calendar by itself (visitor's local time):

| Dates | Shows |
|---|---|
| until 24 Dec | "Christmas is coming" + countdown to Christmas |
| 25–26 Dec | "Merry Christmas!" |
| 27–31 Dec | "Countdown to 2027" + countdown to midnight, fireworks (more on 31 Dec) |
| midnight 1 Jan | big fireworks + confetti show, then "Happy New Year 2027!" |
| 1–14 Jan | "Happy New Year" with regular fireworks |
| later | "Season's greetings" |

Greetings are in English and Kiswahili (page language / saved FBBMS language / browser). Visitors with *reduced motion* enabled get a calm, still version.

## Endpoints

| Method | Path | Who |
|---|---|---|
| GET | `/api/auth/theme` | public: now also returns `season` (the FBBMS look) |
| GET / PUT | `/api/developer/season` | Developer: `{ app, sites, admins_can_change, apply_all }` |
| PUT | `/api/developer/businesses/:id/season` | Developer: `{ site_season: 'inherit'\|'normal'\|'winter'\|'christmas' }` |
| GET / PUT | `/api/b/season` | business: needs permission `theme.manage` to change |
| GET | `/api/public/:slug/season` | public website widget (`/info` also carries `season`) |
| GET | `/embed/fbbms-season.js` | the one script for websites |

Stored in `platform_settings` (key `season`) and `businesses.settings.site_season`. No database migration is needed.

## Adding the theme to a business website

ZanLux is already wired (`js/season.js` + `window.FBBMS_SEASON` in `js/config.js`). For any other website, add one tag:

```html
<script src="https://backend.fourbrothers.online/embed/fbbms-season.js" data-slug="your-business" data-header=".navbar" data-logos=".navbar-brand img" defer></script>
```

Optional settings (define `window.FBBMS_SEASON = {...}` before the script): `header` (fixed top bar the lights hang from), `logos` (selectors that get the hat / snow cap), `hats` (fine-tune hat position per logo), `map` (recolour the site through the CSS variables it already uses), `toggle:false`, `lang`, `name`.

## Adding a new season later
Everything lives in `embed/fbbms-season.js` (copies: `frontend/js/season.js`, `ZanLux/js/season.js`; keep them identical) and `frontend/css/season.css`. Add the key to `lib/season.js` (`SEASONS`/`LABELS`), a palette block in `season.css`, a `build…()` function in the script and a card in `views/_season-ui.js`.
