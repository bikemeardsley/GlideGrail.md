## GlideRecord

**General rules:**
- Use `getValue('field')` to extract field values — dot-walking returns a `GlideElement` object, not the value
- Variable naming: **Glide-type prefix + table/purpose** — `grUser` is a GlideRecord (or GlideRecordSecure) on `sys_user`, `gaIncident` a GlideAggregate on incident. The prefix tells the reader the API; the rest tells them the data. Standard prefixes: `gr` (GlideRecord and GlideRecordSecure), `ga` (GlideAggregate), `gdt` (GlideDateTime), `gd` (GlideDate), `gsa` (GlideSysAttachment). Non-Glide variables keep the type-hint style (`membersArr`, `configObj`).
- Never nest GlideRecord queries inside other GlideRecord loops — use hash maps or join queries

**Query efficiency:**
- Use `addEncodedQuery()` for complex queries instead of chaining `addQuery()` / `addOrCondition()`
- Use `GlideAggregate` for counting records — not `getRowCount()` (getRowCount retrieves all records first, causing performance issues at scale)
- Use `setLimit(1)` when only confirming existence — this tells the database to stop after one match instead of returning and counting the whole result set:
  ```javascript
  // ❌ BAD — retrieves every active incident just to check one exists
  var grInc = new GlideRecord('incident');
  grInc.addQuery('active', true);
  grInc.query();
  if (grInc.hasNext()) { /* ... */ }

  // ✅ GOOD — database returns at most one row
  var grInc = new GlideRecord('incident');
  grInc.addQuery('active', true);
  grInc.setLimit(1);
  grInc.query();
  if (grInc.hasNext()) { /* ... */ }
  ```
- Use `addJoinQuery()` instead of nesting a GlideRecord inside another GlideRecord loop
- Use Related List Query (RLQUERY) when filtering by a specific count of related records — `addJoinQuery()` can only test for existence (≥1), not exact counts

**Always test queries on a sub-production instance before deploying to production.** An invalid encoded query silently drops the invalid condition and may return all records — running `update()`, `deleteRecord()`, or `deleteMultiple()` on that result can cause data loss.

**Active field vs. state field:**
- When determining whether a record is open or closed, query the `active` field — not individual state values. This leverages ServiceNow's OOB state-to-active mapping configured per table, keeping scripts resilient to state value changes.
- Only query specific `state` values when the business logic requires a particular state (e.g. "In Progress" vs "On Hold"), not for simple open/closed checks.
- If the target table does not have an `active` field, then fall back to state value checks.
```javascript
// ✅ GOOD — open vs. closed check
grInteraction.addQuery('active', true);

// ❌ BAD — hardcoding state values for a simple open/closed check
grInteraction.addQuery('state', '!=', '7');
grInteraction.addQuery('state', 'NOT IN', '3,7,8');

// ✅ OK — querying a specific state for business logic
grIncident.addQuery('state', '2'); // Need specifically "In Progress"
```

### GlideElement — Extract Early, Hold Deliberately

Every field access on a GlideRecord (`gr.field`, any dot-walk) returns a **GlideElement** — it is the platform's field wrapper, not an alternative API you opt into. The standard is about *when to let go of it*:

- **Default: extract immediately** — `getValue()` / `getDisplayValue()` / `getUniqueValue()` at the point of access, then operate on plain strings and numbers. Direct element comparisons in conditions stay fine (`if (current.state == 6)`) — see Official API Preference (skill `glidegrail_foundations`)
- **The aliasing trap (the reason the rule exists):** a GlideElement is a **live reference to the query cursor's current row**. Collect elements in a loop and every entry points at the same object — after the loop they all hold the *last* row's value, and `JSON.stringify` on them misbehaves:

  ```javascript
  // ❌ BAD — N references to one live element; every entry ends up as the last row
  var idsArr = [];
  while (grTask.next()) {
      idsArr.push(grTask.sys_id);
  }

  // ✅ GOOD — primitives copied out at the point of collection
  var idsArr = [];
  while (grTask.next()) {
      idsArr.push(grTask.getUniqueValue());
  }
  ```

