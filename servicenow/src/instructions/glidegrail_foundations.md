## Agent Ground Rules

These standards exist to remove guesswork. Where ambiguity remains anyway, **confirm with the user instead of guessing** — but only at the decision points below. Asking about everything is as unhelpful as asking about nothing; one consolidated question beats five small ones.

**Confirm before:**

- Creating a **new table**
- Creating a **new Script Include** when an existing custom SI could plausibly own the logic (see Reuse Before You Create (skill `glidegrail_server_scripts`))
- Creating or modifying **ACLs, roles, or anything security-relevant**
- Any **destructive or mass operation** — deletes, `updateMultiple()`/`deleteMultiple()`, data migration
- Creating a **new application scope**, or putting anything in global scope (see Application Scope)
- Creating a **database index** or other instance-wide performance change
- Building project infrastructure such as a **Tier 1 logger** (see Logging (skill `glidegrail_server_scripts`))
- Pushing **code or configuration changes to an instance through API access** — an instance-access MCP server, the Table API, or similar credentials; sub-production only, and see Update Sets (skill `glidegrail_testing_and_release`) for where such writes land
- **Deviating from any rule in this document**

**Do not confirm for:** routine artifacts that follow these standards — adding a method to the correct SI, a Business Rule built per the rules, system properties, messages, UI Policies. Just build them correctly.

## Technical Debt

Agents accrue debt silently — a shortcut here, a skipped test there — and the cost surfaces months later. The directive is the inverse of how an agent defaults: **recognise debt and surface it; never bury it.**

**Stop and confirm before incurring structural debt.** Treat these as Agent Ground Rules confirm-before gates:

- The only way to make something work is to **modify a baseline/OOB record** (Business Rule, Script Include, UI Policy, view) or change a **base/extended table** (e.g. `task`). Surface the trade-off — upgrade risk, blast radius — and let the user decide rather than proceeding (see Do Not Use).
- The clean path is blocked and the only route is a **documented anti-pattern** — a synchronous AJAX call, DOM access, a nested GlideRecord, a dot-walk past three levels, a hardcoded sys_id. Name it as debt, propose the correct approach, and only take the shortcut on explicit acknowledgement.
- A change **leaves a known gap** — missing ATF coverage, an untranslated user-facing string, a `TODO` the requirement implies but time didn't allow.

**When debt is taken on deliberately, leave a marker.** A code comment stating *what* was deferred and *why*, plus a backlog/story reference where the engagement tracks one. Invisible debt is the expensive kind; a flagged shortcut is a decision, an unflagged one is a landmine.

**Do not gold-plate, either.** The opposite failure is manufacturing scope — speculative configurability, abstractions for a second case that does not exist yet, defensive code for inputs that cannot occur. Match effort to the requirement. Flag genuine debt; do not invent work to avoid imagined debt.

## Do Not Use

Consolidated quick-reference of banned or near-banned patterns. Each links back to the section with the full rule and reasoning.

