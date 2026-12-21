const content = `Start the benchmark with flowmcp workflow start benchmark:sample/tokens --session "$CLAUDE_CODE_SESSION_ID" and follow it with flowmcp workflow watch.`


export const skill = {
    name: 'start',
    version: 'flowmcp/4.0.0',
    type: 'benchmark',
    description: 'The start skill of the sample benchmark sample/tokens.',
    whenToUse: 'When an agent starts the sample benchmark sample/tokens.',
    output: 'A started run',
    content
}
