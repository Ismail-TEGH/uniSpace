# 0002: Welcome bonus in a settings table; universities and domains from a seed

Date: 2026-12-13 · Use case: UC-01 · Status: accepted

## Context
Registration needs approved university domains and the welcome bonus (default 2 Campus Credits, editable by the admin, Req 3 and 33). The admin screens (UC-19) are built later, so nothing can manage this data yet. The SRS lists a global `setting` table but no domain list.

## Options
| Option | Good | Bad |
|---|---|---|
| A: `setting` table + seed script | Follows the SRS; the bonus can change without a deploy; UC-19 only adds a UI over existing tables | One more table and a seed script now |
| B: bonus in `constants.js`, `setting` table in UC-19 | Fewer tables now | Bonus is hard-coded until UC-19; the verify code must be changed later |
| C: seed only, bonus in constants | Same as B for the bonus | Same rework, and still needs the seed |

## Decision
We create the `setting` table with `welcome_bonus = 2` and seed universities and domains with an idempotent (upsert) script, until UC-19 gives the admin a UI.

## Why
- It matches the data model (Table 3.22) and avoids rewriting the verify service later.
- Upsert means the seed is safe to run on every deploy and twice in a row.
- University of Gujrat is real data and is seeded on production; the test university (`test.unispace.example`, a reserved name that can never be a real domain) is seeded only on dev and test.
- Changing `welcome_bonus` affects only new registrations, because it is read at verification time.

## Consequences
Easier: UC-19 builds the admin UI over the same tables and replaces seed-only management. Harder: until then, adding a university or domain means editing the seed. The full approved-domain list for each university (students and staff) still has to be confirmed. At scale, settings would be cached in memory with a short expiry instead of read on every verification.
