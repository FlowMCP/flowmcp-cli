export const workflow = {
    header: {
        format: 'flowmcp-workflow',
        formatVersion: '0.3.0-experimental',
        name: 'flow',
        version: '0.1.0',
        description: 'Offline sample: one tool call, a computed value, a gate and a skipped step.',
        verification: true,
        tokenAccess: [],
        harness: { name: 'claude-code' },
        resumable: true,
        limits: { runMinutes: 2 }
    },
    input: [
        { key: 'text', type: 'string', required: true, description: 'Text for the echo tool' },
        { key: 'loud', type: 'boolean', required: false, description: 'Optional switch' },
        { key: 'hash', type: 'string', required: true, description: 'Git hash of the measured state' },
        { key: 'type', type: 'string', required: true, description: 'calibration or final' }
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
        },
        {
            id: 'raw', kind: 'compute', progress: 'silent', resumable: true, verification: { checks: [] },
            handler: async ( { input, cache } ) => Object.assign( {}, cache.shape, {
                subject: { repo: 'sample', hash: input.hash, from: null },
                measurement: { type: input.type, occasion: 'manual' },
                values: { M1: { part: 1, whole: 2 } },
                findings: [ { metric: 'M1', file: 'sample.mjs', line: 1, rule: 'sample rule' } ],
                questions: [],
                upkeep: { cases: 1 }
            } )
        }
    ],
    result: { step: 'raw' }
}
