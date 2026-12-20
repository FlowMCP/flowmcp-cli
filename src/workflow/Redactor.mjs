class Redactor {
    #minLength
    #replacement
    #known
    #tooShort
    #hits


    constructor( { minLength, replacement } ) {
        this.#minLength = minLength
        this.#replacement = replacement
        this.#known = []
        this.#tooShort = []
        this.#hits = []
    }


    static create( { secrets, minLength, replacement } ) {
        const redactor = new Redactor( { minLength, replacement } )
        secrets
            .forEach( ( { name, value } ) => redactor.add( { name, value } ) )
        return { redactor }
    }


    add( { name, value } ) {
        if( typeof value !== 'string' || value.length === 0 ) { return { 'added': false } }
        if( value.length < this.#minLength ) {
            if( this.#tooShort.includes( name ) === false ) { this.#tooShort.push( name ) }
            return { 'added': false }
        }
        const { forms } = Redactor
            .#forms( { value } )
        const fresh = forms
            .filter( ( form ) => this.#known.some( ( entry ) => entry.form === form ) === false )
            .map( ( form ) => ( { name, form } ) )
        this.#known = this.#known
            .concat( fresh )
            .sort( ( a, b ) => b.form.length - a.form.length )
        return { 'added': true }
    }


    hits() {
        return { 'hits': this.#hits.length, 'names': Array.from( new Set( this.#hits ) ).sort() }
    }


    text( { text } ) {
        const found = []
        const redacted = this.#known
            .reduce( ( current, { name, form } ) => {
                if( current.includes( form ) === false ) { return current }
                found.push( name )
                return current.split( form ).join( this.#replacement.replace( '{name}', name ) )
            }, text )
        this.#hits = this.#hits
            .concat( found )
        return { 'text': redacted, 'found': found }
    }


    tooShort() {
        return { 'names': Array.from( this.#tooShort ).sort() }
    }


    value( { value } ) {
        const serialized = JSON.stringify( value )
        const { text, found } = this
            .text( { 'text': serialized } )
        return { 'value': JSON.parse( text ), found }
    }


    static #forms( { value } ) {
        const candidates = [
            value,
            encodeURIComponent( value ),
            Buffer.from( value, 'utf8' ).toString( 'base64' ),
            Buffer.from( value, 'utf8' ).toString( 'base64url' ),
            JSON.stringify( value ).slice( 1, -1 )
        ]
        const forms = Array
            .from( new Set( candidates ) )
        return { forms }
    }
}


export { Redactor }
