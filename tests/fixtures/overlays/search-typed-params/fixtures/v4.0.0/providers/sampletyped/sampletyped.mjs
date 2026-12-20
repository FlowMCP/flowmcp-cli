export const main = {
    namespace: 'sampletyped',
    name: 'Sample typed',
    description: 'Offline test namespace whose tool takes parameters of every type. It never calls the network.',
    version: '4.0.0',
    schemaVersion: '1.0.0',
    docs: [ 'https://example.org/sampletyped' ],
    tags: [ 'demo', 'test', 'cacheTtl:60' ],
    root: 'https://example.org',
    sharedLists: [ { ref: 'sampleTypedList', version: '1.0.0' } ],
    termsOfService: null,
    termsOfServiceCheckedAt: null,
    termsOfServiceLanguage: null,
    dataLicense: null,
    dataLicenseName: null,
    tools: {
        findItems: {
            method: 'POST',
            path: '/items',
            description: 'Find sample items. Offline test tool with a number, a boolean, a list, a shared list and defaults.',
            parameters: [
                { position: { key: 'count', value: '{{USER_PARAM}}', location: 'body' }, z: { primitive: 'number()', options: [] } },
                { position: { key: 'exact', value: '{{USER_PARAM}}', location: 'body' }, z: { primitive: 'boolean()', options: [] } },
                { position: { key: 'color', value: '{{USER_PARAM}}', location: 'body' }, z: { primitive: 'enum(red,green)', options: [] } },
                { position: { key: 'chain', value: '{{USER_PARAM}}', location: 'body' }, z: { primitive: 'enum({{sampleTypedList:alias}})', options: [ 'optional()' ] } },
                { position: { key: 'labels', value: '{{USER_PARAM}}', location: 'body' }, z: { primitive: 'array(string())', options: [ 'optional()' ] } },
                { position: { key: 'size', value: '{{USER_PARAM}}', location: 'body' }, z: { primitive: 'number()', options: [ 'optional()', 'default(10)' ] } },
                { position: { key: 'name', value: '{{USER_PARAM}}', location: 'body' }, z: { primitive: 'string()', options: [] } },
                { position: { key: 'format', value: 'json', location: 'body' } }
            ],
            tests: [
                { _description: 'Find two red items', count: 2, exact: true, color: 'red', name: 'a' }
            ],
            output: {
                mimeType: 'application/json',
                schema: { type: 'object', properties: { count: { type: 'number', description: 'The count as given' } } }
            }
        }
    }
}


export const handlers = ( { sharedLists, libraries } ) => ( {
    findItems: {
        executeRequest: async ( { struct, payload } ) => {
            return { struct, response: { count: payload.userParams.count } }
        }
    }
} )
