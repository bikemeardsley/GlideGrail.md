## Integrations — General

**Ground rule for anything inbound:** external data lands in an **Import Set and is written to target tables by a Transform Map** — integrations never write directly to target tables. See Import Sets & Transform Maps.

Before building any interface, gather and lock down **requirements and field mappings** before choosing a technical approach. Mappings are typically the most time-consuming part and are rarely dependent on the technology used.

**Pre-build checklist:**
- Understand the external system's capabilities and limitations — misunderstandings about the other side are a common source of rework
- Check with an architect whether an OOTB connector, a ServiceNow Store spoke, or a pre-built solution (e.g. Connector4U for transactional data) already covers the requirement
- Never build what you can buy or configure — check vendor-provided spokes (Microsoft, SAP, Salesforce, etc.) in the ServiceNow Store first

**Know the platform boundaries:**
- ServiceNow is not a data lake and should not be used for high-volume bulk storage — table size affects performance
- Only interface data that will actually be consumed; do not import bulk data because you can
- Platform customisation records (update set content) should only be interfaced via the appropriate ServiceNow APIs (e.g. Catalog API for catalog items)

**Scope and error philosophy:**
- Start with a small functional scope and expand iteratively — do not try to cover every edge case in the first release
- Design for errors from the start: discuss and document what should happen for each class of failure (HTTP 4xx, 5xx, timeouts, malformed payloads)
- Include the minimum non-repudiation elements in every interface (see below)

**Build scoped when possible:**
- ServiceNow recommends building interfaces as scoped applications for portability and reusability
- Evaluate on a case-by-case basis using the scoped vs. global decision criteria for the engagement

### Non-Repudiation

Every interface must provide enough evidence to prove — or disprove — that a message was sent, received, and processed correctly. Without adequate logging, any unrelated error will be blamed on your interface.

**Outbound message logging:**
- Store the exact outbound payload (headers, body, method, endpoint) **before** sending
- On response, store the HTTP status code and response body
- Update a state field or status indicator on the source record based on the response

**Inbound message logging:**
- Store inbound messages as intact as possible **before** any processing begins — if processing fails, you still have the raw message
- Maintain control over the response you return to the caller

**Error handling and reporting:**
- Capture and classify errors at every stage (send, receive, transform, process)
- Provide reporting or a dashboard view of interfacing errors
- Where possible, automate remediation or offer retries to the user
- For mission-critical data, send notifications on failure — but implement throttling to prevent email flooding

### Performance

- Estimate expected message volume (guess high), then **load-test at twice that volume**
- Run processing **asynchronously** wherever possible — outbound messages should almost always be async; scoped apps do not support synchronous outbound REST
- For inbound messages, decide based on load and requirements — transactional records typically need a synchronous response, but bulk data imports should be queued
- Request or send **only the fields that will be used** — e.g. when querying the Table API, select only the needed fields instead of returning all columns
- Clean up log and queue tables on a schedule — tables with hundreds of thousands of records degrade performance and eventually become inaccessible in the UI. Import set tables (they extend `sys_import_set_row`) and OOTB logging tables are auto-cleaned; **custom log/queue tables are not**

### Preventing Loops in Bi-Directional Interfaces

- In any trigger mechanism (Business Rule, Flow, etc.), filter out updates made by the integration user so the interface cannot re-trigger itself
- Alternatively, use a boolean flag field if user-based filtering is not practical
- Audit the instance for non-best-practice configurations (e.g. after-insert Business Rules that update the same record) that could cause double-sends

## Integrations — Scripted REST API

Use Scripted REST APIs when OOTB REST endpoints do not meet requirements — typically when you need custom payloads, aggregated data from multiple tables, or custom business logic during the request.

### REST Conventions

Follow standard HTTP method semantics:

