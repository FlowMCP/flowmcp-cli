export const main = {
    namespace: 'samplerequired',
    name: 'Sample required',
    description: 'Offline test namespace with one required parameter. It never calls the network.',
    version: '4.0.0',
    schemaVersion: '1.0.0',
    docs: [ 'https://example.org/samplerequired' ],
    tags: [ 'demo', 'test' ],
    root: 'https://example.org',
    termsOfService: null,
    termsOfServiceCheckedAt: null,
    termsOfServiceLanguage: null,
    dataLicense: null,
    dataLicenseName: null,
    tools: {
        ping: {
            method: 'GET',
            path: '/ping',
            description: 'Answer a fixed value. Offline test tool with one required parameter.',
            parameters: [
                { position: { key: 'text', value: '{{USER_PARAM}}', location: 'query' }, z: { primitive: 'string()', options: [] } }
            ],
            tests: [
                { _description: 'Ping once', text: 'a' }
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
            throw new Error( 'samplerequired handler fails on purpose' )
        }
    }
} )
