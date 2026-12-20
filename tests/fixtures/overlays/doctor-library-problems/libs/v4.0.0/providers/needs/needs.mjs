export const main = {
    namespace: 'needs',
    name: 'Needs',
    description: 'Offline test namespace with a shared list that is not there and a library that is not installed.',
    version: '4.0.0',
    schemaVersion: '1.0.0',
    docs: [ 'https://example.org/needs' ],
    tags: [ 'test' ],
    root: 'https://example.org',
    requiredServerParams: [],
    requiredLibraries: [ 'not-installed-lib' ],
    sharedLists: [ { ref: 'missingList', version: '4.0.0' } ],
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
