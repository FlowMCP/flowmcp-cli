export const main = {
    namespace: 'sampleprompt',
    name: 'Sample prompt',
    description: 'Offline test namespace whose prompt content file does not exist. It never calls the network.',
    version: '4.0.0',
    schemaVersion: '1.0.0',
    docs: [ 'https://example.org/sampleprompt' ],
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
            description: 'Answer a fixed value. Offline test tool of the sample prompt namespace.',
            parameters: [],
            tests: [
                { _description: 'Ping once' }
            ],
            output: {
                mimeType: 'application/json',
                schema: { type: 'object', properties: { value: { type: 'string', description: 'A fixed value' } } }
            }
        }
    },
    prompts: {
        lost: {
            name: 'lost',
            version: 'flowmcp-prompt/1.0.0',
            namespace: 'sampleprompt',
            description: 'Prompt whose content file does not exist.',
            dependsOn: [ 'ping' ],
            references: [],
            contentFile: './prompts/lost.mjs'
        }
    }
}


export const handlers = ( { sharedLists, libraries } ) => ( {
    ping: {
        executeRequest: async ( { struct, payload } ) => {
            return { struct, response: { value: 'pong' } }
        }
    }
} )
