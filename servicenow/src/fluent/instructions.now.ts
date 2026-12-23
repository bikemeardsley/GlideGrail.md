import { Record } from '@servicenow/sdk/core'

/** One short rule, loaded on every turn. It names the skills below, which load only when a task needs them. */
Record({
    $id: Now.ID['rule'],
    table: 'sn_build_agent_instruction',
    data: {
        name: 'glidegrail',
        type: 'rule',
        applies_to: 'instance',
        active: true,
        description: 'Core ServiceNow development standards, applied on every turn.',
        body: Now.include('../instructions/rule.md'),
    },
})

Record({
    $id: Now.ID['foundations'],
    table: 'sn_build_agent_instruction',
    data: {
        name: 'glidegrail_foundations',
        type: 'skill',
        applies_to: 'instance',
        active: true,
        description:
            'Standards for any ServiceNow work: when to ask first, technical debt, banned patterns, naming, code readability, application scope, configurability and system properties. Load when no other glidegrail skill fits, or for a general code review.',
        body: Now.include('../instructions/glidegrail_foundations.md'),
    },
})

Record({
    $id: Now.ID['server_scripts'],
    table: 'sn_build_agent_instruction',
    data: {
        name: 'glidegrail_server_scripts',
        type: 'skill',
        applies_to: 'instance',
        active: true,
        description:
            'Standards for server-side scripts: Script Includes, Business Rules, GlideRecord and GlideAggregate queries, performance, events, scheduled jobs, logging and error handling. Load before writing or reviewing any server script.',
        body: Now.include('../instructions/glidegrail_server_scripts.md'),
    },
})

Record({
    $id: Now.ID['client_scripts'],
    table: 'sn_build_agent_instruction',
    data: {
        name: 'glidegrail_client_scripts',
        type: 'skill',
        applies_to: 'instance',
        active: true,
        description:
            'Standards for form behavior: Client Scripts, g_form, GlideAjax, UI Policies, UI Actions in classic forms and workspaces, and translated messages. Load before writing or reviewing anything that runs on a form.',
        body: Now.include('../instructions/glidegrail_client_scripts.md'),
    },
})

Record({
    $id: Now.ID['data_and_security'],
    table: 'sn_build_agent_instruction',
    data: {
        name: 'glidegrail_data_and_security',
        type: 'skill',
        applies_to: 'instance',
        active: true,
        description:
            'Standards for data models and access: tables, fields, choices, database views, ACLs and CMDB. Load before creating or changing a table, field, ACL or CI class.',
        body: Now.include('../instructions/glidegrail_data_and_security.md'),
    },
})

Record({
    $id: Now.ID['flows_and_catalog'],
    table: 'sn_build_agent_instruction',
    data: {
        name: 'glidegrail_flows_and_catalog',
        type: 'skill',
        applies_to: 'instance',
        active: true,
        description:
            'Standards for Flow Designer flows, subflows and actions, notifications, catalog items, record producers, multi-row variable sets and attachments. Load before building or reviewing any of these.',
        body: Now.include('../instructions/glidegrail_flows_and_catalog.md'),
    },
})

Record({
    $id: Now.ID['portal_and_ui_builder'],
    table: 'sn_build_agent_instruction',
    data: {
        name: 'glidegrail_portal_and_ui_builder',
        type: 'skill',
        applies_to: 'instance',
        active: true,
        description:
            'Standards for Service Portal widgets, AngularJS providers, SCSS, accessibility and dates, and for UI Builder pages and workspaces. Load before building or reviewing portal or workspace UI.',
        body: Now.include('../instructions/glidegrail_portal_and_ui_builder.md'),
    },
})

Record({
    $id: Now.ID['integrations'],
    table: 'sn_build_agent_instruction',
    data: {
        name: 'glidegrail_integrations',
        type: 'skill',
        applies_to: 'instance',
        active: true,
        description:
            'Standards for integrations: Scripted REST APIs, outbound REST, IntegrationHub spokes, OAuth, LDAP, import sets and transform maps. Load before connecting to another system or loading external data.',
        body: Now.include('../instructions/glidegrail_integrations.md'),
    },
})

Record({
    $id: Now.ID['testing_and_release'],
    table: 'sn_build_agent_instruction',
    data: {
        name: 'glidegrail_testing_and_release',
        type: 'skill',
        applies_to: 'instance',
        active: true,
        description:
            'Standards for ATF tests and suites, update sets, fix scripts and promotion between instances. Load before writing tests or preparing a release.',
        body: Now.include('../instructions/glidegrail_testing_and_release.md'),
    },
})
