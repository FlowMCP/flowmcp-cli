export const workflow = {
    header: {
        format: 'flowmcp-workflow',
        formatVersion: '0.2.0-experimental',
        name: 'sample-ask',
        version: '0.1.0',
        description: 'Offline sample that asks the user one question.',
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
            id: 'ask', kind: 'user', progress: 'lines', resumable: true, verification: { checks: [] },
            question: 'Go on?', options: [ 'yes', 'no' ], timeoutMinutes: 1
        },
        {
            id: 'after', kind: 'compute', progress: 'lines', resumable: true, verification: { checks: [] },
            handler: async ( { cache } ) => ( { answer: cache.ask.answer } )
        }
    ],
    result: { step: 'after' }
}
