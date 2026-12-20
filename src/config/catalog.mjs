const catalogConfig = {
    'orphanFolders': [ '_lists', 'providers' ],
    'orphanSkip': [ '_shared', 'prompts', 'resources', 'skills' ],
    'requiredFields': [ [ 'name', 'string' ], [ 'version', 'string' ], [ 'description', 'string' ], [ 'schemaSpec', 'string' ], [ 'shared', 'array' ], [ 'schemas', 'array' ], [ 'agents', 'array' ] ],
    'specVersions': [ '4.0.0' ],
    'topNamespaces': 3
}


export { catalogConfig }
