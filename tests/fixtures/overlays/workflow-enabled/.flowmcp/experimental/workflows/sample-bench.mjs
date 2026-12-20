export const workflow = {
    header: {
        format: 'flowmcp-workflow',
        formatVersion: '0.2.0-experimental',
        name: 'sample-bench',
        version: '0.1.0',
        description: 'Offline sample benchmark with two subagents and an evaluation of the session.',
        type: 'benchmark',
        verification: true,
        tokenAccess: [],
        harness: { name: 'claude-code' },
        resumable: true,
        limits: { runMinutes: 5, maxParallelSubagents: 2 }
    },
    input: [
        { key: 'item', type: 'string', required: true, description: 'Thing to describe' }
    ],
    steps: [
        {
            id: 'ask', kind: 'subagents', progress: 'lines', resumable: true,
            verification: { checks: [ 'prompt-as-declared', 'protocol-as-expected', 'submit-from-same-agent' ] },
            task: {
                template: 'Name the colour of {{input:item}}.',
                answer: { type: 'object', properties: { colour: { type: 'string' } }, required: [ 'colour' ] },
                compareField: 'colour'
            },
            calls: [
                { id: 'one', params: {}, expect: {}, timeoutMinutes: 1 },
                { id: 'two', params: {}, expect: {}, timeoutMinutes: 1 }
            ]
        },
        {
            id: 'judge', kind: 'evaluate', progress: 'lines', resumable: true, verification: { checks: [ 'custom' ] },
            reads: [ 'session:main', 'session:subagents' ],
            handler: async ( { session, runId } ) => ( { passed: session.subagents.filter( ( { firstUserMessage } ) => firstUserMessage.includes( `sample-bench-${ runId }-` ) ).length === 2 } ),
            output: { type: 'object', properties: { passed: { type: 'boolean' } }, required: [ 'passed' ] }
        },
        {
            id: 'final', kind: 'gate', progress: 'lines', resumable: true, verification: { checks: [] },
            require: [ { check: 'evaluate', step: 'judge' } ],
            onFail: 'stop-with-code'
        }
    ],
    result: { step: 'ask' }
}
