import { startGuard } from './support/guard.mjs'
import { runStructure } from './support/structure.mjs'
import { runEnvironment } from './support/environment.mjs'
import { runSuite } from './support/suite.mjs'


const guard = startGuard()
runStructure()
runEnvironment()
runSuite( { 'tier': 'full' } )
guard.check()
