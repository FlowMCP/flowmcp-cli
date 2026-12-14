export const main = {
    namespace: 'notesecho',
    name: 'NotesEcho',
    description: 'Answers with data and two coded messages',
    version: '4.0.0',
    docs: [],
    tags: [ 'test' ],
    root: 'https://example.invalid',
    requiredServerParams: [],
    headers: {},
    tools: {
        echo: {
            method: 'GET',
            description: 'Answer with data, an INFO and a WARNING',
            path: '/echo',
            parameters: []
        }
    }
}


export const handlers = ( { environmentManager } ) => {
    const config = {
        errorCodes: {
            'NOTESECHO-001': { severity: 'INFO', message: 'nothing matched' },
            'NOTESECHO-002': { severity: 'WARNING', message: 'value passed on as given', detail: " '{value}'" }
        },
        resources: {},
        settings: {}
    }
    const { errorManager } = environmentManager
        .createManagers( { config } )

    return {
        echo: {
            executeRequest: async ( { struct } ) => {
                errorManager.raise( { struct, code: 'NOTESECHO-001' } )
                errorManager.raise( { struct, code: 'NOTESECHO-002', values: { value: 'Foo' } } )
                struct.data = { ok: true }

                return { struct }
            }
        }
    }
}
