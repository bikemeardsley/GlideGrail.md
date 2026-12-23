## Automated Test Framework (ATF)

### Coverage Expectations

A minimum bar for what must have a test before go-live — without a stated bar, the answer is always "skip":

- **Client-callable Script Includes** (AJAX) — they are an attack surface; test both the happy path and an unauthorised/invalid-input path
- **Script Includes with business logic** — at least the primary path and one failure path per public method
- **Scripted REST resources** — one test per verb covering a success and a failure status code
- **Critical flows** — happy path plus the most likely failure branch
- **Declarative-only changes** (UI Policies, layouts, simple field changes) may ship without ATF coverage

Keep the suite runnable after every clone (see base-test guidance below) — a suite that fails post-clone stops being run at all.

ServiceNow's Automated Test Framework enables automated regression testing of back-end, form-based, and — since Orlando, via **Custom UI test steps** — Service Portal functionality (buttons, links, page text, UI controls, catalog items in the portal).

### What to Test

**Must test:**
- **Script Includes** — validate all functions; cover the happy flow and every defined error flow. Script Includes contain the bulk of back-end logic and are the highest-value target for automated tests.
- **Scripted REST APIs** — test input/output for GET calls; for POST/PUT/PATCH/DELETE also verify the outcome of the operation. Test happy flow and defined error flows. The underlying implementation logic should already be covered by Script Include tests, so REST tests focus on the API layer (routing, status codes, payload structure).

**Test when critical:**
- **Forms** — only if a form is vital to the application's functionality. ATF can test forms, but they offer less value in most cases.
- **Business Rules / Scheduled Jobs** — these should contain no logic and instead delegate to a Script Include. Since the Script Include is already tested, a separate test for the trigger component is redundant and not recommended.

**Cannot test (directly):**
- **Custom widget internals** — portal pages and their components are testable via Custom UI steps, but a widget's controller logic is not directly assertable; cover it through the Script Includes the widget delegates to
- Flow Designer flows via ATF UI (but flows can be executed and verified via `sn_fd.FlowAPI` in a Run Server Side Script step)

### Environment Rules

- **Never run tests on a production instance.** Tests impersonate users with elevated access, create and modify data that is visible before rollback, and can trigger events such as email notifications. All test execution belongs on sub-production instances.
- Schedule the application's top-level Test Suite to run **daily** on the development instance. Prefer running scheduled tests when no other activity is happening on the instance, because actions performed by the currently logged-in user during test execution can be rolled back along with test data.
- When running tests manually, avoid performing other work on the instance in the same browser session.

### Test Structure — Always Start with Impersonate

Every test must begin with an **Impersonate** step targeting a dedicated test user who has the same roles and permissions as a typical application user. Running tests as an admin user bypasses ACLs and can mask permission bugs — or worse, cause unintended data changes with elevated privileges.

### Test Data Setup

- After impersonation, insert mock records using **Record Insert** steps to create the test data your assertions depend on.
- Use **contextual values** to chain step outputs — for example, pass the impersonated user's sys_id from the Impersonate step into a Record Insert step's reference field, rather than hardcoding a user.
- When testing a form or inserting a mock record, fill in **all fields critical to the application** — not just mandatory fields. This ensures every relevant field is validated on every test run.
- Verify inserted records with a **Record Query** step (query by sys_id using the contextual value from the insert step) before proceeding to assertions.

### Common Pitfall — Record Insert Succeeds but Values Are Null

A Record Insert step can return a success result even when it partially fails. If the application's table access settings do not have **Can create** and **Can update** checked, the record is created but all non-auto-generated field values are set to null. A subsequent Record Query on sys_id will find the record, but queries on any other field will not. Always verify that application access permissions are correct on tables under test.

### Assertions — Server Side Scripts and Jasmine

Use the **Run Server Side Script** step (under the Server category) to test Script Include logic. ATF provides two assertion approaches:

**Built-in `assertEqual`:**
```javascript
var testAssertion = {
    name: "my test assertion",
    shouldbe: "expected value",
    value: "actual value"
};
assertEqual(testAssertion); // throws Error on failure, logs to step output
```

**Jasmine framework** (recommended for richer assertions — the trailing `jasmine.getEnv().execute();` outside the function body is what runs the spec):
```javascript
(function(outputs, steps, stepResult, assertEqual) {
    describe("getListsForUser Test", function() {
        var userID = steps("impersonate_step_sys_id").user;
        var service = new x_scope.ListService();
        var lists = service.getListsForUser(userID);

        it("should not return null or undefined", function() {
            expect(lists).not.toBeUndefined();
            expect(lists).not.toBeNull();
        });

        it("should have at least one list", function() {
            expect(lists.hasNext()).toBe(true);
        });
    });
})(outputs, steps, stepResult, assertEqual);
jasmine.getEnv().execute();
```

### Test Scope — Don't Over-Test, Don't Under-Test

- Test the happy flow and every explicitly defined error flow for each function or endpoint.
- Do **not** attempt to test every conceivable scenario upfront. If an untested scenario later causes a bug, fix it and then add a test case for that scenario — this prevents the same bug from recurring without wasting time on speculative tests.
- Group test steps logically: keep server steps together and UI steps together within a test. Mixing them (e.g. open form → server validation → check UI button) forces redundant steps because you must reopen the form after server steps.

