# GlideGrail

ServiceNow coding standards for humans and AI agents.

Most ServiceNow best practice is scattered across community posts, docs and tribal knowledge, and written for people to read. GlideGrail gathers years of it into one reference written for a model to follow: concrete, directive and specific enough to change the code Claude writes.

## What it adds

One skill, `glidegrail`. Claude uses it when you write, review or refactor ServiceNow code or configuration, and reads only the sections the task needs.

It covers naming, GlideRecord and GlideAggregate, Script Includes, Business Rules, client scripts and UI Policies, GlideAjax, Flow Designer, ACLs, logging and error handling, the data model, Service Catalog, Service Portal, integrations and ATF tests.

Try it with a request like "Write a Business Rule that closes child tasks when the parent closes" or "Review this Script Include".

## What's inside

Two Markdown files: the skill and the standards. There are no scripts, hooks or servers, and it collects no data.

## More

The [GlideGrail repository](https://github.com/bikemeardsley/GlideGrail.md) has the source and the versions for ServiceNow Build Agent and other assistants. GlideGrail is an independent project, not affiliated with ServiceNow. Licensed CC BY 4.0.
