export const benchmark = {
    format: 'flowmcp-benchmark',
    formatVersion: '0.1.0-experimental',
    namespace: 'sample',
    name: 'tokens',
    version: '0.1.0',
    description: 'Offline sample: one tool call that needs a stored token.',
    parts: {
        workflow: 'workflow.mjs',
        benchmark: 'benchmark.mjs',
        converter: 'converter.mjs',
        report: 'report/report.mjs',
        skills: [ 'start', 'report' ]
    }
}
