## Tables, Fields & Choices

Naming is covered in Naming Conventions (skill `glidegrail_foundations`); this section covers how the columns themselves behave once created. These are platform mechanics that directly shape design decisions — and that generated code routinely gets wrong.

### Choice & State Fields

- **A State field stores its *value*, not its label.** On Task-derived tables State is an integer; the dropdown text is the display label. Code and queries operate on the value (`current.state == 2`), never the label.
- **Don't repurpose or renumber existing choice values.** Changing what an existing value *means* silently rewrites the meaning of every stored record and every script that tests it. Add new choices with new values instead.
- **Value vs. Sequence are different fields.** The choice *Value* is what gets stored; the *Sequence* only controls dropdown order. Reordering the list does not (and must not) change stored values.
- **State models on Task-based and custom tables follow the active/inactive convention:** values **< 7 are treated as active**, **≥ 7 as inactive**, for compatibility with legacy state-handling code. If you run out of active values below 7, use **negative numbers** rather than crossing the threshold. The mechanism that actually drives close/deactivate behaviour is the **`close_states`** (and `default_close_state`) dictionary attributes consumed by `TaskStateUtil` — set those when extending a state model rather than hardcoding numbers anywhere.
- **Express a custom state model as a frozen-constants Script Include** (per the Constants SI rule in General Coding Standards (skill `glidegrail_foundations`)) so code reads `States.ON_HOLD` instead of the literal `3`. Expose it to the client through a GlideAjax wrapper or a Display Business Rule + `g_scratchpad` (see GlideAJAX (skill `glidegrail_client_scripts`)), not by duplicating the numbers client-side.

> For **open/closed queries**, still filter on the `active` field rather than enumerating state values — that rule lives in GlideRecord (skill `glidegrail_server_scripts`). This subsection governs how you *design* the state/choice model; that one governs how you *query* it.

### Field Value Strategy: Default vs. Calculated vs. Derived

Three different mechanisms put a value in a field. They are not interchangeable, and the most common platform bug here is treating a default as if it were calculated.

| Mechanism | When it runs | Re-evaluated on update? | Use for |
|---|---|---|---|
| **Default value** | On insert, and computed for *display* on the new-record form | **No** — set once, never recomputed | An initial/seed value the user may then change |
| **Calculated value** (dictionary *Calculated* flag) | On every insert **and** update | **Yes** — always overwrites | A value that is always a pure function of this record's other fields |
| **Derived / dot-walked field** (added via Form Layout) | Read live through a reference — not stored at all | Always current; nothing to recompute | Showing a value that lives on a *referenced* record |

- **The default-value trap:** on a *new-record form* the `current` object is mostly empty, so a `javascript:` default that reads `current.some_field` produces a blank — and if the user saves that blank-derived value, it sticks, because the default is **not** re-evaluated on insert once the field holds anything. Defaults are for static or independent initial values, not for deriving from other fields.
- **Prefer a derived (dot-walked) field over a custom field that just copies a referenced value.** If you find yourself scripting a field to mirror `request_item.short_description`, delete the field and add the dot-walked field on the form instead — zero storage, zero sync logic, always current. The cheapest field is the one you never created.
- **Calculated fields run server-side only** and should be set read-only on the client so users don't type into a value the platform will overwrite.

