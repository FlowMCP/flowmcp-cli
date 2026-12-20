export const main = {
    namespace: 'binds',
    name: 'Binds',
    description: 'Offline test namespace with a library that is installed but does not load.',
    version: '4.0.0',
    schemaVersion: '1.0.0',
    docs: [ 'https://example.org/binds' ],
    tags: [ 'test' ],
    root: 'https://example.org',
    requiredServerParams: [],
    requiredLibraries: [ 'broken-binding-lib' ],
    tools: {
        ping: {
            method: 'GET',
            path: '/ping',
            description: 'Return pong. Offline test tool.',
            parameters: [],
            tests: [ { _description: 'Ping' } ],
            output: { mimeType: 'application/json', schema: { type: 'object', properties: { value: { type: 'string', description: 'pong' } } } }
        }
    }
}
