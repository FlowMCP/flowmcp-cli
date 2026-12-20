export const main = {
    namespace: 'ressparse', version: '4.0.0',
    resources: {
        plain: { source: 'sqlite', mode: 'file-based', origin: 'project', name: 'sparse-plain.db' },
        loose: { source: 'sqlite', mode: 'file-based', origin: 'project', name: 'sparse-loose.db',
            queries: {
                countAll: { sql: 'SELECT 1' },
                byKey: { sql: 'SELECT * FROM notes WHERE key = ?', parameters: [ { position: { key: 'key' } }, { other: 'sample' } ] }
            } },
        seeded: { source: 'sqlite', mode: 'file-based', origin: 'project', name: 'sparse-seeded.db',
            queries: { getSchema: { sql: 'CREATE TABLE notes ( key TEXT )' } } }
    }
}
