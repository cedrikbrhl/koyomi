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
console.log(`${gut} Zugriffe wie gewünscht`); console.log(fehler ? `${fehler} Fehler` : 'Regeln in Ordnung'); process.exit(fehler ? 1 : 0);
