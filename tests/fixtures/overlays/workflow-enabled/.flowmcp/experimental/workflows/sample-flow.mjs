export const workflow = {
    header: {
        format: 'flowmcp-workflow',
        formatVersion: '0.2.0-experimental',
        name: 'sample-flow',
        version: '0.1.0',
        description: 'Offline sample: one tool call, a computed value, a gate and a skipped step.',
        type: 'workflow',
        verification: false,
        tokenAccess: [],
        harness: 'any',
        resumable: true,
        limits: { runMinutes: 2 }
    },
    input: [
        { key: 'text', type: 'string', required: true, description: 'Text for the echo tool' },
        { key: 'loud', type: 'boolean', required: false, description: 'Optional switch' }
    ],
    steps: [
        {
            id: 'echo', kind: 'toolCall', progress: 'lines', resumable: true, verification: { checks: [] },
            calls: [ { id: 'first', tool: 'demo/tool/echo', params: { text: '{{input:text}}' }, costUsdMax: 0 } ],
            onError: 'fail'
        },
        {
            id: 'shape', kind: 'compute', progress: 'lines', resumable: true, verification: { checks: [] },
            handler: async ( { input, cache } ) => ( { seen: cache.echo.calls.first.status, text: input.text } )
        },
        {
            id: 'check', kind: 'gate', progress: 'silent', resumable: true, verification: { checks: [] },
            require: [
                { check: 'present', values: [ '{{cache:shape:text}}' ] },
                { check: 'equals', value: '{{cache:shape:seen}}', equals: true },
                { check: 'money', maxUsd: 1 }
            ],
            onFail: 'stop-with-code'
        },
        {
            id: 'never', kind: 'compute', progress: 'lines', resumable: true, verification: { checks: [] },
            when: { value: '{{input:text}}', equals: 'never-given' },
            handler: async () => ( { ran: true } )
        }
    ],
    result: { step: 'shape' }
}
