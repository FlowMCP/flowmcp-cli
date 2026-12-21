export const rules = {
    goals: [ { id: 'shape', label: 'Shape', question: 'Does the sample keep its shape?', minScore: 3 } ],
    chapters: [ { id: 'basics', label: 'Basics', goal: 'shape', question: 'Are the basics of the sample there?', maxPoints: 10 } ],
    metrics: [
        { id: 'M1', chapter: 'basics', question: 'Share of sample items that are present', mark: 'D', stage: 1, measureRule: 1, scoreRule: 1, state: 'counts', since: '0.1.0', threshold: 0.4, target: 1 }
    ],
    versions: [ { version: '0.1.0', kind: 'minor', change: 'First version of the sample.' } ],
    expectation: {
        type: 'object',
        properties: {
            agreed: { type: 'boolean' }, majority: { type: 'string', nullable: true },
            subject: { type: 'object', properties: { repo: { type: 'string' }, hash: { type: 'string' }, from: { type: 'string', nullable: true } }, required: [ 'repo', 'hash', 'from' ] },
            measurement: { type: 'object', properties: { type: { type: 'string', enum: [ 'calibration', 'final' ] }, occasion: { type: 'string' } }, required: [ 'type', 'occasion' ] },
            values: { type: 'object', properties: { M1: { type: 'object', nullable: true, properties: { part: { type: 'number' }, whole: { type: 'number' } }, required: [ 'part', 'whole' ] } }, required: [ 'M1' ] },
            findings: { type: 'array', items: { type: 'object', properties: { metric: { type: 'string' }, file: { type: 'string' }, line: { type: 'number' }, rule: { type: 'string' } }, required: [ 'metric', 'file', 'line', 'rule' ] } },
            questions: { type: 'array', items: { type: 'object', properties: {}, required: [] } },
            upkeep: { type: 'object', properties: { cases: { type: 'number' } }, required: [ 'cases' ] }
        },
        required: [ 'agreed', 'majority', 'subject', 'measurement', 'values', 'findings', 'questions', 'upkeep' ]
    }
}


const scoreOf = ( { share, threshold, target } ) => {
    if( share >= target ) { return 5 }
    if( share < threshold ) { return 1 + share / threshold }
    return 2 + 3 * ( share - threshold ) / ( target - threshold )
}


export const handlers = {
    score: ( { raw, rules } ) => {
        const metrics = rules.metrics
            .map( ( metric ) => {
                const value = raw.values[ metric.id ]
                const share = value === null ? null : value.part / value.whole
                const score = share === null ? null : scoreOf( { share, 'threshold': metric.threshold, 'target': metric.target } )
                return { 'id': metric.id, 'chapter': metric.chapter, share, score, 'belowThreshold': share !== null && share < metric.threshold }
            } )
        const chapters = rules.chapters
            .map( ( chapter ) => {
                const own = metrics.filter( ( metric ) => metric.chapter === chapter.id && metric.score !== null )
                const score = own.length === 0 ? null : own.reduce( ( sum, metric ) => sum + metric.score, 0 ) / own.length
                return { 'id': chapter.id, 'goal': chapter.goal, score, 'maxPoints': chapter.maxPoints, 'points': score === null ? null : chapter.maxPoints * score / 5 }
            } )
        const goals = rules.goals
            .map( ( goal ) => {
                const own = chapters.filter( ( chapter ) => chapter.goal === goal.id && chapter.score !== null )
                const score = own.length === 0 ? null : own.reduce( ( sum, chapter ) => sum + chapter.score * chapter.maxPoints, 0 ) / own.reduce( ( sum, chapter ) => sum + chapter.maxPoints, 0 )
                return { 'id': goal.id, score, 'minScore': goal.minScore, 'reached': score === null ? null : score >= goal.minScore }
            } )
        const scored = chapters.filter( ( chapter ) => chapter.score !== null )
        const possible = scored.reduce( ( sum, chapter ) => sum + chapter.maxPoints, 0 )
        const points = scored.reduce( ( sum, chapter ) => sum + chapter.points, 0 )
        const score = possible === 0 ? null : 5 * points / possible
        const releasable = goals.some( ( goal ) => goal.reached === null ) ? null : goals.every( ( goal ) => goal.reached === true )
        const total = { 'share': possible === 0 ? null : points / possible, score, points, possible, 'passed': metrics.every( ( metric ) => metric.belowThreshold === false ), releasable }
        return { 'output': { metrics, chapters, goals, total } }
    }
}
