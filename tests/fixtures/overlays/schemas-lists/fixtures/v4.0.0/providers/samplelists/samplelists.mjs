export const main = {
    namespace: 'samplelists',
    name: 'Sample lists',
    description: 'Offline test namespace that refers to a shared list that does not exist. It never calls the network.',
    version: '4.0.0',
    schemaVersion: '1.0.0',
    docs: [ 'https://example.org/samplelists' ],
    tags: [ 'demo', 'test' ],
    root: 'https://example.org',
    sharedLists: [ { ref: 'sampleMissingList', version: '1.0.0' } ],
    termsOfService: null,
    termsOfServiceCheckedAt: null,
    termsOfServiceLanguage: null,
    dataLicense: null,
    dataLicenseName: null,
    tools: {
        ping: {
            method: 'GET',
            path: '/ping',
            description: 'Answer a fixed value. Offline test tool that refers to a missing shared list.',
            parameters: [],
            tests: [
                { _description: 'Ping once' }
            ],
            output: {
                mimeType: 'application/json',
                schema: { type: 'object', properties: { value: { type: 'string', description: 'A fixed value' } } }
            }
        }
    }
}


export const handlers = ( { sharedLists, libraries } ) => ( {
    ping: {
        executeRequest: async ( { struct, payload } ) => {
            return { struct, response: { value: 'pong' } }
        }
    }
} )
