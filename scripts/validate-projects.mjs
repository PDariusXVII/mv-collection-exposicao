// Confere data/projects.json antes do build. Se houver erro, o deploy para
// e o site que já está no ar continua funcionando.
import { existsSync, readFileSync } from 'node:fs';

const file = new URL('../data/projects.json', import.meta.url);
const errors = [];
let list = [];

try {
  list = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(list)) {
    errors.push('O arquivo precisa ser uma lista: [ {...}, {...} ]');
    list = [];
  }
} catch (err) {
  errors.push(`JSON inválido (confira vírgulas e aspas): ${err.message}`);
}

const ids = new Set();
list.forEach((p, i) => {
  const where = `Card ${i + 1} (${p?.title ?? p?.id ?? 'sem nome'})`;
  if (!p?.id) errors.push(`${where}: falta "id"`);
  else if (ids.has(p.id)) errors.push(`${where}: "id" repetido: ${p.id}`);
  if (!p?.title) errors.push(`${where}: falta "title"`);
  ids.add(p?.id);

  // caminhos locais (sem http) precisam existir dentro de data/
  for (const path of [p?.coverUrl, ...(p?.images ?? []), p?.docUrl, p?.zipUrl]) {
    if (typeof path === 'string' && path && !/^https?:\/\//i.test(path) && !existsSync(new URL(path, file))) {
      errors.push(`${where}: arquivo não encontrado em data/: ${path}`);
    }
  }
});

if (errors.length) {
  console.error('Problemas em data/projects.json:\n - ' + errors.join('\n - '));
  process.exit(1);
}
console.log(`data/projects.json OK: ${list.length} card(s).`);