### Base Tests — Reusable Setup

When multiple tests need the same setup (impersonation + test data), define a **Base Test** containing the shared Impersonate and Record Insert steps. To create a new test from the base, open the Base Test record and click **Copy Test** — this duplicates all setup steps so you can rename the copy and add your specific assertion steps without repeating setup work.

**Guidelines for Base Tests:**
- A proper Base Test contains one or more steps to create test data and one or more steps to perform impersonation.
- Do **not** create a single Base Test that tries to cover every test in the application — it will become large and slow to execute. Create multiple, focused Base Tests for different functional areas.
- Custom Test Steps can also be defined for frequently repeated server-side operations that the OOTB step library does not cover. Custom steps are server-side only and cannot test UI directly.

### Test Suite Hierarchy

Structure Test Suites hierarchically by component type. This keeps the test base maintainable and allows logical execution ordering — for example, Script Include tests should pass before REST API tests run, since the APIs depend on the Script Includes.

**Recommended hierarchy:**

```
APP_NAME Suite                                          ← top-level, run nightly
├── APP_NAME - Script Include Suite                     ← all SI suites
│   ├── APP_NAME ScriptIncludeName - Suite              ← per SI
│   │   ├── ScriptIncludeName - FunctionA Test
│   │   └── ScriptIncludeName - FunctionB Test
│   └── APP_NAME AnotherSI - Suite
│       └── AnotherSI - FunctionC Test
└── APP_NAME - Scripted REST Suite                      ← all REST suites
    ├── APP_NAME EndpointName - Suite                   ← per endpoint
    │   ├── EndpointName - Normal Flow Test
    │   └── EndpointName - Missing Params Test
    └── APP_NAME AnotherEndpoint - Suite
        └── AnotherEndpoint - Normal Flow Test
```

**Naming conventions:**

| Component | Convention | Example |
|---|---|---|
| App Suite | `APP_NAME Suite` | `TodoList4U Suite` |
| Script Include Suite (parent) | `APP_NAME - Script Include Suite` | `TodoList4U - Script Include Suite` |
| REST API Suite (parent) | `APP_NAME - Scripted REST Suite` | `TodoList4U - Scripted REST Suite` |
| Individual SI Suite | `APP_NAME SI_NAME - Suite` | `TodoList4U ListService - Suite` |
| Individual Endpoint Suite | `APP_NAME ENDPOINT_NAME - Suite` | `TodoList4U Get Lists - Suite` |
| Function Test | `SI_NAME - FUNCTION_NAME Test` | `ListService - GetListsForUser Test` |
| Endpoint Test | `ENDPOINT_NAME - TEST_DESC Test` | `Get Lists - Normal Flow Test` |

### Test Suite Schedules

- Schedule the top-level App Suite to run daily on the development instance.
- A single schedule record can be attached to multiple Test Suites.
- Optionally configure a browser for UI test steps and add team members to the **watchlist** so they are alerted on failures.
- Tests with UI steps require an open **Scheduled Client Test Runner** page matching the schedule's browser conditions — on an unlocked machine, with a dedicated ATF test user staying logged in — or use the platform's **headless browser** runner option, which removes the unlocked-machine requirement (see Running ATF Programmatically).
- Server-only tests (no UI steps) do not require a Client Test Runner.

### Parameterized Tests

Available from the Orlando release onwards. Parameterized tests let you run the same test with different data sets by enabling the **Enable parameterized testing** checkbox on the test record.

**Two components:**
- **Parameter definitions** — custom parameters with a label and data type. Parameters are either *shared* (usable in any parameterized test) or *exclusive* (only in the test where they were created). Prefix data set values with the scoped application prefix they belong to.
- **Test run data sets** — each data set triggers a separate test execution.

> ⚠️ Parameterized tests fail if no data sets are defined.

### Naming — Tests and Data Sets

- Test case names should follow `APP_NAME - Description of test purpose` (e.g. `Deviation Management - Test deviation`).
- Parameter and data set variable names should be clear and descriptive so the purpose of each value is obvious without reading the test steps.

### Troubleshooting

- Use **Test Logs** and **Test Transactions** (related lists on the Test Result record) to diagnose failures and performance issues.
- If ATF modules are not visible on a fresh instance, navigate to the Application Menus list, find the Automated Test Framework record, and enable the necessary modules. Assign the roles `atf_test_admin`, `atf_test_designer`, and `admin` to your user profile.

### Running ATF Programmatically

ATF test *creation* is a UI activity, but execution can be automated. The supported programmatic path is the **CI/CD REST API**:

```
POST /api/sn_cicd/testsuite/run?test_suite_sys_id=<suite_sys_id>
```

The call returns a progress resource to poll for the result. **Suites — not individual tests — are the unit of remote execution**, which is one more reason to maintain the suite hierarchy above. Suites containing UI steps still need a runner: a Scheduled Client Test Runner session, or the platform's **headless browser** option ("Headless Browser for Automated Test Framework" in the official docs). This is the pattern for post-deployment smoke tests and pipeline gates.

