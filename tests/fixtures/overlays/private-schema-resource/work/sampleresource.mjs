export const main = {
    namespace: 'sampleresource',
    name: 'Sample resource',
    description: 'Offline resource namespace. Its database file does not exist.',
    version: '4.0.0',
    schemaVersion: '1.0.0',
    docs: [ 'https://example.org/sampleresource' ],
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
            mode: 'file-based',
            origin: 'project',
            name: 'sample-missing.db',
            database: 'sample-missing.db',
            description: 'Items of the test database, which does not exist.',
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