| Never (or almost never) use | Use instead | Section |
|---|---|---|
| `eval()` | Direct code; redesign | Code Readability |
| `getReference()` (any form) | GlideAJAX | GlideAJAX (skill `glidegrail_client_scripts`) |
| Synchronous GlideRecord / GlideAjax client-side | GlideAJAX with callback | Client Scripts (skill `glidegrail_client_scripts`) |
| DOM manipulation (`document.*`, jQuery, `g_form.getElement()`/`getControl()`, `gel()`) in Client Scripts | `g_form` value/state API | Client Scripts (skill `glidegrail_client_scripts`) |
| `getRowCount()` for counting | `GlideAggregate` | GlideRecord (skill `glidegrail_server_scripts`) |
| Nested GlideRecord loops | Hash map / `addJoinQuery()` | GlideRecord (skill `glidegrail_server_scripts`) |
| `forEach` server-side | `map`/`filter`/`reduce`; `while` for `.next()` | General Coding Standards |
| Dot-walking sys_ids | `getValue('field')` | General Coding Standards |
| Collecting `gr.field` / `gr.sys_id` objects into arrays or JSON | `getValue()` / `getUniqueValue()` at the point of collection | GlideRecord (skill `glidegrail_server_scripts`) |
| Nested ternaries | `if/else` | Code Readability |
| `current.update()` in a before BR | Nothing — the save is coming | Business Rules (skill `glidegrail_server_scripts`) |
| `setWorkflow(false)` without documented reason | Let automation run | Business Rules (skill `glidegrail_server_scripts`) |
| `gs.sleep()` | Wait-for-condition (flows); event-driven design | Flow Designer (skill `glidegrail_flows_and_catalog`) |
| `gs.log()` / `console.log()` in permanent code | Tiered logging APIs | Logging (skill `glidegrail_server_scripts`) |
| Hardcoded sys_ids | Properties, queries by attribute | Script Includes (skill `glidegrail_server_scripts`) |
| Hardcoded instance URLs (anywhere) | `glide.servlet.uri` property; instance suffix in notifications | General Coding Standards |
| Renaming a used email template | Leave the name; create new | Notifications (skill `glidegrail_flows_and_catalog`) |
| Workflows (legacy) for new automation | Flow Designer | Flow Designer (skill `glidegrail_flows_and_catalog`) |
| Merging update sets | Batching | Update Sets (skill `glidegrail_testing_and_release`) |
| Backing out update sets | Roll forward with a hotfix set | Update Sets (skill `glidegrail_testing_and_release`) |
| Modifying OOTB Script Includes | New custom SI in your scope | Script Includes (skill `glidegrail_server_scripts`) |
| Unprefixed Script Include calls | `new scope.ClassName()` always | Script Includes (skill `glidegrail_server_scripts`) |
| GlideQuery in new code | GlideRecord | GlideRecord (skill `glidegrail_server_scripts`) |
| `getXML()` in GlideAjax | `getXMLAnswer()` | GlideAJAX (skill `glidegrail_client_scripts`) |
| External data written directly to target tables | Import Set + Transform Map | Import Sets & Transform Maps (skill `glidegrail_integrations`) |
| Copying attachments | Move or reference | Attachments (skill `glidegrail_flows_and_catalog`) |

## Naming Conventions

| Artifact | Convention | Example |
|---|---|---|
| PREFIX | Engagement-specific | `SN` or your client prefix |
| Tables | `snake_case` singular | `my_asset` |
| Fields | `snake_case` | `assigned_group` |
| Script Includes | `PascalCase` | `IncidentService`, `IncidentServiceAjax` |
| Business Rules / Client Scripts | `PREFIX - Description` | `SN - Set Priority on Create` |
| Functions / variables | `camelCase` with type hint | `grIncident`, `membersArr` |
| Glide object variables | Glide-type prefix + table/purpose | `grUser` (GlideRecord/GlideRecordSecure on sys_user), `gaIncident` (GlideAggregate), `gdtStart` (GlideDateTime) |
| Constants | `UPPERCASE_SNAKE` | `MAX_RETRY_COUNT` |
| Widget name | Title Case | `My Task Board` |
| Widget ID | `kebab-case` | `my-task-board` |
| Update sets | `PREFIX - STRY# - Description #00N` | `SN - STRY001 - Incident Form Changes #001` |
| Flow actions / subflows | `PREFIX - Action Name` | `SN - Add Movie to Radarr` |
| Many-to-many (join) tables | `m2m` segment after the scope/`u_` prefix | `u_m2m_group_asset` |
| Data-lookup tables (extend `dl_matcher`) | `dl` segment after the scope/`u_` prefix | `u_dl_assignment` |

> Join and lookup tables earn a role segment so their utilitarian purpose is obvious at a glance: `u_m2m_*` for many-to-many join tables, `u_dl_*` for data-lookup tables (which extend `dl_matcher` to drive Data Lookup & Record Matching). In a scoped app the application scope prefix replaces `u_`; the `m2m` / `dl` segment still applies.

## General Coding Standards

