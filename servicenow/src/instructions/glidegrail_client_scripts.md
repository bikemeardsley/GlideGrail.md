## Client Scripts

Client Scripts run in the user's browser and control the form experience. They are the primary mechanism for client-side logic that goes beyond what UI Policies can handle declaratively.

### Types and When to Use

| Type | Fires when | Use for |
|---|---|---|
| **onLoad** | Form loads | Setting initial field states, populating dynamic defaults, configuring the form based on server data (via `g_scratchpad` from a Display BR) |
| **onChange** | A specific field value changes | Reacting to user input — fetching related data (via GlideAJAX), showing/hiding sections, setting dependent field values |
| **onSubmit** | User clicks Save / Update / Submit | Final validation before the record is saved — return `false` to cancel the save |
| **onCellEdit** | Inline list editing | Validating or reacting to changes made directly on a list view |

### Core Rules

- **No synchronous server calls** — never use `getReference()` or `GlideRecord` without a callback; these block the browser thread and degrade the user experience. Use **GlideAJAX** with `getXMLAnswer()` for all server-side data retrieval
- **Max 1 GlideAJAX call per Client Script** — if you need multiple pieces of server-side data, consolidate into a single AJAX SI that returns everything in one JSON response
- **Wrap in an IIFE** when variable scoping is a concern — prevents naming collisions with other Client Scripts on the same form:
  ```javascript
  (function() {
      // your code here
  })();
  ```
- **Prefer UI Policies** for simple show/hide, mandatory, and read-only control — only use a Client Script when scripting logic is required
- **Avoid `g_form.getReference()`** — it is either synchronous (very bad) or callback-based but still less efficient than GlideAJAX; GlideAJAX is always preferred
- **No DOM manipulation** — do not use `document.getElementById()`, `jQuery`, or direct DOM access; use the `g_form` API exclusively. **"The g_form API" means its value/state methods** — `g_form.getElement()` and `g_form.getControl()` return DOM nodes and are part of the ban, as is the legacy `gel()` shorthand. Direct DOM manipulation breaks on form redesigns, is not supported in Service Portal or workspaces, and can be overwritten by the platform at any time

### Service Portal Considerations

- `g_scratchpad` (from Display BRs) is **not available** in Service Portal — use GlideAJAX or widget server scripts instead
- `onCellEdit` Client Scripts do not apply in Service Portal
- Test all Client Scripts in both the standard UI and Service Portal if both are in use

### Performance

- Client Scripts run on every form load/change for their table — keep them fast
- If an onChange script calls GlideAJAX, consider debouncing or guarding against rapid consecutive changes (e.g. check if the value actually changed before making the call)
- **UI Type: default to All (Desktop + Mobile)** — always create Client Scripts with UI Type = All unless the logic is genuinely desktop-only (e.g. DOM-adjacent behaviour that mobile does not render). A script left on Desktop-only silently does nothing for mobile users, and the resulting "validation works on my machine" bugs are expensive to trace. Restricting to one UI type is the documented exception, not the default.

### Naming

Follow the standard: `PREFIX - Description` (e.g. `SN - onChange - Set Category from Assignment Group`). Including the type in the name makes the Client Script list easier to scan.

## GlideForm

- Client-side only — always accessed via the global `g_form` object
- Never use `g_form` in UI Policies — use a Client Script if scripting is required

### setValue on Reference Fields

When setting a reference field with `g_form.setValue()`, **always pass the display value as the third argument**. Omitting it forces a synchronous AJAX round-trip to the server to fetch the display value, blocking the browser.

```javascript
// ❌ BAD — synchronous server call to fetch display value
g_form.setValue('assigned_to', userSysId);

// ✅ GOOD — no server call needed
g_form.setValue('assigned_to', userSysId, userDisplayName);
```

When the display value isn't known client-side, retrieve both via a single GlideAJAX call and set them together in the callback.

### setVisible() vs. setDisplay()

Both hide a field client-side, but they differ in what happens to the space it occupied:

- `g_form.setDisplay(field, false)` removes the field **and collapses** the empty space — the rest of the form closes up. This is the usual choice.
- `g_form.setVisible(field, false)` hides the field but **leaves the blank gap** where it was. Use it only when you deliberately want the layout position preserved.

Hiding a field with either method does **not** clear its value — see the gotcha under UI Policies.

## GlideAJAX

**Choose the right pattern by trigger:**

