export const workflow = {
    header: {
        format: 'flowmcp-workflow',
        formatVersion: '0.3.0-experimental',
        name: 'ask',
        version: '0.1.0',
        description: 'Offline sample: one question to the user.',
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
            id: 'ask', kind: 'user', progress: 'lines', resumable: true, verification: { checks: [] },
            question: 'Go on?', options: [ 'yes', 'no' ], timeoutMinutes: 1
        },
        {
            id: 'after', kind: 'compute', progress: 'lines', resumable: true, verification: { checks: [] },
            handler: async ( { cache } ) => ( { answer: cache.ask.answer } )
        },
        {
            id: 'raw', kind: 'compute', progress: 'silent', resumable: true, verification: { checks: [] },
            handler: async ( { input, cache } ) => Object.assign( {}, cache.after, {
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
