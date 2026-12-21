class Answer {
    static #types = [ 'array', 'boolean', 'number', 'object', 'string' ]
    static #keys = {
        'array': [ 'type', 'items', 'minItems', 'maxItems', 'nullable' ],
        'boolean': [ 'type', 'nullable' ],
        'number': [ 'type', 'nullable' ],
        'object': [ 'type', 'properties', 'required', 'nullable' ],
        'string': [ 'type', 'enum', 'nullable' ]
    }


    static schemaProblems( { schema, path } ) {
        const isObject = ( item ) => item !== null && typeof item === 'object' && Array.isArray( item ) === false
        if( isObject( schema ) === false || Answer.#types.includes( schema[ 'type' ] ) === false ) {
            return { 'problems': [ `${ path }: type must be one of ${ Answer.#types.join( ', ' ) }` ] }
        }
        const type = schema[ 'type' ]
        const unknown = Object
            .keys( schema )
            .filter( ( key ) => Answer.#keys[ type ].includes( key ) === false )
            .map( ( key ) => `${ path }: unknown key '${ key }' for type ${ type }` )
        const { problems: own } = Answer
            .#ownProblems( { schema, path, isObject } )
        return { 'problems': unknown.concat( own ) }
    }


    static check( { schema, value, path } ) {
        const { kind } = Answer
            .#kindOf( { value } )
        if( kind === 'null' && schema[ 'nullable' ] === true ) { return { 'problems': [] } }
        if( kind !== schema[ 'type' ] ) { return { 'problems': [ `${ path }: expected ${ schema[ 'type' ] }, found ${ kind }` ] } }
        if( kind === 'string' ) {
            const allowed = Array.isArray( schema[ 'enum' ] ) === false || schema[ 'enum' ].includes( value )
            return { 'problems': allowed ? [] : [ `${ path }: '${ value }' is not one of ${ schema[ 'enum' ].join( ', ' ) }` ] }
        }
        if( kind === 'array' ) { return Answer.#checkArray( { schema, value, path } ) }
        if( kind === 'object' ) { return Answer.#checkObject( { schema, value, path } ) }
        return { 'problems': [] }
    }


    static #ownProblems( { schema, path, isObject } ) {
        const type = schema[ 'type' ]
        if( Object.hasOwn( schema, 'nullable' ) && typeof schema[ 'nullable' ] !== 'boolean' ) { return { 'problems': [ `${ path }: nullable must be true or false` ] } }
        if( type === 'string' && Object.hasOwn( schema, 'enum' ) ) {
            const valid = Array.isArray( schema[ 'enum' ] ) && schema[ 'enum' ].length > 0 && schema[ 'enum' ].every( ( item ) => typeof item === 'string' )
            return { 'problems': valid ? [] : [ `${ path }: enum must be a list of texts` ] }
        }
        if( type === 'array' ) {
            const counts = [ 'minItems', 'maxItems' ]
                .filter( ( key ) => Object.hasOwn( schema, key ) && ( Number.isInteger( schema[ key ] ) === false || schema[ key ] < 0 ) )
                .map( ( key ) => `${ path }: ${ key } must be a whole number` )
            if( Object.hasOwn( schema, 'items' ) === false ) { return { 'problems': counts.concat( [ `${ path }: items missing` ] ) } }
            const { problems } = Answer
                .schemaProblems( { 'schema': schema[ 'items' ], 'path': `${ path }.items` } )
            return { 'problems': counts.concat( problems ) }
        }
        if( type === 'object' ) {
            if( isObject( schema[ 'properties' ] ) === false ) { return { 'problems': [ `${ path }: properties missing` ] } }
            const required = Array.isArray( schema[ 'required' ] ) ? schema[ 'required' ] : []
            const unknownRequired = required
                .filter( ( key ) => Object.hasOwn( schema[ 'properties' ], key ) === false )
                .map( ( key ) => `${ path }: required '${ key }' is not a property` )
            const nested = Object
                .entries( schema[ 'properties' ] )
                .flatMap( ( [ key, inner ] ) => Answer.schemaProblems( { 'schema': inner, 'path': `${ path }.${ key }` } ).problems )
            return { 'problems': unknownRequired.concat( nested ) }
        }
        return { 'problems': [] }
    }


    static #checkArray( { schema, value, path } ) {
        const counts = [
            [ Number.isInteger( schema[ 'minItems' ] ) && value.length < schema[ 'minItems' ], `${ path }: at least ${ schema[ 'minItems' ] } item(s)` ],
            [ Number.isInteger( schema[ 'maxItems' ] ) && value.length > schema[ 'maxItems' ], `${ path }: at most ${ schema[ 'maxItems' ] } item(s)` ]
        ]
            .filter( ( [ broken ] ) => broken )
            .map( ( [ , problem ] ) => problem )
        const items = value
            .flatMap( ( item, index ) => Answer.check( { 'schema': schema[ 'items' ], 'value': item, 'path': `${ path }[${ index }]` } ).problems )
        return { 'problems': counts.concat( items ) }
    }


    static #checkObject( { schema, value, path } ) {
        const required = Array.isArray( schema[ 'required' ] ) ? schema[ 'required' ] : []
        const missing = required
            .filter( ( key ) => Object.hasOwn( value, key ) === false )
            .map( ( key ) => `${ path }.${ key }: missing` )
        const unknown = Object
            .keys( value )
            .filter( ( key ) => Object.hasOwn( schema[ 'properties' ], key ) === false )
            .map( ( key ) => `${ path }.${ key }: not expected` )
        const inner = Object
            .entries( value )
            .filter( ( [ key ] ) => Object.hasOwn( schema[ 'properties' ], key ) )
            .flatMap( ( [ key, item ] ) => Answer.check( { 'schema': schema[ 'properties' ][ key ], 'value': item, 'path': `${ path }.${ key }` } ).problems )
        return { 'problems': missing.concat( unknown, inner ) }
    }


    static #kindOf( { value } ) {
        if( Array.isArray( value ) ) { return { 'kind': 'array' } }
        if( value === null ) { return { 'kind': 'null' } }
        return { 'kind': typeof value }
    }
}


export { Answer }