- Use `getUniqueValue()` for the current record's sys_id; `getValue('field')` for reference field sys_ids
- Never dot-walk sys_ids — dot-walking a field returns a `GlideElement` object, not a string value
- Server-side array iteration: prefer `for` / `map` / `filter` / `reduce` / `sort`; `while` for `.next()` loops. Avoid `forEach` server-side — not because it fails, but because you cannot `break` out of it and it invites side-effect loops where `map`/`filter`/`reduce` state intent directly
- Constants Script Include: use `Object.freeze`, `UPPER_CASE` for category keys, `lower_snake_case` for values
- Use `GlideDateTime` server-side; pass Unix ms timestamps to the client
- Use `GlideRecordSecure` for any Script Include callable from the client side
- Widget server scripts must delegate all business logic to Script Includes — no logic directly in the widget
- Wrap single-context scripts (transform map scripts, background scripts, ad-hoc scripts) in a self-executing function `(function() { ... })();` to prevent global scope leakage. Business Rules and Client Scripts are already wrapped by the platform default — keep the default wrapper intact.
- Never hardcode the instance URL — read it from the platform (`gs.getProperty('glide.servlet.uri')` server-side); hardcoded URLs break on every clone and rename
- Prefer `getDisplayValue()` over hardcoded display field names (`gr.cmdb_ci.getDisplayValue()` instead of `gr.cmdb_ci.name`) so code survives dictionary display-field changes.

### Dates, Times & Timezones

- The database stores every datetime in **UTC**. `getValue()` returns the raw UTC value; `getDisplayValue()` returns it in the **session user's timezone and format**. Know which one you are holding at all times — most timezone bugs are one of these used as the other
- Do date math with **GlideDateTime methods** (`addSeconds()`, `addDays...()`, `before()`/`after()`, `compareTo()`) — never with string slicing or manual offset arithmetic
- GlideDateTime exposes explicit **`...UTC` and `...LocalTime` method variants** — pick one deliberately; mixing them silently shifts values by the user's offset
- **Scheduled Jobs and scheduled Flows: always set the Time zone field explicitly.** An unset timezone follows the system default, which rarely matches the business schedule the cron expression was written for — a 07:30 job is meaningless until you say 07:30 *where*
- Client side stays on the existing rule: pass **Unix ms timestamps**, never formatted date strings
- **Match the JavaScript level to the runtime** — use modern JS (`const`/`let`, arrow functions, template literals) only where the engine supports it: UI Builder client scripts, and **scoped server code** (the ES12 engine has been available per application since Tokyo — confirm it is enabled for the app). **Global scope historically ran ES5 (Rhino); since Xanadu, ES12 is also available there for many script types (Script Includes, Business Rules, Fix Scripts) — though not universally (background scripts, for instance, still lack the toggle), so confirm per script rather than assuming.** Anything that must run everywhere sticks to classic ES5 style. The safe baseline when unsure is ES5; never mix styles within one artifact.

## Application Scope

**All new functionality is built in an application scope. Global is the exception, never the default.**

- Scopes are the platform's tracking mechanism for "what was added on top of the system" — everything custom is identifiable, exportable, and upgrade-isolated. Work dumped into the default global application loses all of that.
- A user adding functionality should rarely, if ever, be touching global scope. If something genuinely must live in global (rare — certain platform extension points), create a **dedicated custom application in global scope** so the work is still tracked as a named application. Never add artifacts to the default [Global] application.
- **Cross-scope access:** expose capability deliberately — a documented Script Include API or a Scripted REST endpoint — rather than opening cross-scope table access. Set *Accessible from* consciously at creation (it cannot be changed later on actions/subflows).
- Scoped runtime differences are real: some global-only APIs are unavailable or behave differently in scope. When a script fails in scope but worked globally, check the scoped API documentation before reaching for workarounds. The most common cause is a baseline helper called without its `global.` prefix — see Global helpers need the `global.` prefix (skill `glidegrail_server_scripts`).

## Configurability

A single principle ties together System Properties, the no-hardcoding rule, and scope discipline: **anything that varies by environment, deployment, or operator choice is configuration, not a literal baked into code.** If a value could differ between dev/preprod/prod, or might need changing without a code edit, it does not belong as a hardcoded string.

What this covers in practice:

