export const main = {
    namespace: 'cached',
    name: 'Cached',
    description: 'Offline sample namespace with a cached tool. The handler answers itself and never calls the network.',
    version: '4.0.0',
    schemaVersion: '1.0.0',
    docs: [ 'https://example.org/cached' ],
    tags: [ 'sample', 'cacheTtl3600' ],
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
            description: 'Return the given text unchanged and keep the answer in the cache. Offline sample tool.',
            parameters: [
                { position: { key: 'text', value: '{{USER_PARAM}}', location: 'query' }, z: { primitive: 'string()', options: [] } }
            ],
            preload: { enabled: true, ttl: 3600, description: 'Sample answers stay valid for one hour.' },
            tests: [
                { _description: 'Echo a sample text', text: 'a' }
            ]
        }
    }
}


export const handlers = ( { sharedLists, libraries } ) => ( {
    echo: {
        executeRequest: async ( { struct, payload } ) => {
            const { text } = payload.userParams
            return { struct, response: { text } }
        }
    }
} )
