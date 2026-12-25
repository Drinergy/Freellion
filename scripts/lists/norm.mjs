// How the game simplifies a name before it compares it, close to game.norm in the database.
export const norm = s => s.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '').replace(/[øłđ]/g, c => ({ ø: 'o', ł: 'l', đ: 'd' })[c]).replace(/^\s*(the|a|an|ang)\s+/, '').replace(/&/g, ' and ').replace(/[^a-z0-9]/g, '')
