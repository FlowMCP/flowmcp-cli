const content = `
## When to use

Use this skill to greet someone with {{tool:echo}}.

## Step 1: Echo the name — {{tool:echo}}

Call {{tool:echo}} with the text {{input:name}}.
`


export const skill = {
    name: 'greet',
    version: 'flowmcp/4.0.0',
    type: 'namespace',
    whenToUse: 'When someone should be greeted by name.',
    description: 'Greet someone by echoing the name with the demo tool.',
    requires: {
        tools: [ 'echo' ],
        resources: [],
        external: []
    },
    input: [
        {
            key: 'name',
            type: 'string',
            description: 'Name of the person to greet',
            required: true
        }
    ],
    output: 'One line with the greeting.',
    content
}
