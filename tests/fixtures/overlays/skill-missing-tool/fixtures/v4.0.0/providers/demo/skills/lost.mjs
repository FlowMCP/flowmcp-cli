const content = `
## When to use

Use this skill to greet someone with {{tool:nope}}.

## Step 1: Echo the name — {{tool:nope}}

Call {{tool:nope}} with the text {{input:name}}.
`


export const skill = {
    name: 'lost',
    version: 'flowmcp/4.0.0',
    type: 'namespace',
    whenToUse: 'When someone should be greeted by name.',
    description: 'Greet someone by echoing the name with the demo tool.',
    requires: {
        tools: [ 'nope' ],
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
