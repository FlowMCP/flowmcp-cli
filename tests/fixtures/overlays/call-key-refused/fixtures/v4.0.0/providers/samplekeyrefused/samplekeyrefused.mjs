export const main = {
    namespace: 'samplekeyrefused',
    name: 'Sample key refused',
    description: 'Offline test namespace whose key is refused. It never calls the network.',
    version: '4.0.0',
    schemaVersion: '1.0.0',
    docs: [ 'https://example.org/samplekeyrefused' ],
    tags: [ 'demo', 'test' ],
    root: 'https://example.org',
    requiredServerParams: [ 'SAMPLE_REFUSED_KEY' ],
    headers: { 'X-Key': '{{SERVER_PARAM:SAMPLE_REFUSED_KEY}}' },
    termsOfService: null,
    termsOfServiceCheckedAt: null,
    termsOfServiceLanguage: null,
    dataLicense: null,
    dataLicenseName: null,
    tools: {
        ping: {
            method: 'GET',
            path: '/ping',
            description: 'Answer a fixed value. Offline test tool whose key is refused.',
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
            throw new Error( 'HTTP 401 Unauthorized' )
        }
    }
} )
