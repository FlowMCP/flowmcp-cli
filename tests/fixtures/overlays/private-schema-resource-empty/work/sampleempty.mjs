export const main = {
    namespace: 'sampleempty',
    name: 'Sample empty',
    description: 'Offline resource namespace. Its database file exists but holds no table.',
    version: '4.0.0',
    schemaVersion: '1.0.0',
    docs: [ 'https://example.org/sampleempty' ],
    tags: [ 'demo', 'test' ],
    root: 'https://example.org',
    termsOfService: null,
    termsOfServiceCheckedAt: null,
    termsOfServiceLanguage: null,
    dataLicense: null,
    dataLicenseName: null,
    tools: {},
    resources: {
        items: {
            source: 'sqlite',
            origin: 'project',
            name: 'sample-empty.db',
            database: 'sample-empty.db',
            description: 'Items of the test database, which is empty.',
            queries: {
                byName: {
                    description: 'Find an item by name.',
                    sql: 'SELECT * FROM items WHERE name = ?',
                    parameters: [ { position: { key: 'name', value: '{{USER_PARAM}}' }, z: { primitive: 'string()' } } ],
                    output: { mimeType: 'application/json', schema: { type: 'array', items: { type: 'object' } } }
                }
            }
        }
    }
}
