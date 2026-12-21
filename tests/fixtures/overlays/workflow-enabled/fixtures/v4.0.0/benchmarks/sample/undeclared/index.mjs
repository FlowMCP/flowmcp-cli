export const benchmark = {
    format: 'flowmcp-benchmark',
    formatVersion: '0.1.0-experimental',
    namespace: 'sample',
    name: 'undeclared',
    version: '0.1.0',
    description: 'Offline sample: a tool call whose token is not declared.',
    parts: {
        workflow: 'workflow.mjs',
        benchmark: 'benchmark.mjs',
        converter: 'converter.mjs',
        report: 'report/report.mjs',
        skills: [ 'start', 'report' ]
    }
}
