export const main = {
    namespace: 'res', version: '4.0.0',
    resources: { items: { source: 'sqlite', mode: 'file-based', origin: 'project', name: 'items.db',
        queries: { byName: { sql: 'SELECT * FROM items WHERE name = ?', parameters: [ { position: { key: 'name' }, z: { primitive: 'string()' } }, { position: { key: 'size' }, z: { primitive: 'number()' } } ] } } } }
}