- **Hold the element deliberately** only for the operations that exist nowhere else: `changes()` / `changesTo()` / `changesFrom()` (Business Rules), `nil()`, `getRefRecord()` (hop to the referenced record), `getED()` (dictionary metadata), `dateNumericValue()` (epoch ms straight off a date/time field — pairs with the Unix-ms-to-client rule), and the guarded dot-walk read via `getElement('a.b.c')`
- **Never pass a GlideElement across a boundary** — into a JSON payload, an array, an event parm, or anything that outlives the loop iteration. Coerce first

> **Name-collision warning:** server-side `GlideElement` and `GlideRecord.getElement()` have nothing to do with the DOM — they are pure data APIs. The *client-side* `g_form.getElement()` is an unrelated method that returns a DOM node and falls under the no-DOM rule in Client Scripts (skill `glidegrail_client_scripts`).

### Snapshot a Record to a Plain Object

To copy a whole record's field values into a plain JavaScript object — instead of hand-writing a `getValue()` per field, or (worse) pushing live GlideElements into an array — use the OOB `GlideRecordUtil`:

```javascript
var snapshot = {};
new global.GlideRecordUtil().populateFromGR(snapshot, grRecord, { sys_created_on: true, sys_updated_on: true });
// populateFromGR() fills the object you pass in: snapshot is now field → value,
// safe to JSON.stringify or hand across a boundary (no live GlideElements inside)
```

`GlideRecordUtil` is a global-scope Script Include, not a platform class — so it takes the `global.` prefix like every other global helper (see Global helpers need the `global.` prefix). `new GlideRecordUtil()` without the prefix is rejected when the script is saved in a scoped application.

`getFields(gr)` returns just the list of populated field names if that's all you need. (Some older guides cite a `.toHashMap()` method here; `populateFromGR()` is the current documented helper — confirm specifics against the [API reference](https://github.com/ServiceNow/ServiceNowDocs).)

### GlideQuery

**Use GlideRecord. Do not introduce GlideQuery into new code.** GlideQuery is an alternative API, not a successor — maintain it where you find it in existing code, but these standards build on GlideRecord.

## Performance at Scale

The GlideRecord rules cover query hygiene; this section covers what changes when tables get big and jobs run long.

- **Indexes:** if a new query filters or sorts a large table on unindexed fields — especially if it shows up in *Slow Queries* — request a database index on those fields. Index creation on a large table is itself an impactful operation: schedule it and confirm with the user first (see Agent Ground Rules (skill `glidegrail_foundations`)).
- **Order filters cheapest-first:** when a query mixes selective/indexed conditions with expensive ones (`CONTAINS` / `LIKE` / `STARTSWITH`), add the cheap conditions first so the costly comparison runs on a smaller candidate set. On a cold cache this can cut query time dramatically; once results are cached the order matters less — write for the cold path. An unindexed `CONTAINS` on a large table is the classic offender, and pairs with the index rule above.
- **Chunk large jobs:** never process tens of thousands of rows in one unbounded loop/transaction. Window the work — `setLimit(N)` batches ordered by `sys_id` (cursor = last processed sys_id), or split by query slices — so each transaction stays well under platform quotas and a failure loses one window, not the whole run.
- **`updateMultiple()` / `deleteMultiple()`** beat per-row loops for uniform changes, but inherit the encoded-query danger: an invalid condition silently broadens the result. Test the exact query on sub-production first, and treat these as confirm-first operations.
- **Cache lookups:** anything you would query repeatedly inside a loop belongs in a hash map built once before the loop (same principle as the nested-query ban). `gs.getProperty()` is cache-backed and fine to call freely.
- **Async when nobody is waiting:** heavy post-processing belongs in async BRs, events, or scheduled work — never in the user's transaction (see Business Rules).
- **Watch the evidence:** *Slow Queries*, transaction logs, and scheduled-job duration trends are the feedback loop — review them while developing, not after go-live (see Operational Hygiene).

## Script Includes

- Must be a **class**, not a standalone function
- Carries a class-level JSDoc header (skill `glidegrail_foundations`) stating what the class owns and when to call it, and a `type` property matching the class name
- Avoid generic names (e.g. `AbcUtils`) — name reflects the target table or responsibility
- Leave a table's scope prefix out of the class name — `sn_customerservice_case` is `SNCaseService`
- No `eval`; no hardcoded sys_ids
- Single responsibility — separate functions for reusability across server-side components
- **Always call Script Includes with the scope prefix** — `new global.SNIncidentService()`, `new x_vaultflip.VaultService()` — even from within the same scope. Cross-scope calls *require* the prefix and fail without it (often silently, or with a misleading error that points nowhere near the real cause); prefixing everywhere costs nothing, makes every call site unambiguous about where the class lives, and means code keeps working when it is copied into another scope's context (flows, fix scripts, background scripts). This includes the platform's own baseline helpers — see Global helpers need the `global.` prefix.

