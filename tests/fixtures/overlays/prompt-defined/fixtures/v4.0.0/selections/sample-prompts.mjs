export const selection = {
    namespace: 'sampleprompts',
    name: 'sample-prompts',
    version: '1.0.0',
    description: 'Selection with one provider prompt.',
    whenToUse: 'Use when a test needs a prompt.',
    tools: [ 'sampleprompts/tool/echo' ],
    prompts: [ 'sampleprompts/prompt/greeting' ]
}
