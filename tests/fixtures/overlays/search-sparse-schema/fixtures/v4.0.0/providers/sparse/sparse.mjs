export const main = {
    'namespace': 'sparse',
    'name': 'Sample sparse schema',
    'version': '4.0.0',
    'root': 'https://example.com',
    'tools': {
        'bareTool': { 'path': '/bare' },
        'looseTool': { 'method': 'post', 'path': '/loose', 'parameters': [ { 'position': { 'key': 'q', 'value': '{{USER_PARAM}}', 'location': 'query' } } ] }
    },
    'resources': {
        'notes': {
            'source': 'sqlite',
            'mode': 'in-memory',
            'origin': 'global',
            'name': 'sparse-notes.db',
            'queries': {
                'findNote': { 'sql': 'SELECT 1', 'parameters': [ { 'position': { 'key': 'k', 'value': '{{USER_PARAM}}', 'location': 'query' } } ] }
            }
        }
    }
}
