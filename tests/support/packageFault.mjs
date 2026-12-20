import { register } from 'node:module'


const fault = JSON.parse( process.env.FLOWMCP_TEST_PACKAGE_FAULT )


register( './packageHooks.mjs', { 'parentURL': import.meta.url, 'data': { fault } } )
