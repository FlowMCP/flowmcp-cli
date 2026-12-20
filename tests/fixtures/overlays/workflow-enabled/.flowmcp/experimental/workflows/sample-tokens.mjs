export const workflow = {
    header: {
        format: 'flowmcp-workflow',
        formatVersion: '0.2.0-experimental',
        name: 'sample-tokens',
        version: '0.1.0',
        description: 'Offline sample that calls a tool with a token from the store.',
        type: 'workflow',
        verification: false,
        tokenAccess: [ { name: 'SAMPLE_ACCESS_TOKEN', access: 'use' } ],
        harness: 'any',
        resumable: false,
        limits: { runMinutes: 2 }
    },
    input: [],
    steps: [
        {
            id: 'who', kind: 'toolCall', progress: 'lines', resumable: false, verification: { checks: [] },
            calls: [ { id: 'me', tool: 'authdemo/tool/whoami', params: {} } ],
            onError: 'fail'
        }
    ],
    result: { step: 'who' }
}
