export const workflow = {
    header: {
        format: 'flowmcp-workflow',
        formatVersion: '0.2.0-experimental',
        name: 'sample-gate',
        version: '0.1.0',
        description: 'Offline sample whose gate never passes.',
        type: 'workflow',
        verification: false,
        tokenAccess: [],
        harness: 'any',
        resumable: true,
        limits: { runMinutes: 2 }
    },
    input: [],
    steps: [
        {
            id: 'value', kind: 'compute', progress: 'lines', resumable: true, verification: { checks: [] },
            handler: async () => ( { count: 0 } )
        },
        {
            id: 'check', kind: 'gate', progress: 'lines', resumable: true, verification: { checks: [] },
            require: [ { check: 'equals', value: '{{cache:value:count}}', equals: 1 } ],
            onFail: 'stop-with-code'
        }
    ],
    result: { step: 'value' }
}
