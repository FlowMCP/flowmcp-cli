export const main = {
    namespace: 'demotwo',
    name: 'Demo two',
    description: 'Offline demo namespace for the CLI tests. The handler answers itself and never calls the network.',
    version: '4.0.0',
    schemaVersion: '1.0.0',
    docs: [ 'https://example.org/demo' ],
    tags: [ 'demo', 'test' ],
    root: 'https://example.org',
    termsOfService: null,
    termsOfServiceCheckedAt: null,
    termsOfServiceLanguage: null,
    dataLicense: null,
    dataLicenseName: null,
    tools: {
        echo: {
            method: 'GET',
            path: '/echo',
            description: 'Return the given text and mode unchanged. Offline test tool of the demo namespace, it never calls the network.',
            parameters: [
                { position: { key: 'text', value: '{{USER_PARAM}}', location: 'query' }, z: { primitive: 'string()', options: [ 'optional()', 'default(hello)' ] } },
                { position: { key: 'mode', value: '{{USER_PARAM}}', location: 'query' }, z: { primitive: 'enum(plain,upper)', options: [ 'optional()', 'default(plain)' ] } }
            ],
            tests: [
                { _description: 'Echo a plain text', text: 'a' },
                { _description: 'Echo an upper text', text: 'b', mode: 'upper' }
            ],
            output: {
                mimeType: 'application/json',
                schema: {
                    type: 'object',
                    properties: {
                        text: { type: 'string', description: 'The text as given' },
                        mode: { type: 'string', description: 'The mode as given' }
                    }
                }
            }
        }
    }
}


export const handlers = ( { sharedLists, libraries } ) => ( {
    echo: {
        executeRequest: async ( { struct, payload } ) => {
            const { text, mode } = payload.userParams
            return { struct, response: { text, mode } }
        }
    }
} )
