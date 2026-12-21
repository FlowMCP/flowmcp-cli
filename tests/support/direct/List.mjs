import { Tools } from '../../../src/helpers/Tools.mjs'


const routeParameters = [
    { 'position': { 'key': 'exact', 'value': '{{USER_PARAM}}' }, 'z': { 'primitive': 'boolean()', 'options': [] } },
    { 'position': { 'key': 'count', 'value': '{{USER_PARAM}}' }, 'z': { 'primitive': 'number()', 'options': [ 'default(3)' ] } },
    { 'position': { 'key': 'name', 'value': '{{USER_PARAM}}' } },
    { 'position': { 'key': 'format', 'value': 'json' } }
]


const calls = {
    'listParameterTypes': () => {
        const { parameters } = Tools
            .parameters( { routeParameters, 'sharedLists': null } )
        const found = Object
            .entries( parameters )
            .map( ( [ key, entry ] ) => `${ key }:${ entry.type }:${ entry.required }` )
            .join( ',' )
        const wanted = 'exact:boolean:true,count:number:false,name:string:true'
        const ok = found === wanted
        const messages = ok ? [] : [ `expected ${ wanted }, found ${ found }` ]
        return { 'result': { 'status': ok, 'codes': [], 'result': { 'failed': messages } } }
    }
}


export { calls }
