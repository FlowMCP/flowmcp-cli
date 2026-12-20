export const main = {
    namespace: 'sampleprompts',
    name: 'Sample prompts',
    description: 'Offline test namespace with one provider prompt. It never calls the network.',
    version: '4.0.0',
    schemaVersion: '1.0.0',
    docs: [ 'https://example.org/sampleprompts' ],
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
            description: 'Return the given text unchanged. Offline test tool of the sample prompts namespace.',
            parameters: [
                { position: { key: 'text', value: '{{USER_PARAM}}', location: 'query' }, z: { primitive: 'string()', options: [ 'optional()', 'default(hello)' ] } }
            ],
            tests: [
                { _description: 'Echo a text', text: 'a' }
            ],
            output: {
                mimeType: 'application/json',
                schema: { type: 'object', properties: { text: { type: 'string', description: 'The text as given' } } }
            }
        }
    },
    prompts: {
        greeting: {
            name: 'greeting',
            version: 'flowmcp-prompt/1.0.0',
            namespace: 'sampleprompts',
            description: 'Greet someone by echoing the name.',
            dependsOn: [ 'echo' ],
            references: [],
            contentFile: './prompts/greeting.mjs'
        }
    }
}


export const handlers = ( { sharedLists, libraries } ) => ( {
    echo: {
        executeRequest: async ( { struct, payload } ) => {
            return { struct, response: { text: payload.userParams.text } }
        }
    }
} )