| Method | Purpose | Modifies data? |
|---|---|---|
| GET | Query / retrieve data | No — never modify on GET |
| POST | Create a new record | Yes |
| PUT / PATCH | Update an existing record | Yes |
| DELETE | Remove a record | Yes |

### Versioning

- Always version your API from the start (e.g. `/api/x_prefix/my_api/v1/...`)
- Never introduce breaking changes to a published version — create a new version instead
- Encourage or require consumers to specify a version in the URL; optionally omit a default version to force consumers to be explicit
- New optional parameters may be added to an existing version without creating a new one

### Response Standards

**HTTP status codes — return the correct code for every outcome:**

| Code | Meaning |
|---|---|
| 200 | Request completed successfully |
| 201 | Record created successfully |
| 204 | Record deleted successfully (no body) |
| 4xx | Client error — 400 bad request, 401 unauthorized, 404 not found, etc. |
| 5xx | Server error — problem on the ServiceNow side |

**Error responses:**
- Always return a helpful error message alongside the status code — the consumer should understand the problem without needing to consult your documentation
- Example: for a 404, return `"The specified record does not exist. Ensure a record with the ID of <id> exists in the application."` — not just `"Not found"`
- Use the pre-configured error objects available in the Scripted REST API framework; use the customisable `ServiceError` error object (`setStatus()` / `setMessage()` / `setDetail()`) when the built-in options do not fit

### Testing

- Build automated tests for each resource **as part of development**, not after the fact
- Tests should validate: response codes, response headers, response body content, authentication/authorisation requirements, and that error conditions return useful messages
- Use a REST client that supports repeatable test collections (e.g. Postman)
- Re-run tests after every version change to confirm no regressions

### Documentation

Every Scripted REST API must be documented. At minimum, cover:

1. **Purpose and scope** — what problem the API solves
2. **Endpoints** — organised logically
3. **Parameters** — query params, path params, headers for each endpoint
4. **Responses** — status codes, error messages, and data structures for each endpoint
5. **Code examples** — in at least one language or via Postman collections / Platform API Docs
6. **Links** to related API reference docs or developer tools
7. **Keep documentation up to date** — update it whenever endpoints, parameters, or responses change

## Integrations — Integration Hub & Custom Spokes

Integration Hub is ServiceNow's low-code integration platform. Prefer Integration Hub spokes over legacy scripted approaches (Outbound REST, Scripted REST, `RESTMessageV2`) when a spoke exists or can be extended — spokes offer built-in usage tracking, reusability across multiple flows, and simpler upgrades.

### When to Use What

- **OOTB spoke exists and meets requirements** — use it directly; do not customise the baseline spoke actions
- **OOTB spoke exists but lacks needed actions** — extend via a custom spoke that pairs with it, or clone/create new actions in a new Update Set within the existing spoke's scope
- **No spoke exists for the target system** — build a standalone custom spoke
- **Simple one-off integration or legacy requirement** — legacy approaches (RESTMessageV2, Scripted REST) are acceptable but carry higher maintenance cost

> Legacy web service features such as `RESTMessageV2` do not consume Integration Hub transactions when used outside of Flow Designer.

### Custom Spoke Standards

**Application scoping:**
- One scoped application per spoke — each spoke handles a single integration target
- A spoke is a scoped app containing actions, subflows, flow templates, and supporting files

**Connection and Credential Alias:**
- Always use a **Connection and Credential alias** instead of defining connection details inline — an alias lets you update credentials once without reconfiguring every action
- Create the alias in the scope of the spoke
- Name the alias after the spoke name — do **not** include the word "spoke" in the alias name

**MID Server considerations:**
- A MID Server is required for communication with systems behind a firewall
- Avoid switching execution between the instance and MID Server repeatedly within an action — group instance-side record operations separately from MID Server integration steps
- The MID Server only has access to `sys_id` references from GlideRecord objects — inputs of type "Reference" do not work on a MID Server; pass the needed field values as explicit action inputs instead

### Creating Actions

