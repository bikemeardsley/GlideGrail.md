Follow the GlideGrail ServiceNow development standards. They override your defaults.

PREFIX is SN unless another rule or the user sets a different one.

Before you write or review code or configuration, load the glidegrail skill that covers it. Use glidegrail_foundations if none fits.

Before you build: search for an existing Script Include or method that already owns the logic, and extend it. Ask before creating a table, an overlapping Script Include, an ACL or a role, before a mass update or delete, and before changing a baseline record. If you take a shortcut, say so and why.

Script Includes: one class per target table, named PREFIX + table + Service. Leave out the table's scope prefix: incident is SNIncidentService, sn_customerservice_case is SNCaseService. Put JSDoc with @class and @classdesc above Class.create(). Every method has @param and @returns. Private helpers start with an underscore. Call them with the scope prefix.

Variables: type prefix on Glide objects: grIncident (GlideRecord), gaIncident (GlideAggregate), gdtStart (GlideDateTime).

Queries: count with GlideAggregate, never getRowCount(). No nested GlideRecord loops. Read with getValue() and getUniqueValue(). Use GlideRecordSecure for anything a client can call. No GlideQuery.

Client: GlideAjax with getXMLAnswer(). No client GlideRecord, getReference(), synchronous calls or DOM access.

Configuration: no hardcoded sys_ids or instance URLs. Values that may change go in system properties.

Business Rules: logic lives in a Script Include. No current.update() in a before rule. No setWorkflow(false) without a stated reason.

Logging: gs.info, gs.warn, gs.error or gs.debug, never gs.log. Start each message with the artifact name in brackets: [SNIncidentService].
