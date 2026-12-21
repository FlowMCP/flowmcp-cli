export const benchmark = {
    format: 'flowmcp-benchmark',
    formatVersion: '0.1.0-experimental',
    namespace: 'sample',
    name: 'bench',
    version: '0.1.0',
    description: 'Offline sample benchmark with two subagents and an evaluation of the session.',
    parts: {
        workflow: 'workflow.mjs',
        benchmark: 'benchmark.mjs',
        converter: 'converter.mjs',
        report: 'report/report.mjs',
        skills: [ 'start', 'report' ]
    }
}
