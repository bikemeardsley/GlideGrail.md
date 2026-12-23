## Service Portal — Widgets

Widget development requires clear file organisation and separation of concerns across four script areas.

**Widget file structure:**
Each widget has its own folder containing 4 files:

| File | Purpose |
|---|---|
| `*.client.js` | AngularJS controller — client-side logic |
| `*.server.js` | Server script — initial data load only |
| `*.scss` | Widget-scoped styles |
| `*.html` | HTML template |

**Client script rules:**
- Wrap all controller code in a function with proper JSDoc documentation (description, widget name, widget ID, author)
- Use `var c = this;` as the controller alias inside the function
- Inject only the dependencies you actually use (`$scope`, `$timeout`, `$rootScope`, services, etc.)

**Server script rules:**
- The server script runs once for the **initial render** (load the widget's starting data there) and again on every `c.server.get()` / `c.server.update()` round trip — branch on `input`: `if (input) { /* handle the interaction */ } else { /* initial load */ }`, and keep the branches disjoint
- Set data on the `data` object to transfer it to the client script
- All business logic must be delegated to Script Includes — the server script is for data retrieval, dispatch, and transfer only

## Service Portal — AngularJS Providers

Directives, services, and factories are all considered **Angular providers** in ServiceNow Service Portal.

**Bundling:**
- Angular providers are compiled and bundled into a single dependencies file (e.g. via a Gulp build process)
- Output convention: `x_[scope]_[appscope].appNameModule.js`
- Module name: `appNameModule`
- All providers are declared and wrapped under the app module

**External / 3rd-party dependencies:**
- Store in a dedicated `dependencies` folder
- HTML and CSS for external components must be added manually in ServiceNow
- JavaScript is bundled into the dependency file
- CSS can also be included in the master widget or a parent container

**HTML templates:**
- Can be embedded inline or stored as separate files
- Linked inside the Angular provider declaration and added manually in ServiceNow
- Generic templates go in a shared `template` folder; directive-specific templates stay in the directive folder

**Directives:**
- Use `link` instead of `controller` in directive declarations — `link` runs after the DOM is compiled and gives direct access to the element, attributes, and scope

**Services vs. Factories:**
- Prefer **services** over factories
- Store in a `services` folder
- Services can act as: shared business logic, helper classes, or data repositories for sharing state between widgets in a single-page application

**Public and private methods:**
- Public methods expose usable functionality to other components — name them clearly to convey intent and capability
- Private methods start with `_` (e.g. `_recalculateAvailableData`) — **must not** be called from outside the provider; the underscore is the documented signal (JavaScript does not enforce it — same rule as Function Design (skill `glidegrail_foundations`))

## Service Portal — Server Communication

**Three patterns, in order of preference:**

1. **Widget initial load** (`*.server.js`) — data for the first render is loaded server-side once and transferred via the `data` object. The server script's no-`input` branch *is* the initial load.
2. **Widget round trip** — after load, client interactions go through the widget's own channel: `c.server.get({action: '...', ...})` for a targeted call, or `c.server.update()` to re-run the server script with the current `c.data` as `input`. This is the standard mechanism for post-load server work inside a widget. The server script branches on `input` and delegates to Script Includes; treat everything in `input` as untrusted client input (validate it; `GlideRecordSecure` per the standard rule).
3. **REST** (Table API / Scripted REST) — for Angular services/providers shared across widgets, for data needs that outlive a single widget, or for consumers outside the portal. Not the default *inside* a widget: the round trip above is simpler and carries the widget's server context.

**Round-trip rules:**
- Send an explicit `action` discriminator in `c.server.get()` payloads so the `input` branch is a readable dispatch, not a guess from payload shape
- Never re-run the initial-load work inside the `input` branch
- **One round trip per user interaction** (same spirit as the 1-AJAX-call rule) — consolidate what the interaction needs into a single `get`/`update`
- If the project has an established REST utility service for pattern 3, reuse or extend it — do not write a parallel implementation per widget

## Service Portal — Client-Side State

Where client-side state lives is a decision ladder — reach for the smallest scope that survives long enough:

| State must survive | Mechanism |
|---|---|
| One widget, one page view | Controller state (`c.data`, scope variables) |
| Multiple widgets, same page | Angular service as a data repository (see AngularJS Providers), or `$rootScope` events for notifications |
| Page navigations within the tab | `sessionStorage` — every portal navigation re-bootstraps Angular, so in-memory state dies; this is the legitimate web-storage case |
| Sessions / browser restarts | **User Preferences** (server-side, follows the user across devices and is server-visible) — `localStorage` only for low-value, device-local convenience |
| The server's session (server-set, client-read) | `gs.getSession().putClientData()` — exposed to the widget via its server script; session-scoped, so clear flags when done |

**Web storage rules (`sessionStorage` / `localStorage`):**

- **Never store sensitive data** — web storage is plaintext, readable by any script on the origin, and (for `localStorage`) outlives the session. No PII, no tokens, nothing authorization-shaped. Access decisions are enforced server-side by ACLs, always; client state is UX convenience, never a security boundary
- **Namespace every key** — the whole instance shares one origin, so every portal and widget shares the same storage. Prefix keys: `x_scope.widget-id.key`
- **Key user-specific state by user** — storage survives impersonation switches and shared machines; include the user sys_id (passed from the server script) in the key, or stale state leaks across identities
- **Strings only, so serialise deliberately** — `JSON.stringify` on write; `JSON.parse` inside `try/catch` on read (corrupted or legacy values), and treat a shape mismatch as absence
- **Treat it as a cache, not a source of truth** — users clear storage, private-browsing modes restrict it, and `setItem` can throw (quota, Safari private mode): wrap writes in `try/catch` and always be able to rebuild from the server
- **`localStorage` never expires** — store a written-at timestamp and treat stale entries as absent; remove keys a widget no longer uses
- Do **not** use web storage for same-page widget-to-widget messaging — that is what services and `$rootScope` events are for

## Service Portal — SCSS

Best practices for writing maintainable, flexible CSS in Service Portal themes and widgets. Service Portal's modularity means theme styles and widget styles must be managed carefully to avoid conflicts.

**1. Avoid common widget classes in global CSS:**
- Service Portal is built on Bootstrap — many Bootstrap classes (panels, wells, forms, alerts) will appear in widgets
- Overriding these classes globally will leak into all widgets unless they have explicitly defined styles
- Be especially careful with layout properties: `margin`, `padding`, `position`

**2. Minimise specificity in global CSS:**
- Global CSS (Theme CSS, CSS Includes) should provide reasonable defaults that are easy to override
- Keep selectors **2–3 levels deep** maximum — widget styles are already scoped 2 selectors deep by Service Portal's CSS scoping
- **Never use `!important`** in global styles

**3. Keep global styles to a minimum:**
- The power in Service Portal is in the widgets — keep styles there
- Valid uses for global CSS: overriding Bootstrap defaults where variables aren't available, adding external CSS libraries, providing custom layouts (Flexbox, etc.)
- In all cases, use narrowly defined class selectors unlikely to collide with widgets

**4. Explicitly define vital CSS in widgets:**
- Don't trust the theme to respect your widget's required styles
- If a widget depends on specific styles to function, define them directly in the widget SCSS
- In widget SCSS, using `!important` is acceptable — Service Portal's CSS scoping keeps it isolated to your widget

**5. Avoid hardcoding colours in widgets:**
- Use SCSS variables with the `!default` keyword so the theme can override them
- Example: `$specialColor: #FFF !default;` — this sets a sensible default but allows the Portal SCSS field to override it
- Widget Options can also be used for colour configuration when you want to restrict the allowed values

**6. Avoid using IDs:**
- Widgets can have multiple instances on a page — IDs should appear only once per document, which widgets can't guarantee
- In global CSS, a single ID tips the specificity scale and can override widget styles unintentionally
- Exception: dynamically applied IDs using `ng-attr-id`

## Service Portal — Styling Conventions

A structured approach to CSS class naming combining **prefixed classes** and **BEM** (Block, Element, Modifier) for readable, maintainable markup and styles. Influenced by OOCSS, SMACSS, and BEM.

**General rules:**
- **Never add styling to IDs** — this can break stylesheets in edge cases
- Avoid IDs in HTML altogether — use prefixed classes; for jQuery hooks use `js-` prefixed classes
- Avoid CSS `float` and `table` for layout — use **Flexbox** instead
- CSS Grid is fully supported by all current platform-supported browsers (the old-IE-era restriction no longer applies); Flexbox remains the house default for consistency with existing widget code, and Grid is acceptable for genuinely two-dimensional layouts — pick one approach per widget and stay with it
- Separate structure from skin — especially for layouts; components may combine both when practical
- Recognise and codify repeating patterns (DRY) — use variables for recurring values
- Do not mirror DOM structure in SCSS nesting
- Use SCSS mixins for vendor prefixing

**Convention 1 — Class prefixes:**

| Prefix | Use | Examples |
|---|---|---|
| `l-` | Layouts — define structure; reusable containers | `.l-list`, `.l-list__item`, `.l-horizontal-layout` |
| `c-` | Components — concrete, implementation-specific UI pieces | `.c-button`, `.c-card`, `.c-card__header` |
| `u-` | Utilities — reusable single-purpose helpers; not bound to any specific UI | `.u-transparent-background`, `.u-no-select`, `.u-margin-small` |
| `is-` / `has-` | State — temporary, optional, or short-lived styling (replaces BEM state modifiers) | `.is-hidden`, `.is-active`, `.has-items` |
| `_` | Hacks — a class used as a workaround; signals technical debt | `._clear-fix`, `._fix-something` |
| `js-` | Behaviour hooks — JavaScript targets; no styling should be applied to these | `.js-select2-selector`, `.js-draggable` |

> **Important:** For state styling, always use `is-` / `has-` prefixes, **not** BEM modifiers. Write `c-card is-disabled`, not `c-card c-card--disabled`.

**Convention 2 — BEM for components and layouts:**
- **(B)lock** — a reusable component, prefixed with `l-` or `c-`
- **(E)lement** — a child part of a block, connected by double underscore (`__`)
- **(M)odifier** — a variation of a block or element, connected by double hyphen (`--`); used for appearance variants, **not** state
- Keep element names flat — if a card header contains a subtitle, name it `.c-card__subtitle`, **not** `.c-card__header__subtitle`
- Always include both the block class and the modifier class in the HTML (e.g. `class="l-list l-list--horizontal"`)
- Modifiers are not always needed — for single-purpose styles that apply across contexts, use utility classes (`u-`) instead (e.g. directional margins, borders, text centering, font adjustments)

> **ServiceNow limitation:** ServiceNow uses an older SCSS version that does not support the standard `&__element` / `&--modifier` BEM nesting syntax. Write selectors flat instead.

**Convention 3 — SCSS variables (theming):**
- Use the `!default` postfix on every variable declaration — this allows portal themes to override values
- Separate **definitions** (colour values, spacing values) from **usage** (which element uses which variable)
- This separation enables three things: theming a whole application via a single set of variables, tweaking theme colours without touching individual elements, and changing one element's colour without redefining a shared colour variable

**Applying to existing projects:**
- Refactor gradually — when a story touches markup or styling, convert that part to follow these conventions
- For larger refactors that aren't story-driven, get product owner approval first

## Service Portal — Accessibility (WCAG)

All Service Portal pages must be usable by screen readers and navigable by keyboard. WCAG (Web Content Accessibility Guidelines) is organised around four themes: Perceivability, Operability, Understandability, and Robustness.

**Perceivability:**
- Provide text alternatives for all non-text content — images, icons, and media cannot be interpreted by screen readers
- Buttons with icons must have `aria-label` attributes (e.g. `aria-label="Close"`)
- Provide text alternatives for text rendered as images
- HTML source order matters — assistive tools follow DOM order, not visual order; don't rely on CSS to reorder content
- Maintain sufficient colour contrast ratios

**Operability (keyboard accessibility):**
- Support full keyboard navigation — many assistive devices register as keyboards
- Use `tabindex` to define a logical tab order and make the correct elements focusable
- Actions must be triggered by both click **and** keyboard (e.g. Space/Enter on a focused item)
- Maintain a visible focus indicator — never hide `:focus` styles with CSS
- Tab order should follow a logical reading flow — no jumping between distant sections
- Notifications and messages must remain visible long enough for users to read them; timing should be adjustable or disableable
- Use proper semantic HTML tags for meaning — if a block has a title, use a heading element so assistive tools associate the content with that heading

**Understandability:**
- Use simple, clear language; limit abbreviations
- Provide definitions for technical terms — either inline or via links
- Ensure consistency — the same action should produce the same result across different parts of the application
- Context changes should be user-initiated, or there should be a setting to disable automatic context changes

**Recoverability / Error prevention:**
- Help users avoid mistakes and fix them when they occur
- Provide clear labels on input validation errors
- Submissions should be either reversible, checked with warnings so users can correct issues, or confirmed by the user with an option to edit before final submission

**Robustness:**
- Write valid, logically nested HTML — don't rely on CSS fixes for structural issues; tools (current and future) need to parse the markup
- Use `name`, `role`, `aria-label`, and `aria-labelledby` attributes to help tools identify and describe elements
- Use `role="status"` for success messages and `role="alert"` for warnings — reserve `alert` for genuinely important notifications only

## Service Portal — Moment.js i18n

By default, Moment.js is loaded into Service Portal but ServiceNow's translation system does not automatically translate Moment's formatted date output (e.g. humanised durations like "3 days" won't appear as "3 dagen" for Dutch users).

**Setup steps:**

1. Create a **widget dependency** record (e.g. named `moment languages`)
2. Add **JS Includes** for each locale you need — language files are available from the Moment.js locale repository
3. Add the widget dependency to any widget that needs translated date output
4. In the widget client script, set the locale:
   - `moment.locale('nl')` — set a specific locale
   - `moment.locale(g_lang)` — set the locale to match the user's ServiceNow language preference (falls back gracefully if the locale file isn't included)

## UI Builder (Next Experience)

Reference knowledge for working with UI Builder / Next Experience Framework. The MCP does not write directly to `sys_ux_*` tables, but this section covers key patterns useful for advising on UI Builder implementations.

### Tab Set Translations

Tab headings in a tab set component are stored as `translated_text` on `sys_ux_app_route` records. To translate them:

1. In UI Builder, click the tab set component → pencil icon → copy the **Component ID**
2. Navigate to `sys_ux_app_route.list` in the platform
3. Filter by `parent_macroponent_composition_element_id = <Component ID>`
4. Open each route record and add translations to the `Name` field (type `translated_text`) by switching the instance language

> The long way: Menu > Developer > Open page definition → `sys_ux_macroponent` → Parent Screens related list → Screen Collection record → `sys_ux_screen_type` → UX App Routes related list → open the `sys_ux_app_route` record.

### Navigation Header Buttons

Header buttons in a workspace experience are configured via the `chrome_header` UX Page Property on the UX Application record.

**Path:** Now Experience Framework > Experiences > [your experience] > UX Page Properties tab > `chrome_header`

Add a JSON object to the `primaryItems` or `secondaryItems` array in the value field:

```json
{
  "label": {
    "translatable": true,
    "message": "Button label text"
  },
  "type": "navigation",
  "primaryDisplay": "label",
  "value": {
    "opensWindow": "false",
    "value": {
      "href": "your-destination-url"
    }
  }
}
```

### Auto-Refreshing Lists

Auto-refresh is not native ServiceNow functionality but can be implemented in UI Builder using a client state parameter + client script + event.

**Pattern:**
1. Add a **client state parameter** (e.g. `listRefreshTime`, type String) with an initial value — without an initial value the first refresh won't trigger
2. Link the list component's **Refresh requested** property to `@state.listRefreshTime`
3. Add a **page client script** using `setTimeout` to update the state parameter after the desired interval
4. On the list component's **Events** tab, add the client script as a handler for `Data Fetch Succeeded`

> **Agent Workspace compatibility:** Pass an object (not a string) to `setState` — passing a string does not work in Agent Workspace.

> **Tip:** The refresh interval can be driven by a system property rather than hardcoded. Multiple lists sharing the same client state parameter will refresh simultaneously.

### Workspace Form Actions

UI actions in a Configurable Workspace record's action bar are managed via the `sys_ux_form_action` table (navigate via "UX Form Actions" in the filter navigator).

Key fields on a `sys_ux_form_action` record:

| Field | Purpose |
|---|---|
| Name | Display name of the action |
| Action Type | `UI Action` (references `sys_ui_action`) or `Declarative Action` |
| Table | The table whose record view shows this action |
| Active | Enables/disables the action |
| Description | Documents the action's purpose |

### Page Variants & Audiences

A **page variant** is a version of a page at the same URL targeting a different audience via user criteria (e.g. agents see one layout, managers see another).

**Creating a variant:** UI Builder > open experience > open page > Menu > Create variant (or + Create next to Variants).

**Assigning an audience:** Three-dot menu next to the variant > Edit audiences > + Add > select audience > set order number (lower number = higher priority).

**Troubleshooting audiences not appearing:**
- Check `sys_ux_applicability` to verify audience records were created
- Check `sys_ux_applicability_m2m_list` to verify audiences are linked to the correct modules/lists — the UI Builder flow sometimes fails to create these backend records
