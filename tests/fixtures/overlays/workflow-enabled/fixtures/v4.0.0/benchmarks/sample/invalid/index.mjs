export const benchmark = {
    format: 'flowmcp-benchmark',
    formatVersion: '0.1.0-experimental',
    namespace: 'sample',
    name: 'invalid',
    version: '0.1.0',
    description: 'Offline sample whose workflow file is invalid.',
    parts: {
        workflow: 'workflow.mjs',
        benchmark: 'benchmark.mjs',
        converter: 'converter.mjs',
        report: 'report/report.mjs',
        skills: [ 'start', 'report' ]
    }
}
