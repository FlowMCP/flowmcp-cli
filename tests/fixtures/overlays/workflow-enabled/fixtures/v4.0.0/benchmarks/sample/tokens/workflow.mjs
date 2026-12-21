export const workflow = {
    header: {
        format: 'flowmcp-workflow',
        formatVersion: '0.3.0-experimental',
        name: 'tokens',
        version: '0.1.0',
        description: 'Offline sample: one tool call that needs a stored token.',
        verification: true,
        tokenAccess: [ { name: 'SAMPLE_ACCESS_TOKEN', access: 'use' } ],
        harness: { name: 'claude-code' },
        resumable: false,
        limits: { runMinutes: 2 }
    },
    input: [
        { key: 'hash', type: 'string', required: true, description: 'Git hash of the measured state' },
        { key: 'type', type: 'string', required: true, description: 'calibration or final' }
    ],
    steps: [
        {
            id: 'who', kind: 'toolCall', progress: 'lines', resumable: false, verification: { checks: [] },
            calls: [ { id: 'me', tool: 'authdemo/tool/whoami', params: {} } ],
            onError: 'fail'
        },
        {
            id: 'raw', kind: 'compute', progress: 'silent', resumable: false, verification: { checks: [] },
            handler: async ( { input, cache } ) => Object.assign( {}, { me: cache.who.calls.me.status, seen: JSON.stringify( cache.who.calls.me.content ) }, {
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