| Trigger | Preferred approach |
|---|---|
| `onChange` (field change) | GlideAJAX |
| `onLoad` (before record loads) | Display Business Rule + `g_scratchpad` (not available in Service Portal) |
| After save | Business Rule or Flow |

**Avoid:**
- `getReference()` with callback — avoid; GlideAJAX answers the same question with a leaner payload
- Client-side GlideRecord with callback — avoid, for the same reason
- `getReference()` without callback — **never** (synchronous, blocks the browser)
- Client-side GlideRecord without callback — **never** (synchronous, blocks the browser)

**Implementation rules:**
- Client side: always use `getXMLAnswer()` + `JSON.parse()` to handle the response — **never `getXML()`**, which is the older pattern that returns the full XML response document and forces manual DOM walking for the same answer
- Max 1 AJAX call per client script
- For Service Catalog, always use GlideAJAX — the item form is not backed by a record before submission, so Display BRs / `g_scratchpad` cannot supply data

## UI Policies

- **Prefer UI Policies over Client Scripts** for controlling field visibility, mandatory state, and read-only state
- If scripting is required, use a **Client Script** instead of a UI Policy — **except** for simple date/time validations (see below)
- Use a single UI Policy for initialization
- Bundle multiple field actions into a single UI Policy where possible
- Mandatory fields **cannot** be hidden
- Mandatory fields **cannot** be made read-only

> **Hiding a field does not clear its value.** A value entered while a field was visible stays in the field when a UI Policy (or `g_form.setDisplay` / `setVisible`) later hides it — it is still submitted, still written to the database, and can still trigger Business Rules and be read by scripts. If hiding must also clear, clear the value explicitly. And because UI Policies are client-side only, a value that must *never* be set under a condition is enforced with a Data Policy or Business Rule (see UI Policy vs. Data Policy below), not by hiding the field.

**Date/Time validation exception:**
Simple date/time validations in record producers or catalog items may use a UI Policy with a scripted message, because handling timezone and user format correctly in a Client Script is complex. Acceptable validations:
- Date/time is before or after another date/time
- Date/time is N days from now
- Date/time is older than N hours

**Catalog UI Policies:**
- Set the *When to apply* checkboxes correctly — determine whether the policy should run on the catalog item, the target record, or both

### UI Policy vs. Data Policy

UI Policies act **client-side only** — they shape the form and nothing else. Records arriving through imports, REST/Table API, flows, or scripts never see them. When the rule is about **data integrity** (a field that must always be present, or must never change past a state), use a **Data Policy**: it enforces mandatory/read-only server-side on every write path, and can additionally be pushed to forms with *Use as UI Policy on client*.

Rule of thumb: cosmetics and UX → UI Policy; integrity → Data Policy (optionally surfaced on the form as well). Never hand-maintain the same rule as both — that is two records to drift apart.

## UI Actions

UI Actions put buttons, links, and context-menu entries on forms and lists. They are glue, not a home for logic.

**Core rules:**

- **Keep them thin** — a UI Action body is a condition check plus a Script Include call (server) or a `g_form` interaction plus submit (client). Business logic lives in the SI, exactly as for Business Rules
- **Always set the Condition field** — an unconditioned action appears everywhere the table does, including places it makes no sense
- **Set `Action name`** (`lower_snake_case`, e.g. `sn_request_approval`) on any action submitted programmatically — it is the stable handle; the label is for humans and may be reworded
- **Set the Insert / Update checkboxes deliberately** — the wrong combination shows save-style actions on records that do not exist yet, or hides them after first save
- **No hardcoded redirect URLs** — use `action.setRedirectURL(current)` / `action.setReturnURL()`; hardcoded paths break across UIs and instances

### Classic forms — client + server in one action

When an action needs client-side validation *and* server-side work, use one UI Action with *Client* checked. On classic forms, `g_form` is a page **global** and the server portion is triggered with `gsftSubmit`:

```javascript
// Onclick: validateAndSubmit()  — g_form is a global here
function validateAndSubmit() {
    if (!g_form.getValue('assignment_group')) {
        g_form.addErrorMessage(getMessage('prefix.task.group_required'));
        return false;
    }
    gsftSubmit(null, g_form.getFormElement(), 'sn_request_approval'); // Action name, not the label
}

// Server block in the same UI Action — runs only on the submit above
if (typeof window == 'undefined')
    new x_scope.SNTaskService().requestApproval(current);
```

### The same action in a Workspace

A UI Action can run on classic forms, in Configurable / Agent Workspace, or both — but the two surfaces execute the **client** portion on completely different frameworks. A UI Action built for a classic form does **not** automatically work in a workspace, and its client script almost always has to be rewritten.

