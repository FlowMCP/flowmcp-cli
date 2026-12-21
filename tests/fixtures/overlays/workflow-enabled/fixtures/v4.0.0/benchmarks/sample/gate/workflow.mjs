export const workflow = {
    header: {
        format: 'flowmcp-workflow',
        formatVersion: '0.3.0-experimental',
        name: 'gate',
        version: '0.1.0',
        description: 'Offline sample: a gate that always stops the run.',
        verification: true,
        tokenAccess: [],
        harness: { name: 'claude-code' },
        resumable: true,
        limits: { runMinutes: 2 }
    },
    input: [
        { key: 'hash', type: 'string', required: true, description: 'Git hash of the measured state' },
        { key: 'type', type: 'string', required: true, description: 'calibration or final' }
    ],
    steps: [
        {
            id: 'value', kind: 'compute', progress: 'lines', resumable: true, verification: { checks: [] },
            handler: async () => ( { count: 0 } )
        },
        {
            id: 'check', kind: 'gate', progress: 'lines', resumable: true, verification: { checks: [] },
            require: [ { check: 'equals', value: '{{cache:value:count}}', equals: 1 } ],
            onFail: 'stop-with-code'
        },
        {
            id: 'raw', kind: 'compute', progress: 'silent', resumable: true, verification: { checks: [] },
            handler: async ( { input, cache } ) => Object.assign( {}, cache.value, {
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
