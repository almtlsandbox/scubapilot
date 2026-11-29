// Outil de développement : remplit un ScubaPilot vide (serveur déjà démarré) avec des données de
// démonstration fictives, via l'API. Sert aux captures d'écran et aux vérifications d'interface.
//   node tools/seed-demo.js http://127.0.0.1:4531
async function seedDemo(base) {
  const api = async (method, p, body) => {
    const r = await fetch(base + p, { method, headers: { 'X-ScubaPilot': '1', 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`${method} ${p} : ${r.status} ${JSON.stringify(d)}`);
    return d;
  };
  const iso = d => d.toISOString().slice(0, 10);
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
  await api('PUT', '/api/settings', { instructorName: 'Arnaud Exemple', instructorEmail: 'instructeur@exemple.ca', instructorPhone: '514-555-0100', instructorPadi: 'Instructeur PADI #000000', defaultCc: 'info@aquanord.exemple' });
  await api('PUT', '/api/centers', [
    { id: 'c1', name: 'Centre Plongée Bleue', email: 'info@bleue.exemple', address: '100 rue du Lac, Montréal' },
    { id: 'c2', name: 'Club Aqua Nord', email: 'info@aquanord.exemple', address: '25 ch. du Nord, Laval' }]);
  await api('PUT', '/api/sites', [
    { id: 's1', name: 'Piscine municipale', address: '200 rue de la Piscine, Montréal' },
    { id: 's2', name: 'Carrière Bleue', address: '1 route de la Carrière, Québec' },
    { id: 's3', name: 'Boutique du centre', address: '100 rue du Lac, Montréal' }]);
  await api('PUT', '/api/buddies', [
    { id: 'b0', name: 'Arnaud Exemple', role: 'Instructeur', email: 'instructeur@exemple.ca' },
    { id: 'b1', name: 'Marie Lavoie', role: 'Instructeur', email: 'marie@exemple.ca' },
    { id: 'b2', name: 'Paul Tremblay', role: 'Dive Master', email: 'paul@exemple.ca' }]);
  const billing = await api('GET', '/api/billing');
  billing.priceLists = [
    { centerId: 'c1', typeCode: 'OWD', groups: [{ label: 'Cours complet', price: 120 }, { label: 'Théorie + piscine', price: 70 }, { label: 'Certification', price: 65 }] },
    { centerId: 'c2', typeCode: '', groups: [{ label: 'Cours', price: 90 }] }];
  await api('PUT', '/api/billing', billing);
  const types = await api('GET', '/api/course-types');
  const owd = types.find(t => t.code === 'OWD');
  if (owd && !owd.preDocs.some(d => d.requirement === 'rule')) {
    owd.preDocs.push({ id: 'signature-parentale', label: 'Signature parentale', requirement: 'rule', rule: { maxAge: 18 } });
    await api('PUT', '/api/course-types', types);
  }
  const mk = async (typeCode, centerId, dates, students, extra) => {
    const c = await api('POST', '/api/courses', { typeCode, centerId, instructorIds: ['b0', 'b1', 'b2'], session: { date: dates[0], siteId: 's1', timeStart: '18:00', timeEnd: '21:00' } });
    const sessions = dates.map((d, i) => ({ date: d, siteId: i ? 's2' : 's1', timeStart: '09:00', timeEnd: '16:00', coequipierIds: i ? ['b2'] : [] }));
    await api('PUT', '/api/courses/' + c.id, Object.assign({ sessions, emailTemplateId: 'convocation-standard' }, extra || {}));
    const out = [];
    for (const s of students) out.push(await api('POST', `/api/courses/${c.id}/students`, s));
    return { id: c.id, students: out };
  };
  const up = await mk('OWD', 'c1', [day(5), day(6), day(12)], [
    { firstName: 'Léa', lastName: 'Gagnon', email: 'lea@exemple.ca', birthDate: '2011-04-02', status: 'both', phoneCell: '514-555-0101' },
    { firstName: 'Marc', lastName: 'Roy', email: 'marc@exemple.ca', birthDate: '1985-01-15', status: 'cours' },
    { firstName: 'Sophie', lastName: 'Côté', birthDate: '1990-07-30', status: 'certif' }]);
  await api('PUT', `/api/courses/${up.id}/students/${encodeURIComponent(up.students[1].folder)}`, { participation: { state: 'dropped', date: day(0), reason: 'Ne s’est pas présenté' } });
  const past = await mk('AOWD', 'c2', [day(-20), day(-19)], [
    { firstName: 'Julie', lastName: 'Martin', email: 'julie@exemple.ca', status: 'both', birthDate: '1979-03-03' },
    { firstName: 'Hugo', lastName: 'Lefebvre', email: 'hugo@exemple.ca', status: 'both', birthDate: '1995-11-11' }]);
  await api('PUT', `/api/courses/${past.id}/students/${encodeURIComponent(past.students[0].folder)}`, { certificationConfirmed: true, certifyingInstructorId: 'b0', preDocs: {}, note: 'Très à l’aise' });
  const old = await mk('OWD', 'c1', [day(-60)], [{ firstName: 'Nora', lastName: 'Bélanger', email: 'nora@exemple.ca', status: 'both' }]);
  await api('PUT', '/api/courses/' + old.id, { invoice: { centerId: 'c1', number: '2026-001', date: day(-50), ref: 'Open Water Diver', instructorCount: 1, groups: [{ id: 'g1', label: 'Cours complet', price: 120, share: 1 }], assign: { [old.students[0].folder]: 'g1' }, listNames: true, tps: true, tvq: true, submittedDate: day(-49), paidDate: '' } });
  await mk('NITROX', 'c2', [day(40)], []);
  return { upcoming: up.id, past: past.id, old: old.id };
}
module.exports = { seedDemo };
if (require.main === module) seedDemo(process.argv[2] || 'http://127.0.0.1:4531').then(r => console.log(r)).catch(e => { console.error(e); process.exit(1); });