- Create actions in the spoke they belong to — do not duplicate the same action across multiple spokes
- Set **Accessible from = All application scopes** by default
- Assign a **category** to every action (unless the spoke has only 1–2 actions total)
- Every action must have a **unique name** within its scope
- Actions must be **published**
- After finalising an action, set its properties to **Read-Only** to prevent accidental edits

**Naming actions:**
- Human-readable names, space-separated, each word capitalised (e.g. `Create Incident`, `Look Up User`)
- Prefix with **"Look Up"** if the action searches for objects
- Prefix with **"Get"** if the action retrieves details of a specific object

### Designing Action Steps

A typical action follows this step sequence: Inputs → Input Pre-Processing and Validation → Core Integration Steps → Error/Response Handling → Outputs.

- Delegate pre-processing and error handling to **separate Script Includes** called from Action Designer script steps — do not put complex logic inline
- Eliminate code repetition across actions
- Error handling must validate all outputs of REST steps for null values before further processing
- Provide a **default error message** as a fallback
- Strip null/undefined inputs from the request body before sending

**REST steps:**
- Use binary or multipart REST step types for attachment transfers
- Reference the API version via a **Connection Attribute variable**, not a hardcoded value
- Limit each action to a **single integration call**
- Note: the Resource Path in a REST step is URL-encoded

**JDBC steps:**
- The JDBC step in a regular action has a ~5 MB data limit — suitable for simple CRUD or single-record lookups, not bulk data
- For large datasets, use a **Data Stream action** (supports JDBC); consume via Import Sets using the IntegrationHub Data Stream data source option
- Avoid consuming data stream actions directly in a flow for very large datasets

### Error Handling

- Decouple platform error messages from API error messages — the user-facing message should make sense to a process analyst, not expose raw API internals
- Keep error messages short and self-explanatory
- Document all possible API error codes in the **Action description**

### Script Includes in Spokes

- Spoke Script Includes should **not** be client-callable
- If cross-scope or public access is needed, expose via a Scripted REST API that calls the Script Include
- Create separate Script Includes for utilities vs. error handling

### Inbound Webhooks / Callbacks

Three patterns for receiving events from external systems:

| Pattern | When to use |
|---|---|
| **Webhook** (Scripted REST API) | External system can push events — protect with basic or token auth; register the webhook URL as a listener in the target system; invoke a Flow on receipt |
| **Polling** (Scheduled Flow) | No ability to set up a callback — periodically check the remote system for updates |
| **Inbound Email** (Email Trigger/Flow) | External system supports email notifications — parse the email for data or use a lookup ID to fetch details via an outbound call |

### Extending OOTB Spokes

When cloning or extending baseline spoke functionality, establish a **review and test process** for each new spoke version release. This ensures your custom actions pick up the latest features and do not conflict with updated baseline actions.

## Integrations — OAuth 2.0

OAuth 2.0 is the standard authorisation protocol for token-based access in ServiceNow integrations. Use OAuth instead of basic authentication whenever the target system supports it.

### Outbound OAuth Flows in ServiceNow

| Flow | How it works | When to use | Token refresh |
|---|---|---|---|
| **Client Credentials** (preferred) | App exchanges client ID + secret for an access token | Server-to-server integrations with no user interaction — best for maintainability as the token does not expire in the traditional sense | No refresh token — a new access token is obtained automatically |
| **Authorization Code** | User authenticates and authorises; code is exchanged for an access token | Integrations that act on behalf of a specific user with a trusted third-party service | Supports refresh tokens; an admin must re-authenticate once the refresh token expires |
| **Resource Owner Password** | Username and password are sent directly to the authorisation server | Internal or low-trust systems where no interactive user consent flow is practical | Optional refresh token |

**Prefer Client Credentials** when the target API supports it — it removes the need for manual admin re-authentication and is the easiest to maintain for automated integrations.