**Enabling it:** the action must be marked **Client**, and surfaced via **Workspace Form Button** / **Workspace Form Menu** (plus **Format for Configurable Workspace**). The client logic goes in the **Workspace Client Script** field — a different field from the classic Script field. (A Declarative / UX Form Action is the alternative when you want the button defined in UI Builder rather than on the UI Action record — see UI Builder (skill `glidegrail_portal_and_ui_builder`).)

**What differs, concretely:**

| | Classic form | Workspace |
|---|---|---|
| `g_form` | page global | **passed in**: `function onClick(g_form) { … }` |
| Trigger the server portion | `gsftSubmit(null, g_form.getFormElement(), 'action_name')` | `g_form.submit('action_name')` — **returns a Promise** |
| Modal / prompt | `GlideModal` / form dialogs | `g_modal.confirm` / `g_modal.showFields` / `g_modal.showFrame` (Promise- or callback-based) |
| In-app navigation | `action.setRedirectURL()` (server) | `g_aw.openRecord(table, sysId, params)` (client) |
| DOM | reachable (but banned — see Client Scripts) | not available at all |

```javascript
// Workspace Client Script field (referenced from the Onclick field)
function onClick(g_form) {              // g_form is an argument, not a global
    g_modal.showFields({               // Promise-based prompt — replaces GlideModal
        title: getMessage('Provide a reason'),
        fields: [{ type: 'textarea', name: 'work_notes', label: getMessage('Reason'), mandatory: true }],
        size: 'lg'
    }).then(function(fieldValues) {
        g_form.setValue('work_notes', fieldValues.updatedFields[0].value);

        var result = g_form.submit('sn_request_approval'); // runs the server block below
        if (!result) return;                                // falsy if the submit was blocked
        result.then(function() {                            // server work is done — now navigate
            g_aw.openRecord('change_request', -1, { sysparm_parent_sys_id: g_form.getUniqueValue() });
        });
    });
}

// Script field — server portion: SAME typeof guard and SAME Script Include as the classic action
if (typeof window == 'undefined')
    new x_scope.SNTaskService().requestApproval(current);
```

**Make the server portion surface-agnostic.** The `typeof window == 'undefined'` block calls the same Script Include no matter where the click came from — `new x_scope.SNTaskService().requestApproval(current)` behaves identically whether triggered by `gsftSubmit` or `g_form.submit`. Only the thin client wrapper changes per surface. **Never fork the real server logic** between a classic action and a workspace action; if both surfaces are in scope, that is one server implementation and two ~5-line client wrappers.

**Workspace client APIs worth knowing** (full surface lives in SN Docs — verify for your release):

- `g_form.submit('action_name')` — runs the named action's server portion; **returns a Promise**, so chain post-server work (navigation, refresh) in `.then()`. A falsy return means the submit was blocked
- `g_form.save()` — persists the record **without** invoking a named action
- `g_modal.showFields({ fields }).then(v => v.updatedFields[i].value)` — prompt for field values; `g_modal.confirm(...)` for yes/no; `g_modal.showFrame({ url })` to host a UI page in a modal (reusing classic UI pages this way is awkward — prefer native fields)
- `g_aw.openRecord(table, sysId, params)` and the other `g_aw` navigation helpers
- `getMessage('key')` for i18n — same as classic

> **Not to be confused with** the standalone **Workspace Client Scripts** artifact — onLoad / onChange / onSubmit logic for workspace forms, the workspace analogue of classic Client Scripts. It uses the same passed-in-`g_form` model and follows the Client Scripts rules; its event API is in SN Docs. The above is specifically the client script *attached to a UI Action*.

**Naming:** the label is what users see — Title Case, verb-first (`Request Approval`). The internal `Action name` follows `prefix_description`.

## Messages & i18n

- All user-facing messages must be translate-ready via `sys_ui_message`
- Skip for: log messages, troubleshooting output, integration payloads

**Key format:** `prefix.subcategory.description`
- All lowercase
- `_` to join words within a segment
- `.` as subcategory separator
- Prefixed with engagement PREFIX
- Abstract-to-specific ordering

> Example: `prefix.incident.incident_created`

**By context:**

| Context | How to use |
|---|---|
| Server-side | `gs.getMessage('key')` |
| Client Script | Populate the *Messages* field on the script record + `getMessage('key')` in code; async fallback if Messages field unavailable |
| Widget | `gs.getMessage()` in server script; `{{key}}` in HTML for static text |
