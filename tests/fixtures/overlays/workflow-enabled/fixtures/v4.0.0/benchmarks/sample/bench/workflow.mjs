export const workflow = {
    header: {
        format: 'flowmcp-workflow',
        formatVersion: '0.3.0-experimental',
        name: 'bench',
        version: '0.1.0',
        description: 'Offline sample benchmark with two subagents and an evaluation of the session.',
        verification: true,
        tokenAccess: [],
        harness: { name: 'claude-code' },
        resumable: true,
        limits: { runMinutes: 5, maxParallelSubagents: 2 }
    },
    input: [
        { key: 'item', type: 'string', required: true, description: 'Thing to describe' },
        { key: 'hash', type: 'string', required: true, description: 'Git hash of the measured state' },
        { key: 'type', type: 'string', required: true, description: 'calibration or final' }
    ],
    steps: [
        {
            id: 'ask', kind: 'subagents', progress: 'lines', resumable: true,
            verification: { checks: [ 'prompt-as-declared', 'protocol-as-expected', 'submit-from-same-agent' ] },
            task: {
                template: 'Name the colour of {{input:item}} as {{param:who}} sees it.',
                answer: { type: 'object', properties: { colour: { type: 'string' } }, required: [ 'colour' ] },
                compareField: 'colour'
            },
            calls: [
                { id: 'one', params: { who: 'the first sample reader' }, expect: {}, timeoutMinutes: 1 },
                { id: 'two', params: { who: '{{input:item}} itself' }, expect: {}, timeoutMinutes: 1 }
            ]
        },
        {
            id: 'judge', kind: 'evaluate', progress: 'lines', resumable: true, verification: { checks: [ 'custom' ] },
            reads: [ 'session:main', 'session:subagents' ],
            handler: async ( { session, runId } ) => ( { passed: session.subagents.filter( ( { firstUserMessage } ) => firstUserMessage.includes( `bench-${ runId }-` ) ).length === 2 } ),
            output: { type: 'object', properties: { passed: { type: 'boolean' } }, required: [ 'passed' ] }
        },
        {
            id: 'final', kind: 'gate', progress: 'lines', resumable: true, verification: { checks: [] },
            require: [ { check: 'evaluate', step: 'judge' } ],
            onFail: 'stop-with-code'
        },
        {
            id: 'raw', kind: 'compute', progress: 'silent', resumable: true, verification: { checks: [] },
            handler: async ( { input, cache } ) => Object.assign( {}, { agreed: cache.ask.agreed, majority: cache.ask.majority }, {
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