Decision shortcut: *value from a referenced record* → derived/dot-walked (don't create a column); *value computed from this record's own fields, always current* → calculated; *seed value the user can edit* → default.

## Database Views

A Database View joins multiple tables for reporting. Before building one, check whether a **reference field plus dot-walk** already gives you what you need — it almost always does, and it is cheaper. Build a view only when you must report across tables that aren't connected by a usable reference.

When a view is genuinely warranted:

- **Prefix the view name with `dv_`** and let the rest name the joined tables (`dv_incident_problem`).
- **Put the smaller table (fewer rows) on the left/primary** side of the join — it makes the view materially cheaper to build.
- **Coalesce only on indexed fields**, and avoid **SQL reserved words** in the table short-labels used inside the view.
- **Views need their own ACLs.** Access to the underlying tables does **not** carry over — a user with rights to both source tables still can't read the view until you grant it.
- **Views are read-only** — you cannot insert or update through one.
- A Database View over large tables can be **compute-heavy**; treat building one as a confirm-first decision (see Agent Ground Rules (skill `glidegrail_foundations`) / Performance at Scale (skill `glidegrail_server_scripts`)).

## Access Control Lists (ACLs)

ACLs are the primary mechanism for securing data in ServiceNow. **This section deliberately does not restate how ACL evaluation works** — the official docs cover the mechanics and stay current as the platform changes. What follows is the judgment layer: design rules, hardening, and verification.

Three platform facts shape every design decision below. Verify the details in the official docs, but do not design against a different mental model:

1. **Table and field ACLs are both required** — a user must pass the matching table ACL *and* the matching field ACL to touch a field. Failing the table rule denies everything, regardless of field rules.
2. **Multiple matching rules at the same level are OR'd** — passing any one grants access. Adding another ACL on the same object/operation can only *widen* access, never narrow it; to tighten, change the existing rule.
3. **Modern instances are default-deny** — High Security Settings (active on current instances) ships wildcard table ACLs plus `glide.sm.default_mode = deny`, so the absence of a specific rule falls through to the wildcards, not to open access. Never *rely* on fall-through in either direction: every custom table gets explicit ACLs.

### Design Principles

- **Least privilege** — start restrictive and grant access explicitly; do not rely on the absence of deny rules
- **Row-level filtering** — use `before query` Business Rules to restrict which records a user can see; ACLs control table/field access, query BRs control record-level visibility. **Exempt `admin` in the query BR** (`if (gs.hasRole('admin')) return;`) — a query BR that hides rows from administrators turns every support session into a phantom data-loss investigation
- **Field-level ACLs** — use sparingly and only for genuinely sensitive fields (e.g. SSN, salary); they add evaluation overhead on every form load and list render
- **Avoid overly broad roles in ACLs** — granting `itil` access to a custom table means every ITSM agent can read/write it; create custom roles scoped to the application
- **Script conditions in ACLs** — use only when role-based and condition-based rules are insufficient; script conditions are harder to audit and slower to evaluate
- **Test as the target persona** — impersonate a user with the intended role and verify both the happy path (access works) and the negative path (restricted data is hidden). Results as admin prove nothing — admin bypasses ACLs

### Common Patterns

**Standard CRUD ACLs for a custom table:**

| Operation | Typical approach |
|---|---|
| Read | Role-based (e.g. `x_prefix.table.reader`) |
| Create | Stricter role (e.g. `x_prefix.table.editor`) |
| Write | Same as create, or more restrictive; consider field-level ACLs for sensitive fields |
| Delete | Most restrictive — often limited to admin or a dedicated role; many tables should not allow deletes at all |

**Protecting reference fields:**
When a reference field points to a restricted table, the ACL on the referenced table controls whether the user can see the display value. If users need to see the display value but not access the referenced table directly, use a **before** query BR or a display-only field populated server-side.

### ACLs in Scoped Applications

- Scoped apps should define their own roles and ACLs within the app scope
- Cross-scope ACLs (granting access to tables in another scope) require careful planning — prefer exposing data via a Script Include or Scripted REST API rather than opening ACLs across scopes
- When creating ACLs in a scoped app, ensure the ACL record is captured in the correct update set / app scope

### Verifying and Debugging ACLs

- **Debug Security Rules** (System Security → Debugging → Debug Security Rules; equivalently System Diagnostics → Session Debug → Debug Security, or append `&sysparm_debug=security` to the URL) — shows which ACLs were evaluated for the session and which passed or failed
- **Access Analyzer** (newer releases) — evaluates a chosen user's access to tables, records, fields, UI pages, client-callable Script Includes, and REST endpoints, with the evaluation trace. The fastest answer to "why can('t) this user see this?"
- **Impersonation is part of every ACL test** — combine it with the debuggers above
- **Check for same-level rule stacking** — rules at the same specificity are OR'd; a "tightening" ACL added beside a loose one changes nothing

> ⚠️ Elevating to `security_admin` is required to create, modify, or delete ACL rules. Always test ACL changes on a sub-production instance first.

## CMDB

- Enable the **CMDB Health Dashboard** jobs — they are disabled by default. Configure a job for each health KPI you want to track (duplicates, required fields, audits)
- Place **attributes as high as possible** in the CI class hierarchy — don't define the same attribute separately on multiple child classes when a parent class could hold it once
- **Custom CMDB tables** are named starting with `u_cmdb_ci` for easy identification — this is the global-scope convention; CMDB class extension is one of the legitimate global-scope exception cases under Application Scope (skill `glidegrail_foundations`), and classes created inside a scoped app take the scope's `x_` prefix instead
- Use a **tree picker** for Location reference fields — prevents duplicate or misspelled location values
- **Never alter baseline relationship types** (`cmdb_rel_type`) — changes break Discovery and can cause errors
- Use **OOTB CI classes** wherever possible; do not extend directly off `cmdb_ci`

- Do not **recreate OOTB attributes** as custom fields — leverage what exists
- Restrict the Relationship Editor to **suggested relationships** — first ensure every valid relationship type between classes is listed in the Suggested Relationship [`cmdb_rel_type_suggest`] table (maintained via CI Class Manager or Configuration → Suggested Relationships), then enable the restriction so users cannot create invalid relationships *(the enabling property name varies by release — verify on the target instance before scripting it)*
- Assign a **Business Owner** to every Business Application CI
