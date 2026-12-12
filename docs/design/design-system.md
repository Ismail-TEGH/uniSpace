# UniSpace design system

These values come from the 101 user screens in `docs/design/user/`, picked by how often each value is used. Use them through the Tailwind theme in `frontend` (see `design-tokens.css`). Don't hard-code hex values in components.

## Fonts

| Use | Font | Weights |
|---|---|---|
| Headings, brand, big numbers | Plus Jakarta Sans | 700, 800 |
| Body, UI, forms, tables | Inter | 400, 500, 600, 700 |
| IDs, codes (TXN-…, OTP) | ui-monospace | 500 |

Load both with `next/font/google` in `src/app/layout.js`.

## Colours

| Token | Hex | Used for |
|---|---|---|
| `navy` | #16205A | Primary: brand, headings, primary buttons, active nav, avatar |
| `navy-dark` | #0E1430 / #161E42 / #1B2350 | Virtual room dark background and panels |
| `navy-line` | #232B52 | Borders in the dark virtual room |
| `blue` | #1D5FD1 | Links, accents, highlighted words |
| `blue-strong` | #1D4FB0 | Info text, info badges, text buttons |
| `blue-soft` | #E6EEFC | Info badge and icon tile background |
| `blue-tint` | #EEF3FD | Selected or highlighted rows and info banners |
| `ink` | #0F172A | Main body text |
| `slate-700` | #3B4459 | Secondary text, nav items |
| `slate-500` | #5B6478 | Muted text, labels, table headers |
| `slate-400` | #64708A | Placeholders, icons |
| `slate-300` | #94A0B8 | Disabled text, faint icons |
| `line` | #E2E8F3 | Card and section borders, dividers |
| `line-strong` | #D5DCEA | Input and secondary-button borders |
| `chip` | #EEF1F6 | Neutral badge background |
| `page` | #F4F7FC | Page background, table header row |
| `surface` | #FFFFFF | Cards, header, sidebar |
| `surface-soft` | #F8FAFE | Inner panels inside cards |
| `success` | #0B6B47 on #E3F6EE | Completed, refunded, success badges and amounts (+) |
| `warning` | #8A5300 on #FFF4E0 (icon #C27C0E) | Pending, awaiting, overdue |
| `danger` | #A11D24 on #FDECEC (strong #C0262D, border #F4C7C9) | Errors, rejected, negative amounts (−), destructive buttons |
| `overlay` | rgba(0,0,0,.45) | Modal backdrop |

## Type scale

| Role | Size | Weight | Font |
|---|---|---|---|
| Hero (register only) | 54px | 800 | Jakarta |
| Big balance number | 46–50px | 800 | Jakarta |
| Page title | 30px | 800 | Jakarta |
| Card title | 26–28px | 800 | Jakarta |
| Section title | 19–20px | 700–800 | Jakarta |
| Large body / lead | 18px | 400–500 | Inter |
| Body | 15px | 400–600 | Inter |
| Small body, table cells | 14px | 400–600 | Inter |
| Labels, meta | 13px | 500–700 | Inter |
| Badges, table headers | 12px | 700, uppercase headers with .04em spacing | Inter |
| Eyebrow (e.g. CAMPUS NETWORK) | 11px | 700, .08em spacing | Inter |

## Shape and spacing

- **Radius:** 10px for buttons, inputs and small cards (the default); 14–16px for cards; 18px for auth cards; 999px for pills and badges; 50% for avatars.
- **Spacing:** 4px grid. Common gaps are 6, 8, 10, 12, 16 and 24px. Card padding is 20–24px, auth cards use 40px, and the main content area uses `28px 32px 48px`.
- **Shadow:** only one, on raised cards and auth cards: `0 12px 32px rgba(22,32,90,.08)`. Everything else is flat with a 1px `line` border.
- **Max widths:** content 1180px; forms and auth 480–520px; reading width 680–720px.

## Layout

- **App shell (signed in):** white sidebar `260px` (`border-right: line`, padding `22px 16px`), white top bar (padding `14px 32px`, `border-bottom: line`) with search, university badge, notifications bell and avatar. Content sits on `page`.
- **Auth pages:** top bar with logo and links, then centred content on `page`.
- **Virtual room:** dark full-screen layout (`navy-dark` with `navy-line` borders).
- **Desktop-first designs at 1440px.** Build mobile-first with Tailwind, and collapse the sidebar under `lg`.

## Components

| Component | Spec |
|---|---|
| Primary button | h 42–44px, px 16px, radius 10, bg `navy`, text white 14px/600 |
| Secondary button | same size, bg white, 1px `line-strong` border, text `navy` |
| Text button | no border or background, text `blue-strong` 600 |
| Danger button | bg `danger` strong, text white |
| Icon button | 42×42, radius 10, white, 1px `line-strong` border |
| Input | h 44–46px, radius 10, 1px `line-strong` border, px 14px, 15px text, placeholder `slate-400` |
| Search field | input with leading 17px search icon, gap 10px |
| Select | same as input, native `<select>` |
| Checkbox | 17px, `accent-color: navy` |
| Badge / status pill | padding `4px 10px`, radius 999, 12px/700. Neutral `chip`/`slate-700`, info `blue-soft`/`blue-strong`, success, warning, danger as listed above |
| Card | white, 1px `line`, radius 14–16, padding 20–24 |
| Stat tile | card with 40–44px icon tile (radius 10, soft colour bg) + label 13px + value 20px/800 |
| Table | header row bg `page`, 12px uppercase `slate-500`; rows 14px with 1px `line` dividers; amounts right-aligned, coloured by sign |
| Info banner | bg `blue-tint`, radius 10, 14px text, leading info icon |
| Nav item | 15px/500 `slate-700`, 18px icon; active = bg `navy`, text white, radius 10 |
| Avatar | circle, bg `navy`, white initials 700 |
| Modal | white card radius 16, max-w 560px, backdrop `overlay` |
| Chat panel | 560px wide panel, see `conversation--*` screens |

## States every page needs

The screens include loading, empty, error, success and locked states (e.g. `notifications--empty`, `marketplace--no-results`, `top-up--failed`, `verify--locked-after-5-attempts`, `conversation--read-only-n1d`). Build every state that has a screen, and use the matching screen as the reference.

## Icons

The screens use simple 24×24 stroke icons (stroke 2, round caps). Use `lucide-react`, which matches this style. It's a new library, so ask before adding it.
