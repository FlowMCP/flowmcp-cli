export const main = {
    namespace: 'samplenotes',
    name: 'Sample Notes',
    description: 'Offline test namespace whose handler answers with data and one note, to prove that a note of the schema reaches the answer.',
    version: '4.0.0',
    schemaVersion: '1.0.0',
    docs: [ 'https://example.org/samplenotes' ],
    tags: [ 'demo', 'test' ],
    root: 'https://example.org',
    termsOfService: null,
    termsOfServiceCheckedAt: null,
    termsOfServiceLanguage: null,
    dataLicense: null,
    dataLicenseName: null,
    tools: {
        note: {
            method: 'GET',
            path: '/note',
            description: 'Answers with one item and one note. Offline test tool of the samplenotes namespace, it never calls the network.',
            parameters: [],
            tests: [
                { _description: 'Answer with a note' },
                { _description: 'Answer with a note again' }
            ],
            output: {
                mimeType: 'application/json',
                schema: { type: 'object', properties: { item: { type: 'string' } } }
            }
        }
    }
}


export const handlers = ( { sharedLists, libraries } ) => ( {
    note: {
        executeRequest: async ( { struct, payload } ) => {
            struct.messages.push( 'Sample note: the item is an example.' )
            return { struct, response: { item: 'example-item' } }
        }
    }
} )
