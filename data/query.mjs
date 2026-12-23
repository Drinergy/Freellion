// SPARQL pieces shared by the prompt lists.
export const kind = q => `?i wdt:P279|wdt:P31 ?c. ?c wdt:P279* wd:${q}.`
export const is = q => `?i wdt:P31 wd:${q}.`
export const deep = q => `?i wdt:P31/wdt:P279* wd:${q}.`
export const film = '?i wdt:P31/wdt:P279* wd:Q11424.'
export const by = q => `?i wdt:P57 wd:${q}. ${film}`
export const starring = q => `?i wdt:P161 wd:${q}. ${film}`
export const all = (tier, list) => list.split(', ').map(x => [x, tier])
