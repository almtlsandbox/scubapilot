// Langue de l'interface : français par défaut, anglais avec le dictionnaire i18n-en.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { loadInterface } = require('./charger-interface');

const fr = loadInterface('2026-11-14');
const en = loadInterface('2026-11-14', { lang: 'en' });

test('français par défaut : rien n\'est traduit', () => {
  assert.equal(fr.run('LANG'), 'fr');
  assert.equal(fr.call('trText', 'Tableau de bord'), 'Tableau de bord');
  assert.equal(fr.call('tl', 'Envoi noté pour {nom}', { nom: 'Léa' }), 'Envoi noté pour Léa');
  assert.equal(fr.call('fmtMoney', 1234.5).replace(/\s/g, ' '), '1 234,50 $');
});

test('anglais : textes exacts, nombres, dates, morceaux, symboles', () => {
  assert.equal(en.run('LANG'), 'en');
  assert.equal(en.call('trText', 'Tableau de bord'), 'Dashboard');
  assert.equal(en.call('trText', '  Paramètres  '), '  Settings  ', 'les espaces autour sont gardés');
  assert.equal(en.call('trText', 'Pré 50%'), 'Pre 50%');
  assert.equal(en.call('trText', 'Étudiants (7 + 1 ✕)'), 'Students (7 + 1 ✕)');
  assert.equal(en.call('trText', 'Abandon · Nov 28, 2026'), 'Dropped out · Nov 28, 2026');
  assert.equal(en.call('trText', 'Erreur : Date invalide : utilisez le format JJ/MM/AAAA.'), 'Error: Invalid date: use the DD/MM/YYYY format.');
  assert.equal(en.call('trText', '☐ Questionnaire médical'), '☐ Medical questionnaire');
  assert.equal(en.call('trText', 'Léa Gagnon'), 'Léa Gagnon', 'les données ne sont pas touchées');
  assert.equal(en.call('tl', 'Envoi noté pour {nom}', { nom: 'Léa Gagnon' }), 'Sending logged for Léa Gagnon');
  assert.equal(en.call('fmtMoney', 1234.5), '$1,234.50');
});

test('dictionnaire : chaque gabarit tl() du code a sa traduction, avec les mêmes {variables}', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
  const box = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'i18n-en.js'), 'utf8'), box);
  const dict = box.window.SCUBAPILOT_EN;
  const keys = new Set();
  for (const m of src.matchAll(/tl\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g)) keys.add((m[1] !== undefined ? m[1] : m[2]).replace(/\\'/g, "'").replace(/\\"/g, '"'));
  for (const m of src.matchAll(/tl\([^,]*\? '([^']*)' : '([^']*)'/g)) { keys.add(m[1]); keys.add(m[2]); }
  const missing = [...keys].filter(k => /\p{L}/u.test(k) && !k.includes('…') && dict[k] === undefined);
  assert.deepEqual(missing, []);
  const vars = s => (s.match(/\{\w+\}/g) || []).sort().join();
  const mismatched = Object.entries(dict).filter(([k, v]) => vars(k) !== vars(v)).map(([k]) => k);
  assert.deepEqual(mismatched, []);
  const counts = (s, c) => s.split(c).length;
  const badPlaceholders = Object.entries(dict).filter(([k, v]) => counts(k, '#') !== counts(v, '#') || counts(k, '§') !== counts(v, '§')).map(([k]) => k);
  assert.deepEqual(badPlaceholders, []);
});