- **Instance URLs** — read from the platform (`gs.getProperty('glide.servlet.uri')`), never hardcoded; covered in General Coding Standards.
- **Hardcoded sys_ids are a defect.** A sys_id of a specific group, user, or record pasted into a script breaks the moment that record is rebuilt in another environment or the person leaves. Resolve the record by a stable key at runtime, or make the sys_id **configuration** (a system property or a config-table row) so it is set per environment in one place.
- **Endpoints, thresholds, feature toggles, retry counts, batch sizes** — values an operator might tune live in properties (or a config table), not constants in a Script Include.
- **Secrets are never configuration values in `sys_properties`.** Credentials and tokens belong in **Connection & Credential aliases** (the credential store), referenced by integrations — not in a property, not in a script. See Integrations — Security (skill `glidegrail_integrations`).

Route each value to the right mechanism — set-once/instance-wide → **System Property**; per-user → **User Preference**; many instances of the setting → **config table** — using the decision table in System Properties. The environment-specific ones (SSO IdP, MID Server names, external base URLs) must also appear on the promotion checklist so the correct value is set in each environment (see Promotion Discipline (skill `glidegrail_testing_and_release`)).

## Code Readability

Code is read far more often than it is written. Write for the next person on the team.

### JSDoc Headers on Functions

Every Script Include method and every non-trivial standalone function gets a JSDoc-style header. At minimum, describe the purpose, parameters (with types), and return value (with type). Keep headers accurate — an outdated comment is worse than none.

```javascript
/**
 * Add a sys_id to a comma-separated glide_list field value.
 *
 * @param {string} currentValue - existing comma-separated list (may be empty)
 * @param {string} id - sys_id to add if not already present
 * @returns {string} updated comma-separated list
 */
addGlideListElement: function(currentValue, id) { /* ... */ }
```

- **Do not repeat the function name in the description** — it is already on the line below the block. Open with a verb phrase describing what the function does.
- **Use `@returns`, not `@return`.** Both parse, but `@returns` is the canonical name; `@return` is an alias that linters rewrite. ServiceNow's own [snowdoc](https://github.com/ServiceNow/snowdoc) ESLint config runs `jsdoc/check-tag-names` at error level, which flags the alias.
- **Omit `@author` and `@version`.** The platform already records who last touched a record and its version on the record itself; hand-maintained copies in a comment go stale immediately and violate the accuracy rule above.
- Use `@throws {string}` when a method throws rather than returning a failure value, and `@example` for any method whose call shape is not obvious from the signature.

### JSDoc Type Vocabulary

Types in `@param` and `@returns` come from a fixed vocabulary — invented type names are worse than no type, because they read as authoritative:

- **Primitives:** `{string}`, `{number}`, `{boolean}`
- **Structures:** `{Object}`, `{Array}`, `{Array<string>}`, `{Array<Object>}`
- **Platform classes:** the API class name exactly as the platform spells it — `{GlideRecord}`, `{GlideAggregate}`, `{GlideDateTime}`, `{GlideElement}`, `{GlideDuration}`
- **Nullable / optional:** `{string|null}` when the function can return `null`; `[paramName]` in the tag name for an optional parameter

Note that a *field value* read off a record is a `{string}` once extracted with `getValue()`, not a `{GlideElement}` — the type you document is the type the caller actually receives (see GlideElement — Extract Early, Hold Deliberately (skill `glidegrail_server_scripts`)).

For the full set of platform class names that count as valid types, ServiceNow publishes a machine-readable allowlist in snowdoc's [`eslint.config.js`](https://github.com/ServiceNow/snowdoc/blob/main/eslint.config.js) (`SERVICENOW_TYPES`).

### Script Include Class Headers

A per-method header tells you what one method does. It does not tell the next developer — or an agent applying Reuse Before You Create (skill `glidegrail_server_scripts`) — whether their new logic belongs in this class at all. **Every Script Include gets a class-level header above the `Class.create()` line**, carrying a one-sentence summary plus a short "what this owns and when to use it" paragraph:

