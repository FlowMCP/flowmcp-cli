export const main = {
    namespace: 'badsql', version: '4.0.0',
    resources: { items: { source: 'sqlite', mode: 'file-based', origin: 'project', name: 'bad.db',
        queries: { byName: { sql: 'SELECT * FROM items WHERE name = ?', parameters: [ { position: { key: 'bad-key' }, z: { primitive: 'string()' } } ] } } } }
}
