export const main = {
    namespace: 'samplefails',
    name: 'Sample fails',
    description: 'Offline test namespace whose handler fails. It never calls the network.',
    version: '4.0.0',
    schemaVersion: '1.0.0',
    docs: [ 'https://example.org/samplefails' ],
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
            description: 'Answer a fixed value. Offline test tool whose handler fails.',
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
            throw new Error( 'samplefails handler fails on purpose' )
        }
    }
} )
