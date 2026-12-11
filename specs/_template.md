# UC-XX: <use case name>

Source: `docs/srs/use-cases/UC-XX-*.md` · Requirements: <numbers> · Build: <1|2|3> · Branch: `feat/UC-XX-<name>`

## Requirements
- What the user can do, in plain words
- Business rules (limits, timers, who may do what)
- Out of scope (what this use case does not do)

## Design
**Data:** tables and columns touched, constraints, raw SQL needed (Table 3.24), locks and idempotency key (Table 3.25)

**API:** endpoints, method and path, one line each (full detail goes to `api-contract.md` when built)

**Statuses:** transitions this use case causes (from `docs/srs/03-state-machines.md`)

**UI:** pages and their states; design files from `docs/design/INDEX.md`, e.g. `docs/design/user/register.html` + `.png`

**Edge cases and error codes:** one line each

## Decisions
- Choice made · alternative rejected · why (big ones also go in `docs/decisions/`)

## Tasks
- [ ] 1. <schema or migration, if tables change>
- [ ] 2. <one endpoint>
- [ ] 3. <one screen>

## Acceptance criteria
- [ ] Given … when … then …

## Tests required
- <business rule> → <what the test proves>
