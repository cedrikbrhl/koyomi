// Wer kommt woran? node tools/pruefe-regeln.mjs. Braucht den Firestore-Emulator (8080) mit firestore.rules.
const P = 'demo-koyomi', BASIS = `http://127.0.0.1:8080/v1/projects/${P}/databases/(default)/documents`, ORT = `projects/${P}/databases/(default)/documents`;
let gut = 0, fehler = 0;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const kopf = (wer) => ({ 'content-type': 'application/json', ...(wer === 'chef' ? { authorization: 'Bearer owner' } : wer ? { authorization: `Bearer ${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: wer, user_id: wer, iss: `https://securetoken.google.com/${P}`, aud: P, iat: 1, exp: 9999999999, firebase: { sign_in_provider: 'password' } })}.` } : {}) });
const ruf = async (wer, pfad, body, method) => (await fetch(BASIS + pfad, { method: method || (body ? 'POST' : 'GET'), headers: kopf(wer), body: body && JSON.stringify(body) })).status;
const D = { mapValue: { fields: { text: { stringValue: 'x' } } } };
const lege = (wer, pfad, { felder = { d: D }, zeit = true } = {}) => ruf(wer, ':commit', { writes: [{ update: { name: `${ORT}/${pfad}`, fields: felder }, ...(zeit ? { updateTransforms: [{ fieldPath: 'server', setToServerValue: 'REQUEST_TIME' }] } : {}) }] });
const soll = (name, status, darf) => { const w = darf ? status === 200 : status === 403; if (w) gut++; else { fehler++; console.log(`FEHLER ${name}: ${status}, erwartet ${darf ? 'erlaubt' : 'verboten'}`); } };
await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${P}/databases/(default)/documents`, { method: 'DELETE' });
for (const n of ['notizen/ich/dinge/a', 'notizen/anderer/dinge/a', 'notizen/ich', 'sonst/a']) await lege('chef', n);
for (const wer of ['ich', 'anderer', null]) for (const wem of ['ich', 'anderer']) {
  const darf = wer === wem, n = `${wer ?? 'ohne Anmeldung'} bei ${wem}`;
  soll(`${n}: eines lesen`, await ruf(wer, `/notizen/${wem}/dinge/a`), darf);
  soll(`${n}: alle lesen`, await ruf(wer, `/notizen/${wem}/dinge`), darf);
  soll(`${n}: ändern`, await lege(wer, `notizen/${wem}/dinge/a`), darf);
  soll(`${n}: anlegen`, await lege(wer, `notizen/${wem}/dinge/neu-${wer}`), darf);
  soll(`${n}: ohne Server-Zeit`, await lege(wer, `notizen/${wem}/dinge/b`, { zeit: false }), false);
  soll(`${n}: fremde Felder`, await lege(wer, `notizen/${wem}/dinge/b`, { felder: { d: D, mehr: { stringValue: 'x' } } }), false);
  soll(`${n}: kein Paket`, await lege(wer, `notizen/${wem}/dinge/b`, { felder: { d: { stringValue: 'x' } } }), false);
  soll(`${n}: Ordner selbst lesen`, await ruf(wer, `/notizen/${wem}`), false);
  soll(`${n}: tiefer schreiben`, await lege(wer, `notizen/${wem}/dinge/a/tiefer/x`), false);
  soll(`${n}: daneben schreiben`, await lege(wer, `notizen/${wem}/anderes/x`), false);
  soll(`${n}: löschen`, await ruf(wer, `/notizen/${wem}/dinge/neu-${wer}`, null, 'DELETE'), darf);
}
for (const wer of ['ich', 'anderer', null]) {
  soll(`${wer}: alle Bereiche auflisten`, await ruf(wer, '/notizen'), false);
  soll(`${wer}: quer über alle suchen`, await ruf(wer, ':runQuery', { structuredQuery: { from: [{ collectionId: 'dinge', allDescendants: true }] } }), false);
  soll(`${wer}: andere Sammlung lesen`, await ruf(wer, '/sonst/a'), false); soll(`${wer}: andere Sammlung schreiben`, await lege(wer, 'sonst/b'), false);
}
// Der Briefkasten: Einwerfen kann, wer den Zugang kennt. Lesen und leeren kann nur, wem er gehört.
const Z = 'z'.repeat(40), t = (x) => ({ stringValue: x }), POST = { text: t('Milch'), art: t('aufgabe'), zeit: t('2026-12-31T12:00:00+01:00') };
const wirf = (wer, z, fields = POST) => ruf(wer, `/briefkasten/${z}/post`, { fields }), kasten = (wer, z, fields) => ruf(wer, `/briefkasten?documentId=${z}`, { fields });
const meine = (wer, wem) => ruf(wer, ':runQuery', { structuredQuery: { from: [{ collectionId: 'briefkasten' }], ...(wem ? { where: { fieldFilter: { field: { fieldPath: 'uid' }, op: 'EQUAL', value: t(wem) } } } : {}) } });
soll('Einwurf ohne Briefkasten', await wirf(null, Z), false);
soll('Briefkasten ohne Anmeldung', await kasten(null, Z, { uid: t('ich') }), false); soll('Briefkasten für andere', await kasten('anderer', Z, { uid: t('ich') }), false);
soll('kurzer Zugang', await kasten('ich', 'kurz', { uid: t('ich') }), false); soll('Briefkasten mit mehr', await kasten('ich', Z, { uid: t('ich'), mehr: t('x') }), false);
soll('eigener Briefkasten', await kasten('ich', Z, { uid: t('ich') }), true); soll('Briefkasten übernehmen', await ruf('anderer', `/briefkasten/${Z}`, { fields: { uid: t('anderer') } }, 'PATCH'), false);
for (const wer of ['ich', 'anderer', null]) {
  const darf = wer === 'ich', n = wer ?? 'ohne Anmeldung';
  soll(`${n}: einwerfen`, await wirf(wer, Z), true); soll(`${n}: falscher Zugang`, await wirf(wer, 'y'.repeat(40)), false);
  await ruf('chef', `/briefkasten/${Z}/post?documentId=brief-${n.slice(0, 3)}`, { fields: POST }); const brief = `/briefkasten/${Z}/post/brief-${n.slice(0, 3)}`;
  soll(`${n}: Post lesen`, await ruf(wer, `/briefkasten/${Z}/post`), darf); soll(`${n}: einen Brief lesen`, await ruf(wer, brief), darf);
  soll(`${n}: Brief ändern`, await ruf(wer, brief, { fields: POST }, 'PATCH'), false); soll(`${n}: Brief entfernen`, await ruf(wer, brief, null, 'DELETE'), darf);
  soll(`${n}: Briefkasten lesen`, await ruf(wer, `/briefkasten/${Z}`), darf); soll(`${n}: alle Briefkästen`, await meine(wer), false); soll(`${n}: meinen suchen`, await meine(wer, 'ich'), darf);
  soll(`${n}: Post quer suchen`, await ruf(wer, ':runQuery', { structuredQuery: { from: [{ collectionId: 'post', allDescendants: true }] } }), false);
}
for (const [n, f] of [['zu lang', { ...POST, text: t('x'.repeat(4001)) }], ['leer', { ...POST, text: t('') }], ['andere Art', { ...POST, art: t('seite') }], ['ohne Zeit', { text: POST.text, art: POST.art }], ['lange Zeit', { ...POST, zeit: t('x'.repeat(41)) }], ['Zahl', { ...POST, text: { integerValue: 1 } }], ['mehr Felder', { ...POST, mehr: t('x') }]]) soll(`Einwurf ${n}`, await wirf(null, Z, f), false);
soll('fremder schließt', await ruf('anderer', `/briefkasten/${Z}`, null, 'DELETE'), false); soll('ich schließe', await ruf('ich', `/briefkasten/${Z}`, null, 'DELETE'), true); soll('danach einwerfen', await wirf(null, Z), false);
console.log(`${gut} Zugriffe wie gewünscht`); console.log(fehler ? `${fehler} Fehler` : 'Regeln in Ordnung'); process.exit(fehler ? 1 : 0);
