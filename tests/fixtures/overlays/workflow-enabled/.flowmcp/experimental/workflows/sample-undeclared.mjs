export const workflow = {
    header: {
        format: 'flowmcp-workflow',
        formatVersion: '0.2.0-experimental',
        name: 'sample-undeclared',
        version: '0.1.0',
        description: 'Offline sample that calls a token tool without declaring the token.',
        type: 'workflow',
        verification: false,
        tokenAccess: [],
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
