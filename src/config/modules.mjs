import { Allowlist } from '../modules/Allowlist.mjs'
import { Cache } from '../modules/Cache.mjs'
import { Call } from '../modules/Call.mjs'
import { Catalog } from '../modules/Catalog.mjs'
import { Doctor } from '../modules/Doctor.mjs'
import { Env } from '../modules/Env.mjs'
import { GradingConsume } from '../modules/GradingConsume.mjs'
import { GradingDeterministic } from '../modules/GradingDeterministic.mjs'
import { GradingEmit } from '../modules/GradingEmit.mjs'
import { GradingStatus } from '../modules/GradingStatus.mjs'
import { GradingTarget } from '../modules/GradingTarget.mjs'
import { Help } from '../modules/Help.mjs'
import { Init } from '../modules/Init.mjs'
import { List } from '../modules/List.mjs'
import { Lists } from '../modules/Lists.mjs'
import { Migrate } from '../modules/Migrate.mjs'
import { PrivateSchema } from '../modules/PrivateSchema.mjs'
import { Prompt } from '../modules/Prompt.mjs'
import { Resource } from '../modules/Resource.mjs'
import { Search } from '../modules/Search.mjs'
import { Selection } from '../modules/Selection.mjs'
import { Skill } from '../modules/Skill.mjs'
import { Status } from '../modules/Status.mjs'
import { Validate } from '../modules/Validate.mjs'
import { Workflow } from '../modules/Workflow.mjs'


const moduleClasses = {
    'Allowlist': { 'moduleClass': Allowlist, 'crashCode': 'ALW-099' },
    'Cache': { 'moduleClass': Cache, 'crashCode': 'CCH-099' },
    'Call': { 'moduleClass': Call, 'crashCode': 'CAL-099' },
    'Catalog': { 'moduleClass': Catalog, 'crashCode': 'CAT-099' },
    'Doctor': { 'moduleClass': Doctor, 'crashCode': 'DOC-099' },
    'Env': { 'moduleClass': Env, 'crashCode': 'KEY-099' },
    'GradingConsume': { 'moduleClass': GradingConsume, 'crashCode': 'GCO-099' },
    'GradingDeterministic': { 'moduleClass': GradingDeterministic, 'crashCode': 'GDE-099' },
    'GradingEmit': { 'moduleClass': GradingEmit, 'crashCode': 'GEM-099' },
    'GradingStatus': { 'moduleClass': GradingStatus, 'crashCode': 'GST-099' },
    'GradingTarget': { 'moduleClass': GradingTarget, 'crashCode': 'GTA-099' },
    'Help': { 'moduleClass': Help, 'crashCode': 'HLP-099' },
    'Init': { 'moduleClass': Init, 'crashCode': 'INI-099' },
    'List': { 'moduleClass': List, 'crashCode': 'LIS-099' },
    'Lists': { 'moduleClass': Lists, 'crashCode': 'SLS-099' },
    'Migrate': { 'moduleClass': Migrate, 'crashCode': 'MIG-099' },
    'PrivateSchema': { 'moduleClass': PrivateSchema, 'crashCode': 'PRV-099' },
    'Prompt': { 'moduleClass': Prompt, 'crashCode': 'PRO-099' },
    'Resource': { 'moduleClass': Resource, 'crashCode': 'RSC-099' },
    'Search': { 'moduleClass': Search, 'crashCode': 'SRH-099' },
    'Selection': { 'moduleClass': Selection, 'crashCode': 'SLC-099' },
    'Skill': { 'moduleClass': Skill, 'crashCode': 'SKC-099' },
    'Status': { 'moduleClass': Status, 'crashCode': 'STA-099' },
    'Validate': { 'moduleClass': Validate, 'crashCode': 'VLD-099' },
    'Workflow': { 'moduleClass': Workflow, 'crashCode': 'WFL-099' }
}


export { moduleClasses }
