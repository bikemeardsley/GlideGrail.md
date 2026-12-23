## Flow Designer

- **Use Flow Designer for all new automation** — Workflows are legacy and must not be used for new custom builds
- Do **not** migrate OOTB workflows to Flow Designer yourself — wait for ServiceNow to replace them
- When in doubt about the right approach, consult the project architect

**Design principles:**
- **Single purpose** — each flow should have one clearly defined goal
- **Reusable subflows** — design for reuse from the start; approvals are a classic example
- **Clarity** — flow names and action labels should make purpose obvious without documentation
- Break flows exceeding **~15 actions** into subflows

**Actions & subflows:**
- Set **Accessible From = All application scopes** on actions and subflows unless there is a specific security reason not to — this cannot be changed after creation
- Set **Protection = Read-only** on actions to prevent accidental edits
- Ensure inputs have specific types; mark mandatory inputs as required; use default values for choice inputs
- Only use **End step** in a subflow when it has a parent flow

**Performance:**
- Never use `gs.sleep()` — use **Wait for conditions** instead

- Always set conditions on record triggers — never trigger on all records
- Execute flows in the **background** to release UI threads
- Turn flow **reporting OFF in production** (`com.snc.process_flow.reporting.level` = Off) — enable only on specific flows when needed for debugging

**Error handling:**
- Keep error handling out of the main flow body — use subflows for corrective actions
- **Fail early** — if required inputs are unavailable, don't proceed
- **Suppress subflow errors** to prevent them cascading to the parent flow
- Write short, clear error messages

**Gotchas:**
- Avoid changing a flow's **trigger table** after build — all scripted value references must be manually reconfigured and ServiceNow's error messages are often unhelpful
- When reordering steps, **all scripted values must be updated** to reference the correct step
- For flows that need to run as a **specific user**, trigger via a Scheduled Job with the `run_as` field set — flows can only run as System or the initiating user natively
- Triggering multiple IntegrationHub automation actions in rapid succession can cause failures — add wait actions between them and always include error handling with a manual recovery task

## Notifications

Three-layer structure — never collapse these into one:

1. **Email Layout** — header, footer, and styling only; no complex scripting
2. **Email Template** — reusable body content; no header/footer; **never rename** a template after it has been used
3. **Notification** — trigger conditions, recipients, and any content specific to this notification

**Rules:**
- No hardcoded instance URLs — use the instance suffix only
- Recipients via groups or user fields on the record — not hardcoded specific users
- Always assign a category
- Mail scripts are called via `${mail_script:name}` — spaces in the name will cause the call to silently fail
- Set *Send to event creator* = `FALSE` unless explicitly required

## Service Catalog — Items & Record Producers

### Catalog Item vs. Record Producer

| Use | Artifact |
|---|---|
| User requests a service or product (hardware, software, access) and a fulfillment workflow is needed | **Catalog Item** → creates `sc_req_item` (and parent `sc_request`) |
| User needs to create a record on a specific table directly (e.g. submit an incident, create a change) | **Record Producer** → creates a record on the target table |

Do not use a Catalog Item when a Record Producer would be more direct, and vice versa. If the request needs approval, task generation, or multi-step fulfillment, a Catalog Item is almost always the right choice.

### Variable Design

- **Naming:** `snake_case`, descriptive, prefixed with the engagement prefix if in a shared catalog (e.g. `sn_requested_for`, `sn_business_justification`)
- **Order:** set the `Order` field on every variable to control form layout explicitly — do not rely on creation order
- **Types:** use the most specific variable type available (Reference, Date, Checkbox, Select Box) rather than defaulting to Single Line Text — this gives you free validation and a better user experience
- **Mandatory variables:** mark truly required fields as mandatory on the variable, not via a Catalog Client Script — declarative is always preferred
- **Help text:** populate the `Tooltip` and/or `Help tag` on every variable that is not self-explanatory
- **Default values:** use sparingly and only when a default genuinely represents the most common choice; avoid defaults that users blindly accept without reading

### Variable Sets

- Use **Variable Sets** to group reusable sets of variables that appear on multiple catalog items (e.g. "Requester Details", "Approval Info")
- A variable set is defined once and added to multiple items — changes propagate to all items that use it
- Do not duplicate the same variables across items manually; extract to a Variable Set
- Variable Sets can also contain Catalog Client Scripts and Catalog UI Policies that travel with the set

### Catalog Client Scripts

- Same rules as standard Client Scripts apply (no synchronous calls, max 1 AJAX call, use `g_form`)
- Catalog Client Scripts are scoped to the catalog item or variable set — they do not affect other items
- Set the **Applies on** checkboxes correctly: "Catalog Item" (the request form), "Target record" (the created record), or both
- For Service Catalog, **always use GlideAJAX** for server-side data retrieval — there is no record behind the item form before submission, so Display BRs / `g_scratchpad` cannot supply data

### Catalog UI Policies

- Prefer Catalog UI Policies over Catalog Client Scripts for declarative field control (show/hide, mandatory, read-only)
- Set the **When to apply** checkboxes correctly — Catalog Item view, Target record view, or both
- See the UI Policies (skill `glidegrail_client_scripts`) section for general UI Policy rules

### Order Guides

- Use Order Guides when a user needs to request multiple related items as a single bundle (e.g. new hire onboarding: laptop + software + access)
- Define the **included items** and their ordering; use **Rule Base** or **Script** to control which items appear based on earlier answers
- Keep Order Guides focused — if the guide has more than 5–7 items, consider whether some should be fulfilled automatically rather than individually requested

### Two-Step Checkout

- Enable two-step checkout when users need a summary/review page before final submission
- When two-step checkout is enabled, `onSubmit` Catalog Client Scripts fire on the **first** submit (moving to the review page), not the final checkout — design validation scripts accordingly

### Fulfillment

- Use **Catalog Tasks** or **Flow Designer** for multi-step fulfillment, not Business Rules on `sc_req_item`
- When a Catalog Item creates tasks, define the task template on the item's **Process Engine** or via a fulfillment flow — do not rely on after-insert BRs to generate child tasks
- Map catalog variables to task or target record fields using the variable's **Map to field** attribute where possible; use a Flow or Script Include for complex mappings

## Multi-row Variable Sets (MRVS)

- Access MRVS data via `grRitm.variables[multiRowInternalName]` — returns a multi-row object
- Iterate using `.getRowCount()` and `.getRow(i)`
- Extract individual field values using `String(row[fieldName])`

- MRVS data is available on `sc_req_item` records after submission

## Attachments

- Server-side attachment operations go through **`GlideSysAttachment`** — never raw-write `sys_attachment` records
- **Do not copy attachments — move or reference.** Copying duplicates the stored file: storage doubles and the "same" document forks into two diverging copies. Move the attachment to the target record (`GlideSysAttachment` write to the new `table_name`/`table_sys_id`) when ownership transfers, or keep a reference to the record that owns it when it doesn't
- Attachment visibility follows the **ACLs of the record it is attached to** — attaching a sensitive file to a widely-readable record exposes it
- Respect the instance attachment size/type properties rather than overriding them per-table without cause
- Never store file content as base64 in string fields — that is what attachments are for
