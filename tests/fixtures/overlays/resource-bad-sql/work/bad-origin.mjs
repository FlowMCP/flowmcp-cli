export const main = {
    namespace: 'badorigin', version: '4.0.0',
    resources: { items: { source: 'sqlite', mode: 'file-based', origin: 'nowhere', name: 'x.db',
        queries: { byName: { sql: 'SELECT * FROM items WHERE name = ?', parameters: [ { position: { key: 'name' }, z: { primitive: 'string()' } } ] } } } }
}