**Key best practices:**
- Always register OAuth providers and profiles in ServiceNow rather than managing tokens manually in scripts
- Store client secrets in credential records, never in clear text in scripts or system properties
- When using Authorization Code flow, document which admin is responsible for token refresh and set up monitoring or alerting before tokens expire
- Use Connection and Credential aliases (same pattern as Integration Hub spokes) to centralise OAuth configuration

## Integrations — LDAP User Import

LDAP import is the standard mechanism for provisioning users, groups, and group memberships from Active Directory (or other LDAP directories) into ServiceNow. ServiceNow acts as the LDAP client and is a **consumer** of user data, not the source.

### When LDAP Import Is Needed

- Even with SSO, ServiceNow needs user records for authorisation (role assignments, group memberships) — LDAP import provides these unless auto-provisioning is in use
- Use cases beyond authentication: group memberships, HR-related user details, manager hierarchies, department/location data

### Architecture Components

The LDAP import chain consists of: **LDAP Server** → **MID Server** (in most cases) → **OU Definitions** (search queries) → **Data Sources** → **Staging Tables** → **Transform Maps** → **Target Tables** (`sys_user`, `sys_user_group`).

### LDAP Server Setup

- Create **one LDAP Server record per independent directory** the customer wants to import from
- Add **all available LDAP URLs** per server for redundancy — ServiceNow tries each in sequence until one connects
- Communication is typically via MID Server; direct LDAPS is rare
- The import account only needs **read-only browse access** to the LDAP store (e.g. a member of "Domain Users" for AD)

### OU Definitions

- At minimum, create **two OU definitions**: one for users, one for groups
- The combination of OU search queries must cover all required user/group objects without including unwanted objects
- Use appropriate LDAP filters (e.g. `(&(objectClass=person)(sn=*)(!(objectClass=computer)))` for users; `(objectClass=group)` for groups)

### Attributes

- Only import attributes that will actually be used in the transform map — do not request unnecessary fields
- Mandatory/highly recommended attributes for users: `givenName`, `sn`, `distinguishedname`, `mail`, `userprincipalname`, `manager`
- Mandatory/highly recommended attributes for groups: `samAccountName`, `description`, `managedBy`
- User passwords are **never** retrieved from LDAP — and deletions in AD are not pushed to ServiceNow; they only disappear on the next full import

### Staging Tables

- Watch out for **field lengths** — auto-created staging table fields are often too short; increase lengths for fields like `u_dn`, `u_manager`, `u_source`, `u_mailaddress` (255+), `u_memberof`, `u_member` (4000+), and `u_thumbnailPhoto` (16000+)
- Field length adjustments must be made on **all** staging tables (at least two: users and groups)
- All staging table fields must be **plain** (no reference type fields)
- If an attribute is removed from the import, delete the corresponding staging table field; new attributes are auto-created on import

### Transform Maps

**Manager field — critical rule:**
The `manager` field coming from LDAP is a Distinguished Name string. It **must not** be mapped via a simple field mapping — always use a transform script to resolve the DN to a `sys_user` reference. The same applies to `managedBy` on group imports.

**Coalesce strategy:**

| Transform | Simple case | Complex case (e.g. name changes, multi-domain) |
|---|---|---|
| Users | Coalesce on `user_name` | Coalesce on `u_guid` (objectGUID) |
| Groups | Coalesce on `name` | Coalesce on `u_guid` (objectGUID) |

- After configuring transform maps, **index the coalesce fields**
- Leave all OOTB transform scripts intact — they handle group memberships and logging

### Operational Considerations

- Changes made directly in ServiceNow to LDAP-imported records may be **overwritten** on the next import — communicate this to the customer
- For tracking active/inactive status, map `userAccountControl` to `sys_user.active` and `sys_user.locked_out`
- Consider adding a custom `u_ldap_last_seen` field (DateTime) updated on every import — useful for identifying and deactivating users that have been removed from LDAP
- For thumbnail photos, set the system property for binary attributes (`objectsid,objectguid,thumbnailphoto`) on both the instance and the MID Server, and restart the MID Server after the property change

