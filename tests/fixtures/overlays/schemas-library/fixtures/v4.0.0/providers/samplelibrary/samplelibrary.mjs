export const main = {
    namespace: 'samplelibrary',
    name: 'Sample library',
    description: 'Offline test namespace that needs a library that is not installed. It never calls the network.',
    version: '4.0.0',
    schemaVersion: '1.0.0',
    docs: [ 'https://example.org/samplelibrary' ],
    tags: [ 'demo', 'test' ],
    root: 'https://example.org',
    requiredLibraries: [ 'sample-missing-library' ],
    termsOfService: null,
    termsOfServiceCheckedAt: null,
    termsOfServiceLanguage: null,
    dataLicense: null,
    dataLicenseName: null,
    tools: {
        ping: {
            method: 'GET',
            path: '/ping',
            description: 'Answer a fixed value. Offline test tool that needs a missing library.',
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
