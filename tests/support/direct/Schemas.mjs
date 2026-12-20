import { Schemas } from '../../../src/helpers/Schemas.mjs'
import { createErrorManager, fromErrors } from './shared.mjs'


const schemasHelper = () => {
    const { errorManager } = createErrorManager()
    const schemas = new Schemas( { errorManager, 'environmentManager': null } )
    return { schemas }
}


const calls = {
    'schemasResolveNoSource': () => {
        const { schemas } = schemasHelper()
        const { status, errors } = schemas
            .resolve( { 'ref': 'items.mjs' } )
        return fromErrors( { status, errors } )
    },
    'schemasSharedListsNoFolder': async () => {
        const { schemas } = schemasHelper()
        const main = { 'namespace': 'samplelists', 'sharedLists': [ { 'ref': 'demoList', 'version': '1.0.0' } ] }
        const { status, errors } = await schemas
            .sharedLists( { main, 'listsFolder': null } )
        return fromErrors( { status, errors } )
    }
}


export { calls }