```javascript
/**
 * @class SNIncidentService
 * @classdesc Server-side business logic for the incident table.
 *
 * Owns reassignment, priority recalculation, and SLA-affecting state changes for
 * incidents. Call this from Business Rules, scheduled jobs, flows, and ATF tests;
 * client code reaches it through SNIncidentServiceAjax rather than directly.
 */
var SNIncidentService = Class.create();
SNIncidentService.prototype = {

    /**
     * @constructor
     * @description Initialise the SNIncidentService class.
     */
    initialize: function() { },

    /* ... methods ... */

    type: 'SNIncidentService'
};
```

- `@classdesc` is the one-sentence summary; the paragraph below it states the class's **responsibility boundary** — what belongs here and what does not. That boundary is what makes the reuse check answerable without reading every method.
- The `type` property closes the class and must match the class name exactly.
- AJAX Script Includes get the same header, minus `@constructor`/`initialize` (which must not be overridden (skill `glidegrail_server_scripts`)), and their paragraph should name the server SI they delegate to.

### `@private` on Internal Helpers

A method that exists only as a helper for other methods in the same Script Include is **private**, and is marked in two places that must agree:

1. An underscore prefix on the name — `_recalculateTotals` (see Function Design)
2. A `@private` tag in its JSDoc header

```javascript
/**
 * Recalculate and write the cost roll-up for one parent record.
 *
 * @private
 * @param {GlideRecord} grParent - parent record, already queried
 * @returns {number} the recalculated total
 */
_recalculateTotals: function(grParent) { /* ... */ }
```

**Write the helper as private by default.** If a method is only meaningful as a step inside another method on the same class, it is private — do not expose it publicly "in case someone needs it." Promote it to a public method only when a real caller outside the class needs it, and give it a non-underscore name at that point.

The platform does not enforce privacy; both markers are documentation. That is exactly why they matter — the prefix is what a reader scanning the class sees, the tag is what tooling and agents parse, and a public-looking method with no external callers invites someone to build on an internal detail. Callers outside the class must never invoke an `_`-prefixed method.

### Meaningful Inline Comments

- Comment the **why**, not the **what** — the code already shows what it does
- Remove stale comments during code review; a wrong comment is a trap
- `// Set i to 0` is noise; `// Walk backwards so deleteRecord() doesn't skip rows` is signal

### Whitespace and Structure

- Use blank lines to separate logical blocks within a function
- Put spaces around operators and after commas
- Group related variable declarations together
- Use the ServiceNow script editor's Format Code button before saving

### Descriptive Variable and Function Names

Variable and function names should make the code self-documenting.

```javascript
// ❌ BAD — cryptic
function del(r, d, s) { /* ... */ }

// ✅ GOOD — intent is clear from the signature
function deleteIfCanceled(grTask, defaultAnswer, stateValue) { /* ... */ }
```

Short loop counters (`i`, `j`) are fine. One- or two-letter names for anything else are not.

### Function Design

- **Single responsibility** — every function does one thing. If the name needs "and" to describe it, split it. This applies inside Script Includes too: many small focused methods beat one method that orchestrates everything inline.
- **Prefer a ternary for simple conditional assignment** — `var label = isVip ? 'Priority' : 'Standard';` reads better than a four-line `if/else` that only assigns. Use `if/else` when branches have side effects or logic; **never nest ternaries** — a nested ternary is always less readable than the `if/else` it replaced.
- **Private helpers start with `_`** — inside a Script Include, a method that exists only as a helper for other methods on the same class is prefixed with an underscore (e.g. `_recalculateTotals`) **and** tagged `@private` in its JSDoc. Write helpers as private by default; promote one to a public, non-underscore name only when a real caller outside the class needs it. See `@private` on Internal Helpers.
- **Nested / inner functions are fine in Script Includes** — a parent method may define small inner helper functions when they are only meaningful to that method. The single-responsibility goal still applies to each inner function; if an inner helper is useful to more than one method, promote it to an `_`-prefixed `@private` method on the class.
- **JSDoc on every method** — the JSDoc Headers on Functions rule above is not optional polish. Agents: generate the header with every method you write; a method without `@param`/`@returns` documentation is incomplete. The class itself gets a class-level header too.

### Cache Repeated Function Results

