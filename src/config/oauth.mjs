const oauthConfig = {
    'experimental': true,
    'supported': [ 'oauth2' ],
    'planned': [ 'oauth2-discovery', 'atproto' ],
    'quirks': [ 'access_type', 'include_granted_scopes', 'prompt' ],
    'templates': {
        'oauth2': {
            'version': '0.1.0',
            'description': 'Authorization code login with a loopback receiver. Fixed steps; a login entry fills only the params.',
            'header': {
                'type': 'login',
                'verification': false,
                'harness': 'any',
                'resumable': false,
                'limits': { 'runMinutes': 15 }
            },
            'params': {
                'required': {
                    'provides':     { 'type': 'serverParamName', 'default': null, 'description': 'Name of the server param this login fills, e.g. EXAMPLE_ACCESS_TOKEN.' },
                    'authorizeUrl': { 'type': 'providerUrl', 'default': null, 'description': 'Authorization endpoint of the provider (https, or http on 127.0.0.1 for tests).' },
                    'tokenUrl':     { 'type': 'providerUrl', 'default': null, 'description': 'Token endpoint of the provider (https, or http on 127.0.0.1 for tests).' },
                    'clientId':     { 'type': 'string', 'default': null, 'description': 'Client id of the app; may be {{env:NAME}}.' },
                    'clientAuth':   { 'type': 'enum', 'values': [ 'body', 'basic', 'none' ], 'default': null, 'description': 'How the client proves itself on the token request: id and secret in the form body, as a Basic header, or id only (public client with PKCE). body and basic need clientSecret; none forbids it.' },
                    'scopes':       { 'type': 'stringList', 'default': null, 'description': 'Scopes, as narrow as possible.' },
                    'probe':        { 'type': 'toolId', 'default': null, 'description': 'Cheap tool call that needs the token and proves it works.' }
                },
                'optional': {
                    'pkce':           { 'type': 'enum', 'values': [ 'S256', 'none' ], 'default': 'S256', 'description': 'Proof key for the code exchange.' },
                    'clientSecret':   { 'type': 'envReference', 'default': null, 'description': 'Only as {{env:NAME}}; the .env is read, never written.' },
                    'redirect':       { 'type': 'enum', 'values': [ 'loopback-any-port', 'loopback-registered-port', 'https' ], 'default': 'loopback-any-port', 'description': 'Where the provider sends the browser back.' },
                    'port':           { 'type': 'port', 'default': null, 'description': 'Fixed loopback port; needed for loopback-registered-port and https.' },
                    'redirectUrl':    { 'type': 'providerUrl', 'default': null, 'description': 'Registered https address that forwards to the loopback port; needed for https.' },
                    'receiveSeconds': { 'type': 'integer', 'min': 30, 'max': 600, 'default': 300, 'description': 'How long the receiver waits for the browser.' },
                    'refresh':        { 'type': 'boolean', 'default': true, 'description': 'Renew an expired token with the refresh token, without the browser.' },
                    'quirks':         { 'type': 'quirks', 'default': null, 'description': 'Fixed extra parameters of the authorization address; allowed keys are listed in quirks.' }
                }
            },
            'steps': [
                { 'id': 'receive', 'kind': 'receive', 'progress': 'lines', 'resumable': false, 'verification': { 'checks': [] }, 'route': '/callback' },
                { 'id': 'exchange', 'kind': 'exchange', 'progress': 'lines', 'resumable': false, 'verification': { 'checks': [] } },
                { 'id': 'verify', 'kind': 'verify', 'progress': 'lines', 'resumable': false, 'verification': { 'checks': [] } },
                { 'id': 'commit', 'kind': 'commit', 'progress': 'lines', 'resumable': false, 'verification': { 'checks': [] } }
            ]
        }
    }
}


export { oauthConfig }
