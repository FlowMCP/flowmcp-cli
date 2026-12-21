export const handlers = {
    render: ( { output, charts } ) => ( { html: `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="style.css"><title>${ output.benchmark.namespace }/${ output.benchmark.name }</title></head><body><h1>Sample report</h1><p>Score ${ charts.total.score }</p></body></html>` } )
}
