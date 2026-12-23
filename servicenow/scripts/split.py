#!/usr/bin/env python3
"""Split GlideGrail.md into Build Agent skills. Usage: python3 scripts/split.py [path to GlideGrail.md]

Without a path it reads skills/glidegrail/GlideGrail.md in this repo.

GlideGrail.md stays the only source. Never edit the generated skills by hand.
Fails if a section is unassigned, a link is broken, or a body is over the platform limit.
"""
import re
import sys
from pathlib import Path

SOURCE = Path(__file__).resolve().parents[2] / 'skills' / 'glidegrail' / 'GlideGrail.md'
OUT = Path(__file__).resolve().parent.parent / 'src' / 'instructions'
RULE_LIMIT, SKILL_LIMIT = 2000, 65000  # enforced by sn_build_agent's own validation Business Rule
SKIP = {'Table of Contents'}
SKILLS = {
    'glidegrail_foundations': [
        'Agent Ground Rules', 'Technical Debt', 'Do Not Use', 'Naming Conventions', 'General Coding Standards',
        'Application Scope', 'Configurability', 'Code Readability', 'Official API Preference', 'System Properties'],
    'glidegrail_server_scripts': [
        'GlideRecord', 'Performance at Scale', 'Script Includes', 'Business Rules', 'Events', 'Scheduled Jobs',
        'Logging', 'Error Handling', 'Operational Hygiene'],
    'glidegrail_client_scripts': [
        'Client Scripts', 'GlideForm', 'GlideAJAX', 'UI Policies', 'UI Actions', 'Messages & i18n'],
    'glidegrail_data_and_security': [
        'Tables, Fields & Choices', 'Database Views', 'Access Control Lists (ACLs)', 'CMDB'],
    'glidegrail_flows_and_catalog': [
        'Flow Designer', 'Notifications', 'Service Catalog — Items & Record Producers',
        'Multi-row Variable Sets (MRVS)', 'Attachments'],
    'glidegrail_portal_and_ui_builder': [
        'Service Portal — Widgets', 'Service Portal — AngularJS Providers', 'Service Portal — Server Communication',
        'Service Portal — Client-Side State', 'Service Portal — SCSS', 'Service Portal — Styling Conventions',
        'Service Portal — Accessibility (WCAG)', 'Service Portal — Moment.js i18n', 'UI Builder (Next Experience)'],
    'glidegrail_integrations': [
        'Integrations — General', 'Integrations — Scripted REST API',
        'Integrations — Integration Hub & Custom Spokes', 'Integrations — OAuth 2.0',
        'Integrations — LDAP User Import', 'Integrations — Security', 'Import Sets & Transform Maps'],
    'glidegrail_testing_and_release': ['Automated Test Framework (ATF)', 'Update Sets'],
}


def slug(heading):
    """GitHub's anchor for a heading."""
    return re.sub(r'\s', '-', re.sub(r'[^\w\s-]', '', heading.replace('`', '').lower()).strip())


def main(source):
    text = Path(source).read_text(encoding='utf-8')
    sections = {p.split('\n', 1)[0][3:].strip(): p for p in re.split(r'(?m)^(?=## )', text)[1:]}
    assigned = [s for names in SKILLS.values() for s in names]
    assert len(assigned) == len(set(assigned)), 'a section is in two skills'
    assert set(assigned) | SKIP == set(sections), f'unassigned or missing: {(set(assigned) | SKIP) ^ set(sections)}'

    home = {}  # anchor -> skill
    for skill, names in SKILLS.items():
        for name in names:
            for heading in re.findall(r'(?m)^#{2,4} (.+)$', sections[name]):
                home.setdefault(slug(heading), skill)

    OUT.mkdir(parents=True, exist_ok=True)
    for skill, names in SKILLS.items():
        def relink(match):
            label, target = match[1], home[match[2]]  # KeyError = broken link in GlideGrail.md
            return label if target == skill else f'{label} (skill `{target}`)'

        body = ''.join(sections[n] for n in names)
        body = re.sub(r'(?s)<details>.*?</details>\n*', '', body)  # reasoning for people, not directives
        body = re.sub(r'\[([^\]]+)\]\(#([^)]+)\)', relink, body)
        body = re.sub(r'(?m)^---\n+', '', body)
        body = re.sub(r'\n{3,}', '\n\n', body).strip() + '\n'
        assert len(body) <= SKILL_LIMIT, f'{skill} is {len(body)} characters'
        (OUT / f'{skill}.md').write_text(body, encoding='utf-8', newline='\n')
        print(f'{len(body):>6}  {skill}')

    rule = (OUT / 'rule.md').read_text(encoding='utf-8')
    assert len(rule) <= RULE_LIMIT, f'rule is {len(rule)} characters'
    missing = set(re.findall(r'glidegrail_\w+', rule)) - set(SKILLS)
    assert not missing, f'rule names unknown skills: {missing}'
    print(f'{len(rule):>6}  rule')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else SOURCE)
