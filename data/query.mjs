// SPARQL pieces shared by the prompt lists.
export const kind = q => `?i wdt:P279|wdt:P31 ?c. ?c wdt:P279* wd:${q}.`
export const is = q => `?i wdt:P31 wd:${q}.`
export const deep = q => `?i wdt:P31/wdt:P279* wd:${q}.`
export const film = '?i wdt:P31/wdt:P279* wd:Q11424.'
export const by = q => `?i wdt:P57 wd:${q}. ${film}`
export const starring = q => `?i wdt:P161 wd:${q}. ${film}`
export const all = (tier, list) => list.split(', ').map(x => [x, tier])
export const song = q => `?i wdt:P175 wd:${q}; wdt:P31 ?t. VALUES ?t { wd:Q134556 wd:Q105543609 wd:Q7366 wd:Q207628 wd:Q2894096 }`
export const job = (q, more = '') => `?i wdt:P106 wd:${q}; wdt:P31 wd:Q5. ${more}`
export const animal = q => `?i wdt:P171* wd:${q}.` // by family tree
export const game = '?i wdt:P31 wd:Q7889.'
export const surname = /^.*\s(?=\S+$)/ // "Einstein" is enough for Albert Einstein