If a function returns the same value throughout a code block, call it once and store the result. This improves both readability and performance.

```javascript
// ❌ BAD — four identical calls
if (gs.getUserID() == grCurrent.getValue('assigned_to') ||
    gs.getUserID() == grCurrent.getValue('u_coordinator') ||
    gs.getUserID() == grCurrent.getValue('caller_id') ||
    gs.getUserID() == grCurrent.caller_id.manager.toString()) { /* ... */ }

// ✅ GOOD — single call, named intermediates
var currentUserId = gs.getUserID();
var isOwner       = currentUserId == grCurrent.getValue('assigned_to');
var isCoordinator = currentUserId == grCurrent.getValue('u_coordinator');
var isCaller      = currentUserId == grCurrent.getValue('caller_id');
var isCallerMgr   = currentUserId == grCurrent.caller_id.manager.toString();

if (isOwner || isCoordinator || isCaller || isCallerMgr) { /* ... */ }
```

### Return Values from Functions

Functions that perform work should return a value the caller can check — a count, a boolean, an object, or `null`/`false` on failure. This makes error handling possible without reading the function body.

```javascript
/**
 * @returns {boolean} true on successful save, false otherwise
 */
function saveRecord(gr) {
    var sysId = gr.update();
    return !gs.nil(sysId);
}

if (!saveRecord(grCurrent)) {
    gs.addErrorMessage(gs.getMessage('record.save_failed'));
}
```

### Guard Against Undefined Values Before Use

Dot-walking through empty references, reading `vaVars` that may be coerced to `"null"`, or accessing fields that may not exist will produce unpredictable results and warning messages. Check before you use.

```javascript
// ❌ BAD — throws warnings if cmdb_ci or installed_on is empty
var tableName = current.cmdb_ci.installed_on.sys_class_name;

// ✅ GOOD — getElement() officially supports dot-walked paths and returns a guardable element
var classEl = current.getElement('cmdb_ci.installed_on.sys_class_name');
if (classEl && !classEl.nil()) {
    var tableName = classEl.toString();
    // safe to use
} else {
    gs.warn('[MyBR] sys_class_name unavailable for ' + current.getDisplayValue());
}
```

When several fields are needed from the referenced record, call `getRefRecord()` once and check `isValidRecord()` instead of guarding each path. Note that `getValue('field')` exists on **GlideRecord only** — there is no `GlideElement.getValue(field)`, so it cannot be chained onto a dot-walk.

**vaVars gotcha:** null values in `vaVars` can be coerced to the literal string `"null"` — which is *truthy*, so a plain truthy check passes exactly the case being guarded against. Check explicitly: `if (val && val != 'null' && val != 'undefined')`.

### Avoid `eval()`

Never use `eval()`. It opens the door to injection, makes debugging harder (no line numbers in errors), and has no legitimate use case that can't be solved another way.

### Avoid Dynamic JEXL in Jelly `<g:evaluate>`

(Applies to UI Pages, legacy CMS, classic portal — rare in modern builds but called out here for completeness.)

Never embed Jelly variables directly inside `<g:evaluate>` using `${jvar_name}` syntax — this affects the JVM's PermGen memory and can cause outages over time. Instead, set `jelly="true"` on the evaluate tag and reference variables via the `jelly.` prefix.

```xml
<!-- ❌ BAD -->
<g:evaluate>
    var gr = new GlideRecord('incident');
    gr.addQuery('assigned_to', '${jvar_userid}');
</g:evaluate>

<!-- ✅ GOOD -->
<g:evaluate jelly="true">
    var gr = new GlideRecord('incident');
    gr.addQuery('assigned_to', jelly.jvar_userid);
</g:evaluate>
```

## Official API Preference

**Principle: Prefer official ServiceNow APIs over direct property access for writes and semantic checks.**

Official platform methods are the supported, documented contract. Direct property access bypasses the `GlideElement` getter/setter layer and can misbehave on journal, reference, currency, encrypted, and custom-typed fields — silently producing wrong values, malformed audit entries, or upgrade-breaking behaviour. Documented methods are also clearer in intent: `gs.nil(x)` reads as a null check; `x == null || x == ''` reads as a string comparison and obscures what the code is actually testing.