**Server-side SI:**
- One SI per target table
- Named `[PREFIX][TargetTable]Service` e.g. `SNIncidentService`

**AJAX SI:**
- Named `[PREFIX][TargetTable]ServiceAjax` e.g. `SNIncidentServiceAjax`
- Extends `AbstractAjaxProcessor` — written `Object.extendsObject(global.AbstractAjaxProcessor, { … })` in a scoped app; it is a global Script Include like the rest of the global helpers
- No `initialize()` method
- Thin wrapper only — the standard call chain is **Client Script → AJAX (client-callable) SI → non-client-callable server SI**. The AJAX class reads/validates parameters and delegates; all real logic lives in the server SI where BRs, jobs, flows, and tests can also call it
- **Trivial-lookup exception:** tiny, logic-free reads that a Client Script cannot do itself (e.g. returning a system property value) may live directly in the AJAX SI — but the moment there is actual logic, it routes through the server SI
- Returns JSON, not plain strings
- Always coerce parameters at the boundary: `var value = String(this.getParameter('sysparm_value'));` — and name every GlideAjax parameter with the `sysparm_` prefix

### Global helpers need the `global.` prefix

**Any baseline helper that is a global-scope Script Include must be called as `global.Name` from scoped code — `GlideRecordUtil` included.** A large part of what looks like "the platform API" is actually shipped as Script Include records in the Global application: `GlideRecordUtil`, `ArrayUtil`, `JSUtil`, `TableUtils`, `GSLog`, `GlideQuery` (with `Stream` and `Optional`), `DurationCalculator`, `AbstractAjaxProcessor`, and many more. Because they sit next to `GlideRecord` and `gs` in every tutorial they read as built-ins, but the scope engine treats them exactly like a custom SI in another scope: reachable only through the `global.` namespace.

```javascript
// Scoped Script Include / Business Rule / Fix Script — all of these need the prefix
var util = new global.GlideRecordUtil();
var arr = new global.ArrayUtil();
var log = new global.GSLog('x_acme.import', 'AcmeImportService');
if (global.JSUtil.notNil(value)) { … }

// Platform classes are NOT Script Includes and take no prefix
var gr = new GlideRecord('incident');
var now = new GlideDateTime();
```

**What goes wrong without it:** saving a script in a non-global application that references an unprefixed global helper (`new GlideRecordUtil()`) is rejected with a server error — the record does not save, and the message rarely says which name caused it. Code that arrives some other way (update set, import) saves but fails at runtime with `GlideRecordUtil is not defined` at the first call. Either way the fix is the prefix, not a workaround.

**How to tell which kind of thing you are calling:**

