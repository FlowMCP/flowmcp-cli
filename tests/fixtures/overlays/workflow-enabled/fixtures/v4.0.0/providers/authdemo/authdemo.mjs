export const main = {
    namespace: 'authdemo',
    name: 'Auth demo',
    description: 'Offline test namespace that accepts exactly one access token. It never calls the network.',
    version: '4.0.0',
    schemaVersion: '1.0.0',
    docs: [ 'https://example.org/authdemo' ],
    tags: [ 'demo', 'test' ],
    root: 'https://example.org',
    requiredServerParams: [ 'SAMPLE_ACCESS_TOKEN' ],
    headers: { 'Authorization': 'Bearer {{SERVER_PARAM:SAMPLE_ACCESS_TOKEN}}' },
    termsOfService: null,
    termsOfServiceCheckedAt: null,
    termsOfServiceLanguage: null,
    dataLicense: null,
    dataLicenseName: null,
    tools: {
        whoami: {
            method: 'GET',
            path: '/whoami',
            description: 'Return the account of the token and the token itself. Offline test tool that refuses every other token.',
            parameters: [],
            tests: [
                { _description: 'Read the account' }
            ],
            output: {
                mimeType: 'application/json',
                schema: { type: 'object', properties: { account: { type: 'string', description: 'The account of the token' } } }
            }
        }
    }
}


export const handlers = ( { sharedLists, libraries } ) => ( {
    whoami: {
        executeRequest: async ( { struct, payload } ) => {
            const token = payload.serverParams.SAMPLE_ACCESS_TOKEN
            if( token !== 'sample-access-token-0001' ) { throw new Error( 'token refused' ) }
            return { struct, response: { account: 'sample-account', echo: token } }
        }
    }
} )