### Apply this rule

| Use this | …instead of this | Why |
|---|---|---|
| `current.setValue('field', value)` | `current.field = value` | `setValue` goes through the field's typed setter — required for correct handling of journals, references, currency, encrypted, and custom field types |
| `current.getValue('field')` | `current.field.toString()`, `current.field + ''` | Returns the underlying string value directly; no coercion games |
| `current.getDisplayValue('field')` | `current.field.getDisplayValue()` *(acceptable)* / manual concatenation | Both are official; `getDisplayValue('field')` is the more direct form |
| `current.field.changes()` *(in Business Rules)* | `current.field != previous.field` | `changes()` is the documented BR API — handles type quirks, only available where `previous` exists (before/after BRs) |
| `gs.nil(value)` | `value == null \|\| value == ''` | Single documented null/empty check; correct for `GlideElement`, `String`, `null`, `undefined`, and empty values |
| `GlideAggregate` | manual `while (gr.next()) { count++ }` / loop summing | Aggregation is computed in the database; no per-row Java object instantiation |
| `gs.getUserID()`, `gs.getUserName()`, `gs.hasRole('admin')` | `new GlideRecord('sys_user').addQuery('sys_id', …)` for the current user | Documented session API; no query overhead; respects impersonation correctly |
| Documented level-aware logging APIs — see Logging (skill `glidegrail_server_scripts`) for the tiered hierarchy | `gs.log()` for permanent code | `gs.log()` has no level and is hard to filter at scale; level-aware APIs are filterable by level and source |

### What this rule does NOT cover

The principle targets writes and semantic checks. The following are explicitly fine and should keep being used:

- **Dot-walking for reads** — `current.assigned_to.email`, `current.cmdb_ci.support_group.name` is officially supported, idiomatic, and the right tool for reading values through a reference chain
- **Direct `GlideElement` comparisons in conditions** — `if (current.state == 6)`, `if (current.priority < 3)` is fine; the `GlideElement` coerces to its value for comparison
- **`gs.getProperty('name', 'default')`** — this is *already* the official API for reading system properties; no change needed
- **Reading sys_id** — keep using `current.getUniqueValue()` (current record) and `current.getValue('reference_field')` (reference field sys_id); never dot-walk a sys_id, as documented in General Coding Standards

### Client-side equivalent

The same principle applies in the browser:

- `g_form.setValue('field', value)`, `g_form.getValue('field')`, `g_form.getDisplayValue('field')` — never reach for the DOM
- This reinforces (and shares enforcement with) the **no DOM manipulation** rule under Client Scripts → Core Rules (skill `glidegrail_client_scripts`), which already bans `document.getElementById()`, jQuery, and direct DOM access

### Why this matters in practice

- **Upgrade safety** — ServiceNow can change the internal representation of a field type between releases; the documented setter/getter is the stable contract
- **Audit and journal correctness** — `current.work_notes = 'x'` and `current.setValue('work_notes', 'x')` do not always produce the same audit entry on journal-input fields
- **Reference-field hygiene** — `current.assigned_to = grUser` (passing a `GlideRecord`) silently coerces in ways that differ from `setValue('assigned_to', grUser.getUniqueValue())` and can break on upgrade
- **Reviewability** — the principle makes intent explicit at the call site, which is the single biggest factor in code-review speed for ServiceNow scripts

## System Properties

Use `sys_properties` for configuration values. Never hardcode values in scripts — use system properties to keep functionality dynamic and flexible.

**Use System Properties when:**
- A setting is configured once and rarely changed (no more than 1–2 times a month)
- There is only one instance of the setting per application install

**Use User Preferences when:**
- A setting is personalized per user
- There is a global default but individual users can override it

**Use an Application Settings table when:**
- Multiple instances of the same setting exist (e.g. per-board configuration)
- Settings are unrelated to user context but need to vary per object/record
- The number of settings or their values cannot be determined upfront

> ❌ Do not use `sys_properties` if values are dynamic, per-object, or vary across multiple app instances — use a dedicated configuration table instead.
