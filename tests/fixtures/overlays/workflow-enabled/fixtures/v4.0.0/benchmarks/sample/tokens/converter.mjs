export const handlers = {
    convert: ( { output, series } ) => ( { charts: { total: { score: output.total.score, earlier: series.length } } } )
}
