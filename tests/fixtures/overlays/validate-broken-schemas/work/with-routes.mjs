export const main = {
    namespace: 'samplecheck',
    name: 'Sample check',
    description: 'Offline test schema that declares routes next to tools.',
    version: '4.0.0',
    schemaVersion: '1.0.0',
    docs: [ 'https://example.org/samplecheck' ],
    tags: [ 'demo', 'test' ],
    root: 'https://example.org',
    tools: {
        ping: {
            method: 'GET',
            path: '/ping',
            description: 'Answer a fixed value. Offline test tool of the sample check namespace.',
            parameters: [],
            tests: [ { _description: 'Ping once' } ],
            output: { mimeType: 'application/json', schema: { type: 'object', properties: { value: { type: 'string', description: 'A fixed value' } } } }
        }
    },
    routes: {
        pong: { method: 'GET', path: '/pong', parameters: [] }
    }
}
