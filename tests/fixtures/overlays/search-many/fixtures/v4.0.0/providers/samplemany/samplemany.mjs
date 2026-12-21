const tool = ( { path } ) => ( {
    method: 'GET',
    path,
    description: 'Returns one manyfold item. Offline test tool of the samplemany namespace, it never calls the network.',
    parameters: [],
    tests: [
        { _description: 'Read one manyfold item' },
        { _description: 'Read one manyfold item again' }
    ],
    output: {
        mimeType: 'application/json',
        schema: { type: 'object', properties: {} }
    }
} )


export const main = {
    namespace: 'samplemany',
    name: 'Sample Many',
    description: 'Offline test namespace with eleven manyfold tools, to prove the notice for more matches than one answer shows.',
    version: '4.0.0',
    schemaVersion: '1.0.0',
    docs: [ 'https://example.org/samplemany' ],
    tags: [ 'demo', 'test' ],
    root: 'https://example.org',
    termsOfService: null,
    termsOfServiceCheckedAt: null,
    termsOfServiceLanguage: null,
    dataLicense: null,
    dataLicenseName: null,
    tools: {
        itemOne: tool( { path: '/one' } ),
        itemTwo: tool( { path: '/two' } ),
        itemThree: tool( { path: '/three' } ),
        itemFour: tool( { path: '/four' } ),
        itemFive: tool( { path: '/five' } ),
        itemSix: tool( { path: '/six' } ),
        itemSeven: tool( { path: '/seven' } ),
        itemEight: tool( { path: '/eight' } ),
        itemNine: tool( { path: '/nine' } ),
        itemTen: tool( { path: '/ten' } ),
        itemEleven: tool( { path: '/eleven' } )
    }
}
