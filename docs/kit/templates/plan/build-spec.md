# Build Spec – <Portal name>

_Build spec for the <date> demo. Every build chat reads this **and** `plan/<client>-prototype-plan.md` first, builds only its own section, and updates the Build status table at the bottom before ending. Background: `context/discovery-review.md`, `context/real-options.md`, <call transcript>._

Status: **Draft / Approved by Nate <date>**

---

## 1. What we're demoing (the story)
<Client>'s #1 priority is <…>. The demo shows:
1. <End users do the core job easily.>
2. <Managers / corporate can …>
3. <House admins run it end to end themselves, no developer tickets — the headline.>
4. <The hidden plumbing becomes visible.>
5. <Reports that actually work.>
6. <One platform, many brands.>

**Out of scope for the prototype** (say so; don't build): real integrations, real auth/SSO, payments, real inventory, <…>.

## 2. Decisions this spec assumes (confirm or change)
| # | Decision | Default |
|---|---|---|
| D1 | Which tenants are in the demo | |
| D2 | Client logos | Real files from project; never redraw; colors provisional |
| D3 | Data | Real options, fake money; people/addresses/order #s fictional |
| D4 | How "logging in" works | Simulated magic link; account decides tenant + role; Demo menu shortcut |
| D5 | Persistence | React store → localStorage; Reset demo data; cross-tab sync |
| D6 | Admin area | `/admin` in house branding with tenant filter |
| D7 | Time | Real clock; seed relative to reset |
| D8 | Real option capture | Chat A captures to `context/real-options.md`; no prices/costs/personal data |

## 3. Data model (`src/domain/`)
- **Tenant**: <…>
- **<Location>**: attributes that drive rules (<…>)
- **User / Persona**: separate from locations; roles <…>
- **<Core entity>**: <…>
- **<Rule>**: <…>
- **Seed**: ~N records over the last 60 days, including <one deliberate problem case> so reports and warnings fire.

## 4. Screens and acceptance criteria
_Reuse the components in `CLAUDE.md`. Every screen: light + dark, mobile, empty states, `motion-reduce` fallbacks._

### 4.0 Foundation (Chat A)
- Capture real options (D8), read-only, one page at a time.
- Brand assets in `public/tenants/`; tenant config.
- Simulated magic-link sign-in (+ demo inbox, expired/unknown states, Demo accounts cheat sheet, sign out).
- House logos applied; "Powered by <house>" mark.
- `src/domain/` model + seed + store + localStorage + Reset.
- Persona switcher; "Acting for" picker for multi-location roles; role nav.
- Admin shell with tenant filter; placeholders ("Being built") for later chats.
- Feedback `MODULES` per area; launcher Demo tab with persona cards.

### 4.1 <Core flow> (Chat B)
- <bullets with testable criteria>

### 4.2 <Records / status> (Chat C)

### 4.3 <Admin — the headline> (Chat D)

### 4.4 Reports (Chat E)
- Follow the `dataviz` skill; always an empty state; CSV export.

### 4.5 Stretch (only if A–E are done by <date>)
1. <…>
2. <…>

## 5. Demo script (draft — use to test each chat's work)
1. <step>
2. <step>
…
N. **Close.** <one engine, many fronts → "what's next">

## 6. Inputs to request from <Client> (none block the build; we use fictional defaults)
- <…>

## 7. Build chat plan and schedule
**Run them one at a time, in order.** Shared data model + nav → parallel chats cause git conflicts.

| Chat | Section | Target | Depends on |
|---|---|---|---|
| A – Foundation | 4.0 | | logo files |
| B – | 4.1 | | A |
| C – | 4.2 | | B |
| D – | 4.3 | | A (best after C) |
| E – Reports (+ stretch) | 4.4 (+4.5) | | C |
| F – Polish & demo prep | Phase 3 | | all |

**If time runs short, cut in this order:** <…>. **Never cut:** <the headline moment, the plumbing view, persona switch, tenant switch>.

**Every build chat should:** read plan + spec and build only its section; show screenshots or ask Nate to check localhost; test against its demo steps on a production build; commit + push (auto-deploy) and check the live site; update Build status + decision log; write a handoff.

## Build status
| Chat | Status | Commit | Notes |
|---|---|---|---|
| A | | | |
| B | | | |
| C | | | |
| D | | | |
| E | | | |
| F | | | |

### Chat A handoff (read before Chat B)
**Delivered:** <…>
**Placeholders left for later chats:** <…>
**Deferred (prototype limits, by section):** <…>
**Notes for Chat B:** <…>
