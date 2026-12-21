export const benchmark = {
    format: 'flowmcp-benchmark',
    formatVersion: '0.1.0-experimental',
    namespace: 'sample',
    name: 'flow',
    version: '0.1.0',
    description: 'Offline sample: one tool call, a computed value, a gate and a skipped step.',
    parts: {
        workflow: 'workflow.mjs',
        benchmark: 'benchmark.mjs',
        converter: 'converter.mjs',
        report: 'report/report.mjs',
        skills: [ 'start', 'report' ]
    }
}
