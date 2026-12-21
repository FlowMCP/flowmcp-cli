import { Tools } from '../../../src/helpers/Tools.mjs'


const sampleMain = {
    'tools': {
        'findItems': {
            'parameters': [
                { 'position': { 'key': 'exact', 'value': '{{USER_PARAM}}' }, 'z': { 'primitive': 'boolean()', 'options': [] } },
                { 'position': { 'key': 'format', 'value': 'json' } }
            ]
        }
    }
}


const calls = {
    'searchParameterDetailsUserOnly': () => {
        const { requiredParams, optionalParams } = Tools
            .parameterDetails( { 'main': sampleMain, 'routeName': 'findItems' } )
        const keys = requiredParams
            .concat( optionalParams )
            .map( ( detail ) => `${ detail.key }:${ detail.type }` )
        const ok = keys.join( ',' ) === 'exact:boolean'
        const messages = ok ? [] : [ `expected exact:boolean only, found ${ keys.join( ',' ) }` ]
        return { 'result': { 'status': ok, 'codes': [], 'result': { 'failed': messages } } }
    }
}


export { calls }
