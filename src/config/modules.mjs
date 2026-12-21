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
    'Allowlist': { 'moduleClass': Allowlist, 'crashCode': 'ALW-E099' },
    'Cache': { 'moduleClass': Cache, 'crashCode': 'CCH-E099' },
    'Call': { 'moduleClass': Call, 'crashCode': 'CAL-E099' },
    'Catalog': { 'moduleClass': Catalog, 'crashCode': 'CAT-E099' },
    'Doctor': { 'moduleClass': Doctor, 'crashCode': 'DOC-E099' },
    'Env': { 'moduleClass': Env, 'crashCode': 'KEY-E099' },
    'GradingConsume': { 'moduleClass': GradingConsume, 'crashCode': 'GCO-E099' },
    'GradingDeterministic': { 'moduleClass': GradingDeterministic, 'crashCode': 'GDE-E099' },
    'GradingEmit': { 'moduleClass': GradingEmit, 'crashCode': 'GEM-E099' },
    'GradingStatus': { 'moduleClass': GradingStatus, 'crashCode': 'GST-E099' },
    'GradingTarget': { 'moduleClass': GradingTarget, 'crashCode': 'GTA-E099' },
    'Help': { 'moduleClass': Help, 'crashCode': 'HLP-E099' },
    'Init': { 'moduleClass': Init, 'crashCode': 'INI-E099' },
    'List': { 'moduleClass': List, 'crashCode': 'LIS-E099' },
    'Lists': { 'moduleClass': Lists, 'crashCode': 'SLS-E099' },
    'Migrate': { 'moduleClass': Migrate, 'crashCode': 'MIG-E099' },
    'PrivateSchema': { 'moduleClass': PrivateSchema, 'crashCode': 'PRV-E099' },
    'Prompt': { 'moduleClass': Prompt, 'crashCode': 'PRO-E099' },
    'Resource': { 'moduleClass': Resource, 'crashCode': 'RSC-E099' },
    'Search': { 'moduleClass': Search, 'crashCode': 'SRH-E099' },
    'Selection': { 'moduleClass': Selection, 'crashCode': 'SLC-E099' },
    'Skill': { 'moduleClass': Skill, 'crashCode': 'SKC-E099' },
    'Status': { 'moduleClass': Status, 'crashCode': 'STA-E099' },
    'Validate': { 'moduleClass': Validate, 'crashCode': 'VLD-E099' },
    'Workflow': { 'moduleClass': Workflow, 'crashCode': 'WFL-E099' }
}

const crashOwners = {
    'helpers/GradingContext.mjs': 'GRA-E099',
    'helpers/Schemas.mjs': 'SCH-E099',
    'managers/CodeManager.mjs': 'COD-E099',
    'workflow/Benchmarks.mjs': 'BEN-E099',
    'workflow/LoginKinds.mjs': 'OAU-E099',
    'workflow/OAuth.mjs': 'OAU-E099',
    'workflow/Redactor.mjs': 'RED-E099',
    'workflow/Tokens.mjs': 'TOK-E099'
}


export { moduleClasses, crashOwners }
