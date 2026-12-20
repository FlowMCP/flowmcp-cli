export const main = {
    namespace: 'keyed',
    name: 'Keyed',
    description: 'Offline test namespace that needs a key the test environment never has.',
    version: '4.0.0',
    schemaVersion: '1.0.0',
    docs: [ 'https://example.org/keyed' ],
    tags: [ 'demo', 'test' ],
    root: 'https://example.org',
    requiredServerParams: [ 'KEYED_TEST_KEY' ],
    headers: { 'X-Key': '{{SERVER_PARAM:KEYED_TEST_KEY}}' },
    termsOfService: null,
    termsOfServiceCheckedAt: null,
    termsOfServiceLanguage: null,
    dataLicense: null,
    dataLicenseName: null,
    tools: {
        secret: {
            method: 'GET',
            path: '/secret',
            description: 'Return a secret value. Offline test tool that is disabled because its key is missing.',
            parameters: [],
            tests: [
                { _description: 'Read the secret' }
            ],
            output: {
                mimeType: 'application/json',
                schema: { type: 'object', properties: { value: { type: 'string', description: 'The secret value' } } }
            }
        }
    }
}


export const handlers = ( { sharedLists, libraries } ) => ( {
    secret: {
        executeRequest: async ( { struct, payload } ) => {
            return { struct, response: { value: 'never' } }
        }
    }
} )
