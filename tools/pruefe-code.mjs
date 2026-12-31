// Anmeldung mit Code: node tools/pruefe-code.mjs. Die Firebase-Emulatoren kennen den Code aus einer App nicht, deshalb stellt diese Datei die Anmeldung auf Port 9099 selbst nach
// und rechnet die Codes nach RFC 6238 aus. Braucht tools/server.mjs auf 4173. Eine Datenbank läuft nicht mit, der Abgleich selbst steht in pruefe-abgleich.mjs.
import { createServer } from 'node:http'; import { createHmac, randomBytes } from 'node:crypto'; import { chrome, warte } from './chrome.mjs';
let fehler = 0; const ok = (t, w, mehr = '') => { if (!w) fehler++; console.log(`${w ? 'ok    ' : 'FEHLER'} ${t}${w ? '' : `  → ${JSON.stringify(mehr)}`}`); };
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', geheim = () => [...randomBytes(32)].map((b) => ABC[b % 32]).join('');
const code = (g, versatz = 0) => { let bits = ''; for (const c of g) bits += ABC.indexOf(c).toString(2).padStart(5, '0'); const n = Buffer.alloc(8); n.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + versatz)); const h = createHmac('sha1', Buffer.from(bits.match(/.{8}/g).map((x) => parseInt(x, 2)))).update(n).digest(), o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0'); };
const falsch = (g) => { const gut = [-1, 0, 1, 2].map((v) => code(g, v)); return ['000000', '111111', '222222', '333333', '444444'].find((x) => !gut.includes(x)); };
const konto = { localId: 'cedrik', email: 'cedrik@example.test', wort: 'nur-zum-testen', emailVerified: false, faktor: null }; let mails = [], neuerSchluessel = null, frei = true, gueltigAb = 0;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), zeichen = (dazu = {}) => { const t = Math.floor(Date.now() / 1000); return { idToken: `${b64({ alg: 'none' })}.${b64({ sub: konto.localId, user_id: konto.localId, iat: t, auth_time: t, exp: t + 3600, stand: gueltigAb, firebase: { sign_in_provider: 'password', ...dazu } })}.x`, refreshToken: `r${gueltigAb}`, expiresIn: '3600' }; };
const stand = (idToken) => JSON.parse(Buffer.from(idToken.split('.')[1], 'base64url')).stand, faktoren = () => (konto.faktor ? { mfaInfo: [{ mfaEnrollmentId: 'f1', displayName: 'Code', enrolledAt: new Date().toISOString(), totpInfo: {} }] } : {});
const nein = (m) => { throw new Error(m); }, wer = (b) => (stand(b.idToken) === gueltigAb ? konto : nein('TOKEN_EXPIRED')), stimmt = (g, c) => [-1, 0, 1].some((v) => code(g, v) === c) || nein('INVALID_CODE');
const ANTWORT = {
  'accounts:signInWithPassword': (b) => (b.email !== konto.email || b.password !== konto.wort ? nein('INVALID_LOGIN_CREDENTIALS') : konto.faktor ? { localId: konto.localId, email: konto.email, mfaPendingCredential: 'offen', ...faktoren() } : { localId: konto.localId, email: konto.email, registered: true, ...zeichen() }),
  'accounts:lookup': (b) => { const k = wer(b); return { users: [{ localId: k.localId, email: k.email, emailVerified: k.emailVerified, passwordHash: 'x', providerUserInfo: [{ providerId: 'password', email: k.email }], createdAt: '1', lastLoginAt: '1', ...faktoren() }] }; },
  'accounts:sendOobCode': (b) => { wer(b); mails.push(b.requestType); return { email: konto.email }; },
  'accounts/mfaEnrollment:start': (b) => { wer(b); if (!frei) nein('OPERATION_NOT_ALLOWED'); if (!konto.emailVerified) nein('UNVERIFIED_EMAIL'); neuerSchluessel = geheim(); return { totpSessionInfo: { sharedSecretKey: neuerSchluessel, hashingAlgorithm: 'SHA1', verificationCodeLength: 6, periodSec: 30, sessionInfo: 's', finalizeEnrollmentTime: new Date(Date.now() + 3e5).toISOString() } }; },
  'accounts/mfaEnrollment:finalize': (b) => { wer(b); stimmt(neuerSchluessel, b.totpVerificationInfo.verificationCode); konto.faktor = neuerSchluessel; gueltigAb++; return zeichen(); },
  'accounts/mfaEnrollment:withdraw': (b) => { wer(b); konto.faktor = null; gueltigAb++; return {}; },
  'accounts/mfaSignIn:finalize': (b) => { if (b.mfaPendingCredential !== 'offen') nein('INVALID_MFA_PENDING_CREDENTIAL'); stimmt(konto.faktor, b.totpVerificationInfo.verificationCode); return zeichen({ sign_in_second_factor: 'totp' }); },
  token: (b) => (b.refresh_token === `r${gueltigAb}` ? (({ idToken, refreshToken }) => ({ id_token: idToken, access_token: idToken, refresh_token: refreshToken, expires_in: '3600' }))(zeichen()) : nein('TOKEN_EXPIRED')),
};
const dienst = createServer(async (q, a) => {
  a.setHeader('access-control-allow-origin', '*'); a.setHeader('access-control-allow-headers', '*'); if (q.method === 'OPTIONS') { a.end(); return; }
  let t = ''; for await (const s of q) t += s; const b = q.headers['content-type']?.includes('json') ? JSON.parse(t || '{}') : Object.fromEntries(new URLSearchParams(t)), weg = new URL(q.url, 'http://x').pathname.replace(/^.*\/v[12]\//, ''); a.setHeader('content-type', 'application/json');
  try { a.end(JSON.stringify((ANTWORT[weg] ?? nein(`unbekannt ${weg}`))(b))); } catch (e) { a.statusCode = 400; a.end(JSON.stringify({ error: { code: 400, message: e.message, errors: [{ message: e.message }] } })); }
}); await new Promise((r) => { dienst.listen(9099, '127.0.0.1', r); });
async function geraet(opt = {}, an = true) {
  const c = await chrome({ heute: '2026-12-30', ...opt }); const text = `export const VERBINDUNG = { apiKey: 'demo', projectId: 'demo-koyomi', emulator: '127.0.0.1' }; export const CODE = ${an}; export const POST = false;`;
  await c.s('Fetch.enable', { patterns: [{ urlPattern: '*config.js' }] }); c.beiEreignis('Fetch.requestPaused', (p) => c.s('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'text/javascript' }], body: Buffer.from(text).toString('base64') }));
  await c.lade(); await c.js('tagein.einstellungen()'); return c;
}
const kasten = (c) => c.js(`document.querySelector('.kasten')?.innerText`), steht = (c, r) => c.bis(`${r}.test(document.querySelector('.kasten')?.innerText)`);
const schicke = (c, werte) => c.js(`(()=>{const f=document.querySelector('form.kasten');for(const [k,v] of Object.entries(${JSON.stringify(werte)}))f[k].value=v;f.requestSubmit()})()`), druecke = (c, t) => c.js(`[...document.querySelectorAll('.kasten button')].find(e=>e.innerText.trim()===${JSON.stringify(t)}).click()`);
const ZUGANG = { email: konto.email, password: konto.wort };

// Solange es in Firebase nicht freigeschaltet ist, sieht niemand etwas davon
const aus = await geraet({}, false); await schicke(aus, ZUGANG); ok('ohne Freischaltung wie bisher', await steht(aus, /Abgleich ist an/) && !/Code/.test(await kasten(aus)), await kasten(aus)); await aus.ende();

const iph = await geraet(), mac = await geraet({ breite: 1100, hoehe: 720 });
await schicke(mac, ZUGANG); await steht(mac, /Abgleich ist an/); await schicke(iph, ZUGANG); ok('angemeldet, Schutz wird angeboten', await steht(iph, /Mit Code schützen/), await kasten(iph));
await druecke(iph, 'Mit Code schützen'); ok('unbestätigte Adresse bekommt eine Mail', await steht(iph, /Mail/) && mails.join() === 'VERIFY_EMAIL', [mails, await kasten(iph)]);
await schicke(iph, {}); ok('noch nicht bestätigt sagt es', await steht(iph, /noch nicht/i), await kasten(iph)); konto.emailVerified = true;
await schicke(iph, {}); ok('danach kommt das Passwort', await iph.bis(`!!document.querySelector('.kasten input[type=password]')`), await kasten(iph));
await schicke(iph, { password: 'falsch' }); ok('falsches Passwort sagt es', await steht(iph, /Passwort stimmt nicht/), await kasten(iph));
frei = false; await schicke(iph, { password: konto.wort }); ok('nicht freigeschaltet sagt es', await steht(iph, /noch nicht freigeschaltet/), await kasten(iph)); frei = true;
await schicke(iph, { password: konto.wort }); await iph.bis(`!!document.querySelector('.kasten [name=code]')`);
const link = new URL(await iph.js(`document.querySelector('.kasten a').href`)); ok('Link für die Passwörter-App', link.protocol === 'otpauth:' && link.searchParams.get('secret') === neuerSchluessel && link.searchParams.get('issuer') === 'Koyomi' && decodeURIComponent(link.pathname).endsWith(`Koyomi:${konto.email}`), link.href.replace(neuerSchluessel, '…'));
ok('Schlüssel zum Kopieren', (await iph.js(`document.querySelector('.kasten [readonly]').value`)).replace(/\s/g, '') === neuerSchluessel);
await iph.js(`(()=>{const e=document.querySelector('.kasten [name=code]');e.focus();e.value='12'})()`); await iph.js(`dispatchEvent(new Event('online'))`); await warte(600); ok('Abgleich im Hintergrund wirft das Feld nicht weg', await iph.js(`document.activeElement.name+document.activeElement.value`) === 'code12', await kasten(iph));
if (process.env.BILD) await iph.bild(process.env.BILD);
await schicke(iph, { code: falsch(neuerSchluessel) }); ok('falscher Code sagt es', await steht(iph, /Code stimmt nicht/), await kasten(iph)); ok('der Schlüssel bleibt dabei derselbe', (await iph.js(`document.querySelector('.kasten [readonly]').value`)).replace(/\s/g, '') === neuerSchluessel);
await schicke(iph, { code: code(neuerSchluessel).replace(/^.../, '$& ') }); ok('richtiger Code schaltet ein, auch mit Leerzeichen', await steht(iph, /Code ausschalten/) && !!konto.faktor && /Abgleich ist an/.test(await kasten(iph)), await kasten(iph));

// Das andere Gerät war angemeldet: Firebase kann es dabei abmelden. Dann darf der Abgleich nicht stumm stehen bleiben, und kein Text geht verloren
const vorher = await mac.js(`document.querySelectorAll('.zeilen .z').length`); await mac.lade(); ok('abgemeldetes Gerät sagt es', await mac.bis(`/neu an/.test(document.querySelector('.hinweis')?.innerText)`), await mac.js(`document.querySelector('.hinweis')?.innerText`)); ok('seine Texte bleiben', await mac.js(`document.querySelectorAll('.zeilen .z').length`) === vorher && vorher > 2, vorher);
await mac.js('tagein.einstellungen()'); await schicke(mac, ZUGANG); ok('Anmelden fragt nach dem Code', await mac.bis(`document.activeElement.name==='code'`), await kasten(mac)); ok('Feld nimmt den Code vom System an', await mac.js(`(e=>e.autocomplete+e.inputMode)(document.querySelector('[name=code]'))`) === 'one-time-codenumeric');
ok('ohne Code kein Zugang', !/Abgleich ist an/.test(await kasten(mac))); await schicke(mac, { code: falsch(konto.faktor) }); ok('falscher Code beim Anmelden', await steht(mac, /Code stimmt nicht/), await kasten(mac));
await druecke(mac, 'Abbrechen'); ok('Abbrechen führt zurück', await mac.bis(`!!document.querySelector('.kasten [name=email]')`)); await schicke(mac, ZUGANG); await mac.bis(`!!document.querySelector('.kasten [name=code]')`);
await schicke(mac, { code: code(konto.faktor) }); ok('mit Code angemeldet', await steht(mac, /Abgleich ist an/), await kasten(mac)); await mac.lade(); await mac.js('tagein.einstellungen()'); ok('bleibt nach dem Neustart angemeldet', await steht(mac, /Abgleich ist an/), await kasten(mac));

// Ausschalten: nur mit Passwort und Code
await druecke(mac, 'Code ausschalten'); await mac.bis(`!!document.querySelector('.kasten input[type=password]')`); await schicke(mac, { password: konto.wort }); ok('Ausschalten fragt auch nach dem Code', await mac.bis(`!!document.querySelector('.kasten [name=code]')`) && !!konto.faktor, await kasten(mac));
await schicke(mac, { code: code(konto.faktor) }); ok('Code ist aus', await mac.bis(`!!document.querySelector('.kasten [name=email]')`) && !konto.faktor, await kasten(mac)); await schicke(mac, ZUGANG); ok('danach reicht wieder das Passwort', await steht(mac, /Mit Code schützen/), await kasten(mac));
// Erwartet: die nachgestellten Absagen (400), der fehlende Datenbankdienst auf 8080
const echt = (c) => c.meldungen.filter((x) => !/400|auth\/|ERR_CONNECTION|WebChannel|Could not reach|offline|vibrate|cleardot|8080/i.test(x)); ok('keine Fehlermeldungen', !echt(iph).length && !echt(mac).length, [echt(iph), echt(mac)]);
for (const c of [iph, mac]) await c.ende(); dienst.closeAllConnections(); dienst.close(); console.log(fehler ? `${fehler} Fehler` : 'Alles gut'); process.exit(fehler ? 1 : 0);