## Update Sets

- **Never back out** an update set — deploy a hotfix update set instead
- Do not deploy **Default** update sets to another instance
- Do not use update sets for **custom scoped applications** — scoped apps move through the application repository and/or source control (a Studio-linked repo, or ServiceNow SDK / Fluent builds deployed via the `now-sdk` CLI). Update sets inside a scoped app create a second source of truth and impact upgradability; update sets remain the vehicle for global-scope configuration only
- **Never write code or configuration artifacts through the Table API on promoted environments** — script and config changes belong in a developer session with a named update set selected, or in a scoped app's source-control pipeline. This applies equally to AI agents holding instance credentials (e.g. via an instance-access MCP server): pushing a Script Include or Business Rule over REST is a confirm-first action, sub-production only (see Agent Ground Rules (skill `glidegrail_foundations`))
- For complex deployments, use a **Runbook template**

### Keep One Update Set to One Scope

A single update set must contain updates from **only one application scope**. The platform mostly prevents cross-scope capture, but it leaks: some tables live in one scope while the records in them are owned by another, so an update can silently land in a different scope than the set it is meant to belong to. The set then cannot be committed until every update in it shares the set's scope.

When a change touches more than one scope (or global plus a scope), keep a **separate update set per scope** and switch the active set as you switch scope. Before completing any set, open its `sys_update_xml` rows, add the **Application** column, and confirm every update's scope matches the set. (This is a global / cross-scope concern; scoped apps move through the application repository per the rules above, which sidesteps it.)

**Moving multiple update sets:**
Use **batching**, not merging. Batching:
- Makes it easy to add or remove individual update sets
- Runs collision detection across the full batch before deployment
- Preserves traceability back to the original update set (merging destroys this)

**If an update landed in the wrong update set:**
1. If the record wasn't previously in your current set — move it via the `sys_update_xml` list view
2. If it was changed earlier in the set — copy to a new set, or merge and use the current set
3. When in doubt — undo the change in the wrong set and redo it in the correct one

**Pushing data records into an update set:**
Select the rows, open the **Actions on selected rows** menu, and choose **Add to Application File** (this opens the *Create Application File from Record* dialog). No scripting required. Useful for data records that application logic depends on (e.g. custom Group Type records).

### Promotion Discipline

When promoting a batch of update sets from dev → preprod → prod, maintain an **ordered promotion list** in the engagement's migration doc (or update set description). Dependencies between update sets make commit order matter — for example, an update set that modifies a form list layout must be committed *after* the update set that created the table.

Minimum content for a promotion list:

| Order | Update Set Name | Depends On | Notes |
|---|---|---|---|
| 1 | `SN - STRY001 - New Approval Table #001` | — | Creates `u_approval_lookup` |
| 2 | `SN - STRY001 - Approval Table List Layout #001` | 1 | List layout depends on table |
| 3 | `SN - STRY002 - Incident Form Changes #001` | — | Independent of 1–2 |

Also document any **non-update-set steps** required alongside the promotion:

- Plugin activations (must run before the update sets that depend on the plugin)
- System property values (if the value differs per environment — e.g. `glide.authenticate.sso.redirect.idp`)
- MID Server / identity server configuration
- XML data imports (see below)
- Post-commit manual validation steps

### Data That Update Sets Don't Capture

Update sets capture configuration, **not data rows**. Reference data, lookup tables, unit test records, and similar content must be migrated separately via XML export/import. Common examples:

- Custom lookup tables (e.g. approver maps, routing tables)
- Sample or seed records for new features
- User group memberships created during development
- Role assignments
- Some system properties (if created outside the update set)

### XML Data Export / Import

For one-off data promotion alongside update sets:

- **Export (single record):** right-click the form header → **Export → XML (This record)**
- **Export (list):** filter the list → right-click the list header → **Export → XML**
- **Import:** elevate to `security_admin` → navigate to any list → right-click the list header → **Import XML** → select the file

**Important caveats:**

- XML import **does not trigger Business Rules** and does not update the cache — use this deliberately when you want to bypass automation, and be aware if you expect BR side-effects to fire
- Exporting a record **does not export its relationship records** — e.g. exporting a `sys_user` record will not include `sys_user_grmember` or `sys_user_has_role` rows. Export those separately.
- Note XML data requirements in the update set description so the person committing the update set knows to perform the import

If the same reference data will be imported more than once, prefer an Import Set + Transform Map over repeated XML imports.

### Fix Scripts

A Fix Script is the **deployable** form of one-time scripted work — data migrations, backfills, post-deploy corrections. Background scripts are for ad-hoc investigation only and are never a deployment artifact: if it must run in another environment, it is a Fix Script.

- Wrap in the standard IIFE; delegate anything non-trivial to a Script Include
- **Idempotent by design** — guard so a re-run is safe (query for the un-migrated state rather than assuming a clean slate); deployments get retried
- Log a run summary (records examined / changed / skipped) with the standard `[Prefix]`
- Note in the update set description (or the promotion list) whether the fix script runs before or after commit
