const content = `Start the benchmark with flowmcp workflow start benchmark:sample/undeclared --session "$CLAUDE_CODE_SESSION_ID" and follow it with flowmcp workflow watch.`


export const skill = {
    name: 'start',
    version: 'flowmcp/4.0.0',
    type: 'benchmark',
    description: 'The start skill of the sample benchmark sample/undeclared.',
    whenToUse: 'When an agent starts the sample benchmark sample/undeclared.',
    output: 'A started run',
    content
}
