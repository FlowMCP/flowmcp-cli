export const main = {
    namespace: 'stall',
    name: 'Stall',
    description: 'Offline test namespace whose handler never answers, to prove the time limit per tool call.',
    version: '4.0.0',
    schemaVersion: '1.0.0',
    docs: [ 'https://example.org/stall' ],
    tags: [ 'demo', 'test' ],
    root: 'https://example.org',
    termsOfService: null,
    termsOfServiceCheckedAt: null,
    termsOfServiceLanguage: null,
    dataLicense: null,
    dataLicenseName: null,
    tools: {
        wait: {
            method: 'GET',
            path: '/wait',
            description: 'Never answers. Offline test tool of the stall namespace, it never calls the network.',
            parameters: [],
            tests: [
                { _description: 'Wait without an answer' },
                { _description: 'Wait again without an answer' }
            ],
            output: {
                mimeType: 'application/json',
                schema: { type: 'object', properties: {} }
            }
        }
    }
}


export const handlers = ( { sharedLists, libraries } ) => ( {
    wait: {
        executeRequest: async ( { struct, payload } ) => {
            const never = new Promise( () => {} )
            await never
            return { struct, response: {} }
        }
    }
} )
