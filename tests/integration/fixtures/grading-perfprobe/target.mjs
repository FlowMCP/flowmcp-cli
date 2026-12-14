// Memo 119 P1 / PRD-1.1 — perf-guard fixture.
// The resolver must compile THIS file (it declares the target namespace) and
// nothing else; the test counts the core SchemaLoader.load calls per file.
const main = {
    namespace: 'perfprobe',
    name: 'perfprobe',
    description: 'Perf-guard target schema (Memo 119 P1).',
    version: '4.0.0',
    docs: [],
    tags: [ 'test' ],
    root: 'https://example.com',
    requiredServerParams: [],
    headers: {},
    tools: {
        getThing: {
            method: 'GET',
            path: '/thing',
            description: 'Get a thing',
            parameters: [],
            tests: [ { _description: 't1' }, { _description: 't2' } ],
            output: {
                mimeType: 'application/json',
                schema: {
                    type: 'object',
                    description: 'A thing',
                    properties: {
                        ok: { type: 'string', description: 'ok flag' }
                    }
                }
            }
        }
    }
}

const handlers = {}

export { main, handlers }