## Integrations — Security

### Authentication

- Prefer **OAuth 2.0** (Client Credentials or Authorization Code) over basic auth for all new integrations — see the OAuth 2.0 section for flow selection guidance
- When OAuth is not supported by the target system, use **token-based or mutual authentication** as the next-best option
- Basic auth is the weakest option: if used, enforce a strong password, and **use different passwords for DEV and PROD** — `password2` fields in ServiceNow (e.g. on Basic Auth profiles) can be decrypted by admins
- Use **separate integration users and auth profiles per interface** — this allows you to configure the minimum required access per interface and to rotate credentials independently
- On every integration user record, enable **"Web service access only"** — this prevents the credentials from being used to log in to the ServiceNow UI

### Authorisation and Data Security

- Limit every interface user's access to the **bare minimum** tables and fields required — granting a broad role like `itil` gives read/write access to all ITSM task tables via the Table API, even if the interface only needs access to incidents
- Treat **AI agent credentials as integration credentials** — an agent connected through an instance-access MCP server or direct REST is an interface like any other: give it its own least-privilege user per the rules above (never a shared admin account), and be deliberate about whether it gets write access to code and configuration tables at all (see Update Sets (skill `glidegrail_testing_and_release`))
- In Scripted REST APIs, always use `GlideRecordSecure` to enforce table-level ACLs — without it, a user with no roles could potentially read or modify data depending on your code
- Require **stricter ACLs** for operations that modify data (POST, PUT, DELETE) than for read-only operations (GET)
- Test authentication, authorisation, and ACL enforcement **before releasing** the API

### IP Address Access Control

When instances use IP Address Access Control (System Security → IP Address Access Control), factor this into integration planning:

- **Whitelist integration partner IPs** — any inbound integration source must have its IP range added to the allow list; cloud-hosted partners (AWS, Azure) may have large or changing IP ranges, so evaluate whether a MID Server-based outbound pattern is more practical
- **Whitelist other ServiceNow instances** — add target instance IPs as exceptions on the source instance to prevent update set transfers from failing
- **Outbound calls bypass IP restrictions** — if managing inbound IP ranges becomes impractical, consider restructuring the integration so ServiceNow initiates the call (outbound via MID Server or direct), avoiding the IP whitelist problem entirely
- **Document all whitelisted ranges** and assign an owner responsible for maintaining them; review periodically
- Reference: the "ServiceNow IP address information" landing page on Now Support (search the KB for the current article)
## Import Sets & Transform Maps

**All inbound data goes through an Import Set + Transform Map — never write external data directly to target tables.** This applies to *custom* integrations as much as file loads: a Scripted REST endpoint, MID-relayed feed, or Flow Designer integration should insert into an import set (staging) table and let the transform own the target-table writes. A working pattern: a Flow receives/fetches the payload and creates import set rows; the Transform Map does the rest.

Import Sets are ServiceNow's general-purpose mechanism for loading external data into production tables. They are used by LDAP imports, file-based imports (CSV, Excel, XML), JDBC connections, and Integration Hub Data Streams. This section covers general best practices; see LDAP User Import for LDAP-specific guidance.

### Architecture

External data → **Data Source** → **Staging Table** (import set table) → **Transform Map** → **Target Table**

Data is always loaded into a staging table first, never directly into the target table. The transform map controls how staging rows map to target records, including field mappings, coalesce logic, and scripted transformations.

### Staging Table Design