- If the name appears in **System Definition → Script Includes** with *Application* = Global, it is a Script Include and needs `global.`. If it is not there, it is a platform class and takes no prefix.
- Some platform classes moved into *scoped namespaces* rather than global — `sn_ws.RESTMessageV2`, `sn_ws.SOAPMessageV2`, `sn_fd.FlowAPI`, `sn_sc.CartJS`. Those are still prefixed, just with the namespace the [scoped API reference](https://github.com/ServiceNow/ServiceNowDocs) lists, not `global.`.
- A global SI is only callable from scope if its *Accessible from* is **All application scopes**. Baseline helpers are; a customer-built global SI may not be — fix the SI's setting, never copy the class into your scope.

**Agents:** this is one of the most common ways generated scoped code fails to save. Before returning any server-side script for a scoped app, scan every `new X()` and every `X.method()` where `X` starts with a capital letter and is not `GlideRecord`/`GlideAggregate`/`GlideDateTime`/another documented platform class — if it is a Script Include, it carries a scope prefix.

### Reuse Before You Create

**Before creating any new Script Include or method, check what already exists.** Duplicated logic is the fastest way to rot a codebase: two copies drift, and every future fix lands in only one of them. This rule is directed at human developers and AI agents equally — agents are especially prone to generating a fresh SI for every task.

The check is two-step, in order:

1. **Does a relevant Script Include already exist?** Search by the naming convention first (`[PREFIX][TargetTable]Service` — the table you are working on tells you the expected name), then search SI names and contents for the domain term. If it exists, you are *adding to it*, not creating a sibling.
2. **Does the function/method already exist on it?** Read the existing SI's methods before writing. If the capability exists, call it. If it almost exists, extend or parameterise the existing method rather than writing a near-duplicate beside it. Only when the SI exists but the capability genuinely does not: **add a new method to the existing SI** — do not create a new Script Include for one new function.

Creating a *new* SI is correct only when no SI owns that table/responsibility yet (per the one-SI-per-table rule above).

**Discovery takes judgment, not just the naming convention.** The `[PREFIX][Table]Service` convention is the *first* place to look, not the only one — previous developers or agents may not have followed it. Also search Script Include names, descriptions, and contents for the table name and the business/domain terms, and skim near-miss custom SIs to judge whether the new logic plausibly belongs in one of them. If it is a genuine judgment call which existing SI should own it, confirm with the user (see Agent Ground Rules (skill `glidegrail_foundations`)) rather than guessing.

**Never modify out-of-the-box Script Includes.** Customising a baseline SI breaks upgrade safety and is forbidden. Extending an OOTB SI (class extension) is technically possible and occasionally the right tool, but the default for new logic is a **separate custom SI in your scope** that calls or wraps platform APIs as needed.

**The Constants SI is a singleton — never duplicate it.** The entire purpose of a central constants Script Include is one authoritative home for shared values. If a constants SI exists for the scope, every new constant goes in it. A second constants SI (or constants scattered into other SIs) silently forks the source of truth and defeats `Object.freeze` discipline. Agents: search for an existing constants SI before declaring any new constant container.

## Business Rules

Business Rules execute server-side logic in response to database operations. They are one of the most powerful — and most commonly misused — features on the platform.

### When to Use (and When Not To)

| Need | Use | Don't use |
|---|---|---|
| Set field values before a record is saved | Before BR | After BR (value is already committed) |
| React to a record change — user needs the result reflected immediately | After BR | Async BR (user may see stale state) |
| React to a record change — result is non-urgent (metrics, SLAs, external calls, notifications, logging) | Async BR | After BR (blocks the transaction) |
| Display data to a form before it loads | Display BR + `g_scratchpad` | After BR |
| Complex multi-step automation | Flow Designer | Business Rule |
| Client-side field control (show/hide, mandatory) | UI Policy or Client Script | Business Rule |

**Async BR decision rule:** if the user needs to see the side-effect in the next page render (e.g. a related record shown in a form), use After. If the side-effect can complete seconds later without the user noticing (metrics, SLA calculations, outbound REST, email events), use Async — it returns control to the user faster and won't hold up the transaction.

### Timing and Order

- **Before** — runs before the record is written to the database; use for validation, field defaulting, and field calculation
- **After** — runs after the record is committed; use for side-effects (creating related records, sending events, logging)
- **Async** — runs after the record is committed, on a separate thread; use for work that does not need to complete before the user sees the result (e.g. external callouts, heavy processing)
- **Display** — runs when a form loads (not on list views); use exclusively to populate `g_scratchpad` for client-side consumption; not available in Service Portal

**Execution order within the same timing:** controlled by the `Order` field (default 100). Lower numbers run first. Avoid relying on execution order between independent BRs — if order matters, consolidate into one BR or use events.

### Core Rules

- **Never call `current.update()` inside a before BR** — the record is about to be saved anyway; calling `current.update()` triggers a second save and can cause infinite recursion
- **Keep BRs lean** — delegate all non-trivial logic to a Script Include; the BR itself should be a thin wrapper (condition check + SI call)
- **One BR per concern** — do not pack unrelated logic into a single BR; this makes conditions unmanageable and debugging difficult
- **Always set conditions** — never leave the condition blank (fires on every operation on the table); use both the condition field and a script condition where appropriate
- **Filter by operation** — check only the operations (insert, update, delete, query) the BR actually needs
- **Avoid `current.setWorkflow(false)`** unless you have a specific, documented reason — it suppresses all subsequent BRs, flows, and notifications for that transaction
- **Use `current.operation()` checks** in combination BRs that fire on both insert and update, to differentiate behaviour

### Preventing Recursive / Runaway BRs

- If an after BR updates the same record, it re-triggers before/after BRs on that table — guard by avoiding `current.update()`, or use a recursion flag (`gs.getSession().putClientData()` or a script-scoped variable)
- For bi-directional integrations, filter out updates by the integration user (see the Integrations — General section on loop prevention)
- Never modify `current` inside an **after** BR — changes are silently lost because the record is already committed; if you need to update the same record, use `GlideRecord` with `setWorkflow(false)` and `autoSysFields(false)` and accept the trade-offs

### Naming

Follow the standard: `PREFIX - Description` (e.g. `SN - Set Priority on Create`). Include the timing in the description if it aids clarity (e.g. `SN - Before - Validate Mandatory Fields`).

## Events

`gs.eventQueue()` is an architectural tool, not just a notification trigger. Use it to **decouple**: the Business Rule stays a thin detector ("this happened"), and a Script Action or notification responds asynchronously.

- **Register every event** in the Event Registry before queuing it; name it `prefix.table.action` (e.g. `sn.incident.escalated`)
- **Use events when** the side effect does not need to block the transaction: notifications, kicking off integrations, metrics, downstream record creation
- **Do not use events for** synchronous validation or anything the user must see in the same transaction — that is before/after BR territory
- The record reference *is* the payload — use `parm1`/`parm2` sparingly for context the responder cannot derive from the record
- **Every queued event must have a responder** (notification or Script Action). An event nobody listens to is pure waste — see Operational Hygiene on detecting orphaned events

## Scheduled Jobs

- Clear the `run_as` field unless a specific user context is genuinely required (defaults to the creating user, which is often wrong)
- Verify the job record is actually captured in your update set — `sysauto` records are not always tracked automatically. If missing, force-capture it (**Add to Application File** in a scoped app — via *Actions on selected rows*; a force-to-update-set script/UI action in global scope). The `sys_update_xml` list can only *move* captures that already exist between sets — it cannot create a missing one
- Max ~5 lines of code in the job itself — delegate all logic to a Script Include
- For user-facing scheduled tasks, prefer a **Flow Designer scheduled flow**; use Scheduled Jobs for core application/platform automation

## Logging

Logging discipline matters more than the specific API. Pick the right tier for the environment, attach a useful source to every message, write at the right level, and make every message traceable to the artifact that produced it.

### Which API to use

| Tier | When | Pattern |
|---|---|---|
| 1 — Project logger | An engagement-deployed logger (e.g. `GSLog`) is available on the target instance | `this.log = new global.GSLog('com.prefix.module', this.type); this.log.info(…)` |
| 2 — Platform default | No project logger is deployed — most personal dev instances, fresh customer instances, ServiceNow internal | `gs.info(msg)` / `gs.warn(msg)` / `gs.error(msg)` for permanent logging; `gs.debug(msg)` for trace-level diagnostics that stay in code. The artifact identity travels **in the message** — see below |
| 3 — Temporary debug | Active debugging that gets removed before release | `gs.log(msg, 'recognisable-source')` — search-and-destroy before go-live |

Check the project's knowledge / setup notes for whether a project logger is deployed. If unclear, default to Tier 2 — the scoped `GlideSystem` logging methods are documented platform APIs with proper level support, not a sad fallback.

**VA topic scripts:** `GSLog` is not available inside Virtual Agent topic script nodes. Use the Tier 2 platform methods (`gs.info()` / `gs.warn()` / `gs.error()`) directly.

### Building a Tier 1 Logger (when none exists)

Most instances will **not** have a project logger deployed — that is fine; Tier 2 is the default, not a downgrade. Build a Tier 1 logger only when the project genuinely benefits (long engagement, many artifacts, need for runtime-adjustable verbosity), and **confirm with the user before building it** (see Agent Ground Rules (skill `glidegrail_foundations`)).

If building one, the shape is:

- **One Script Include per scope**, named `[PREFIX]Logger` — a thin wrapper over the platform logging APIs, never a replacement for them
- **Constructor takes the source**: `new x_scope.SNLogger('SNIncidentService')` — the logger injects the source and `[Prefix]` message prefix on every call so call sites stay one line
- **Level methods** `debug()` / `info()` / `warn()` / `error()` delegating to the corresponding `gs.*` methods
- **Level threshold from a system property** (e.g. `x_scope.log.level`, default `info`): the logger checks the property and suppresses calls below the threshold — verbosity becomes a runtime setting instead of a code edit. Property reads are cache-backed, so the check is cheap
- **Optional, rarely needed:** writing to a custom log table — only when syslog genuinely cannot serve (e.g. operator-facing run history). Default is syslog via `gs.*`
- Keep it under ~60 lines. If the logger grows features (formatting engines, transports), it has become a project of its own — stop

### Identify the producing artifact — required, always

Every permanent log line must be traceable to the artifact that produced it. The mechanism differs by tier:

- **Tier 1 (project logger / GSLog):** the source is set once at construction — `new x_scope.SNLogger('SNIncidentService')` — and attached to every call.
- **Tier 2 (`gs.info` / `gs.warn` / `gs.error` / `gs.debug`):** these methods have **no source parameter.** Their additional arguments are `{0}`–`{4}` MessageFormat substitution values, not a source — `gs.info('msg', 'SNIncidentService')` silently discards the second argument unless the message contains `{0}`. The artifact identity therefore lives **in the message body** via the `[Prefix]` convention below. (In scoped apps the platform also attaches scope and script context to the entry automatically.)
- **Tier 3 (`gs.log`):** the legacy API *does* take a source as its second parameter — `gs.log(msg, 'recognisable-source')` — which is exactly what makes temp-debug lines easy to search and destroy.

**The artifact identifier** is the artifact's name as it exists in ServiceNow:

| Artifact | Identifier |
|---|---|
| Script Include | The class name — e.g. `'SNIncidentService'` |
| Business Rule | The BR's full name — e.g. `'SN - Before - Set Priority on Create'` |
| Scheduled Job | The job name |
| Scripted REST API | The resource path or operation name |
| Mail Script | `'mail_script:<name>'` |
| UI Action | The UI Action name |
| Background Script | A descriptive identifier including a date stamp |

### Inline prefix in the message body

Because Tier 2 has no source parameter, prefix every log message body with the artifact name in square brackets — e.g. `[Update Interaction]`, `[SN - Set Priority on Create]`. This keeps messages self-describing when read inline (without the source column) and supports a single `messageLIKE[Prefix Name]` filter in syslog.

- Never use `*` or `***` in the prefix — `*` is the ServiceNow search wildcard character and breaks syslog filtering
- Keep prefixes consistent across all log lines from the same script

### Log levels

| Level | When to use | Tier 2 API |
|---|---|---|
| Error | Critical failures only | `gs.error()` |
| Warning | Unexpected but non-fatal behaviour | `gs.warn()` |
| Info | Valuable, expected behaviour worth recording | `gs.info()` |
| Debug | Step-by-step trace; only emits when scope debug is enabled | `gs.debug()` |

`gs.debug()` is the right home for permanent trace-level diagnostics — it stays in the code but only emits when an admin flips the scope's debug flag, so it costs nothing in production. Don't confuse it with Tier 3 temp debug.

### Message content

Every log message includes: **what happened / when / where / how / who** + record or event correlation. Include record identifiers (number, sys_id) so syslog entries can be traced back to the originating record. No vague messages like `"Error occurred"`. Use parameter substitution where supported — e.g. `gs.info('Updated {0} records in {1}ms', count, elapsed)` — both for readability and to avoid the cost of string concatenation when the level is filtered out.

```javascript
// ✅ GOOD
gs.info('[SNInteractionService] Updating interaction {0}', grInteraction.getValue('number'));
gs.error('[SN - VA Topic Switch] Failed to switch topic: {0}', e);

// ❌ BAD — gs.info() has no source argument; 'SNInteractionService' is a discarded {0} substitution value here
gs.info('Updating interaction: ' + grInteraction.getValue('number'), 'SNInteractionService');

// ❌ BAD — wildcard characters in prefix (* is the syslog search wildcard)
gs.info('*** Update Interaction *** Updating interaction: ' + grInteraction.getValue('number'));

// ❌ BAD — no context
gs.info('Record updated');
```

### Error surfacing

Wrap risky operations (REST calls, GlideRecord operations that may fail ACLs, parse/math operations on untrusted input) in `try/catch` and log the caught error at error level with the exception message and stack where available. Never let exceptions fail silently.

### Before go-live

- Remove all Tier 3 `gs.log()` temp-debug calls
- Remove all `console.log()` calls (these end up in browser console anyway, never in syslog)
- Confirm Tier 1/2 calls are at the right level — not everything at `info`
- Confirm every permanent log call carries the inline `[Prefix]` (and that Tier 1 loggers were constructed with the correct source)

## Error Handling

Logging tells you what happened; error *handling* decides what happens next. The conventions:

### Where to try/catch

- Wrap operations that can fail **for reasons outside your code's control**: REST/SOAP calls, JSON parsing of external input, CRUD that ACLs might block, type coercion of untrusted values
- Do **not** blanket-wrap entire methods — a try/catch around everything hides which operation actually failed and encourages catch-and-ignore
- **Prevent over catch when the failure is predictable.** If you can test the condition cheaply — an API that may be absent (`typeof gel !== 'undefined'`), a value that may be null (`gs.nil(x)`), a record that may not exist (`if (grRef.get(id))`) — guard with that check rather than relying on try/catch to mop it up afterward. A guard states the condition you expect; a catch hides it. Reserve try/catch for failures you genuinely cannot prevent (external calls, parsing untrusted input).
- **An empty catch block is a defect.** Catch in order to *act*: log with context, then recover, return a failure contract, or rethrow. Never swallow silently.

### Return contracts

Pick a failure convention per project and apply it uniformly so callers never guess:

- **Simple lookups** return the value or `null` — caller checks truthiness
- **Operations** return a consistent result object: `{ success: boolean, message: string, data: object|null }`
- Document the contract in the method's JSDoc `@returns` — the next developer (or agent) reads the signature, not the body

### User-facing vs. log-facing

- Users get a friendly, translated message (`gs.addErrorMessage(gs.getMessage('key'))`); logs get the technical detail (exception message, record sys_id, stack where available)
- **Never** expose stack traces, sys_ids, or raw exception text to end users; **never** log-only a failure the user needed to know about

### Throwing and aborting

- Low-level helpers may `throw` when the caller is expected to catch — but every **entry point** (BR, scheduled job, Scripted REST resource, AJAX method) catches everything; an uncaught exception there fails the transaction with a generic error nobody can act on
- To stop a save deliberately in a before BR, use `gs.addErrorMessage()` + `current.setAbortAction(true)` — an *intentional, explained* abort, not an exception escape
- Scripted REST resources map failures to correct HTTP status codes — see Integrations — Scripted REST API (skill `glidegrail_integrations`)

## Operational Hygiene

Review logs and queues regularly throughout development — not just at go-live. Waiting until the end makes root cause analysis much harder.

### Log Review

Check these locations frequently during active development:

| Location | What to look for |
|---|---|
| **System Logs → Errors** | Every entry should be corrected or documented as a known issue |
| **System Logs → Warnings** | Same standard as errors — don't normalize warnings |
| **System Logs → All** (filter: Level is Warning or Error) | Consolidated view; sort by Created desc and add the Created By column |
| **System Diagnostics → Slow Queries** | Queries exceeding 1000ms total execution time — investigate any entries tied to your code |
| **System Logs → Node Log File Browser** | Search for: `Slow evaluate`, `Slow Business Rule`, `Recursive Business Rule`, `Compiler exception`, `Warning - large table limit`, `Extremely large result` |

### Queue Review

| Queue | What to check |
|---|---|
| **System Mailboxes → Outbox / Inbox / Junk** | Stuck emails, bounced deliveries, unprocessed inbound |
| **ECC → Queue** (Queue = output, State = ready) | Records older than ~4 minutes indicate MID Server issue |
| **System Policy → Events → Event Log** | Sort by Processing Duration desc; events >1000ms warrant investigation. Check Processed-is-empty count — a growing backlog indicates the event processor is falling behind |

### Removing Unused Events

If a Business Rule fires `gs.eventQueue()` for an event name that has no active notification or script action listening, every insert/update is logging an event for nothing. On large imports this balloons the event log and wastes processing capacity. Either wire up the listener or remove the `eventQueue` call.

Right-click the Name column on the Events Log and **Group by Name** to quickly see which events have the highest counts, then check whether each one has a responder.

### Pre-Go-Live Review

Before closing out an update set or promoting to production, in addition to the logging cleanup items in the Logging section:

- System Logs error/warning count reviewed for the dev window; each entry either fixed or documented
- Slow Queries log checked for entries attributable to new code
- Event log checked for orphaned events (high count, no processor) from newly added `gs.eventQueue()` calls
- ECC Queue reviewed for stuck records if any MID Server integration was touched
