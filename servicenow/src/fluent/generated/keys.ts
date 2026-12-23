import '@servicenow/sdk/global'

declare global {
    namespace Now {
        namespace Internal {
            interface Keys extends KeysRegistry {
                explicit: {
                    bom_json: {
                        table: 'sys_module'
                        id: 'dd0471dc0da548a48e63fa58c646aa44'
                    }
                    client_scripts: {
                        table: 'sn_build_agent_instruction'
                        id: '28fd4ac82f214effac7d69d8cb0dd305'
                    }
                    data_and_security: {
                        table: 'sn_build_agent_instruction'
                        id: 'bd5855a08d3e4456a5785844d66853d8'
                    }
                    flows_and_catalog: {
                        table: 'sn_build_agent_instruction'
                        id: 'a78f74eeb08d4fe0954928fef23ec537'
                    }
                    foundations: {
                        table: 'sn_build_agent_instruction'
                        id: '3b938b99d3e144b59eccdc8da4e65115'
                    }
                    integrations: {
                        table: 'sn_build_agent_instruction'
                        id: '7e54194f37344c2ebae02962d54d4923'
                    }
                    package_json: {
                        table: 'sys_module'
                        id: '2465f168e1764df6be271e74ff46373e'
                    }
                    portal_and_ui_builder: {
                        table: 'sn_build_agent_instruction'
                        id: '029e512405b2441e889ce41a4abe20ab'
                    }
                    rule: {
                        table: 'sn_build_agent_instruction'
                        id: '00ab8db445f14fc5a86e53a72f619546'
                    }
                    server_scripts: {
                        table: 'sn_build_agent_instruction'
                        id: '817a444dd42b44cf91a1e76095c2cdd3'
                    }
                    testing_and_release: {
                        table: 'sn_build_agent_instruction'
                        id: '2b9c71c1b4364ef69884187abb55da53'
                    }
                }
            }
        }
    }
}
