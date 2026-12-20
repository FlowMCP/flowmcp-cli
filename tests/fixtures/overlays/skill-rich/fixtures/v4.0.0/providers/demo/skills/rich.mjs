const content = `
## When to use

Use this skill to try every field of a skill with {{tool:echo}} and {{tool:demo/tool/echo:call}}.

## Step 1

Read {{prefill:echo}} and call {{tool:demo/echo}} with {{input:mode}}.
`


export const skill = {
    name: 'rich',
    version: 'flowmcp/4.0.0',
    type: 'namespace',
    whenToUse: 'When a test needs a skill with every field set.',
    description: 'Sample skill with resources, external needs, an enum input and prefill calls.',
    requires: {
        tools: [ 'echo', 'demo/tool/echo:call', 'demo/echo' ],
        resources: [ 'sample-resource' ],
        external: [ 'sample-service' ]
    },
    input: [
        {
            key: 'mode',
            type: 'enum',
            values: [ 'short', 'long' ],
            description: 'Length of the answer | short or long',
            required: false
        },
        {
            key: 'text',
            type: 'string',
            description: 'Text to echo',
            required: true
        }
    ],
    prefill: [
        { tool: 'echo', params: { text: 'sample' } },
        { tool: 'echo' },
        { tool: 'sample/tool/nothing' }
    ],
    output: 'One line with the echoed text.',
    content
}