- A staging table **is** an import set table: it always extends `sys_import_set_row`. Load Data and IntegrationHub create them that way; a manually created staging table must extend it too. A standalone table used as "staging" gets none of the import set machinery — row state tracking, transform history, or scheduled cleanup
- Staging table fields should be **plain types** (string, integer) — never reference fields; reference resolution happens in the transform map
- **Field lengths:** verify that auto-created field lengths are sufficient for the source data; fields that are too short silently truncate data. Common offenders: distinguished names, email lists, JSON payloads, and description fields
- **One staging table per data source** — do not reuse a staging table for unrelated imports; it creates column clutter and makes troubleshooting harder
- When adding new source fields, they are auto-created on the staging table at first import — but always check the length and type afterwards
- When removing source fields, delete the corresponding staging table column to keep the table clean

### Coalesce Fields

The coalesce field is how ServiceNow decides whether to **insert** a new record or **update** an existing one on the target table. Getting this wrong causes duplicates or overwrites.

- Choose a field that **uniquely identifies a record** on the target table — typically a natural key (e.g. `user_name`, `email`, `asset_tag`), not sys_id
- **Test your coalesce** with realistic data before running a full import — an incorrect coalesce will either create thousands of duplicates or overwrite unrelated records
- For complex environments (e.g. multi-domain, multi-source), coalesce on a synthetic unique identifier (e.g. `objectGUID` for LDAP)
- After configuring the coalesce, **add a database index** on the coalesce field(s) on the target table — without an index, every row triggers a full table scan during transform

### Transform Map Best Practices

**Field mappings:**
- Map simple fields declaratively (source field → target field) — do not use a script when a direct mapping works
- For reference fields, use the **Reference value field** (e.g. `name`, `user_name`) to let ServiceNow resolve the reference by display value rather than sys_id
- Set the **Choice action** appropriately for choice/reference fields: `create` (auto-create if not found), `ignore` (skip if not found), or `reject` (fail the row if not found)

**Transform scripts:**
- **onBefore:** runs before each row is mapped — use for input validation, data cleansing, and skipping rows (`ignore = true`)
- **onAfter:** runs after each row is mapped and the target record is saved — use for post-processing that requires the target record's sys_id (e.g. creating related records, setting reference fields that need a lookup)
- **onComplete:** runs once after all rows are processed — use for summary logging, cleanup, or triggering downstream processes
- **onStart:** runs once before the first row — use for initialising variables, caches, or hash maps that will be reused across rows
- Delegate complex logic to a **Script Include** — keep transform scripts as thin wrappers, just like Business Rules

**Reference field gotcha:**
Never map a Distinguished Name, external ID, or non-sys_id string directly to a reference field via a simple field mapping — it will fail silently or create garbage data. Always use a transform script to look up the correct sys_id.

### Error Handling

- Transform maps have a **Row error handling** setting: `stop`, `skip`, or `log and continue` — for production imports, use `log and continue` so that one bad row does not halt the entire import
- Review the **Import Log** (`sys_import_log`) and the **Import Set Rows** (`sys_import_set_row`) table after every import run — filter by state `error` to find failed rows
- For critical imports, build a **post-import validation** step (scheduled job or flow) that checks record counts, null fields, and referential integrity

### Cleanup

- Because every staging table extends `sys_import_set_row`, the OOTB **Import Set Deleter** scheduled job (System Import Sets → Scheduled Cleanup) cleans them all — custom ones included — deleting import sets and their row data older than the retention period (**7 days** by default)
- **Verify the deleter is active and the retention fits the project.** If non-repudiation needs a longer trail, archive what must be kept elsewhere — do not solve it by disabling the deleter
- Only a staging table that does *not* extend `sys_import_set_row` (an anti-pattern — see Staging Table Design) needs its own cleanup job
- Monitor staging table sizes regardless — very large daily imports can outpace the cleanup window, and tables with hundreds of thousands of rows degrade list performance

### Scheduled Imports

- For recurring imports (e.g. daily user sync, nightly asset refresh), attach a **Scheduled Import** to the data source
- Set the schedule to run during off-peak hours to minimise platform impact
- Ensure the import account / data source credentials do not expire without notice — set up monitoring or alerting on import failures
