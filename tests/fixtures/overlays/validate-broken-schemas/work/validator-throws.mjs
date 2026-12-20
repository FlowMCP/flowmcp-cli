export const main = {
    namespace: 'samplecheck',
    name: 'Sample check',
    description: 'Offline test schema whose tool entry is null, so the validator throws.',
    version: '4.0.0',
    schemaVersion: '1.0.0',
    docs: [ 'https://example.org/samplecheck' ],
    tags: [ 'demo', 'test' ],
    root: 'https://example.org',
    tools: { ping: null }
}
