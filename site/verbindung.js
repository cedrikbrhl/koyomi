// Koyomi, die Verbindung zu Firebase. Wird erst geladen, wenn der Abgleich eingeschaltet ist; nur hier kommt die Bibliothek vor.
// Der Briefkasten für den Kurzbefehl: briefkasten/{Zugang} = { uid }, darin post/{Brief} = { text, art, zeit }.
// Ablage: notizen/{Konto}/dinge/{Kennung} = { d: Zeile oder Seite, server: Zeit des Servers }. Die Server-Zeit ist die Marke, ab der ein Gerät nachhört.
import { ueberholt } from './lager.js';
import { initializeApp } from './firebase/firebase-app.js';
import { EmailAuthProvider, TotpMultiFactorGenerator, browserLocalPersistence, connectAuthEmulator, getMultiFactorResolver, indexedDBLocalPersistence, initializeAuth, multiFactor, onAuthStateChanged, reauthenticateWithCredential, reload, sendEmailVerification, signInWithEmailAndPassword, signOut } from './firebase/firebase-auth.js';
import { Bytes, Timestamp, collection, connectFirestoreEmulator, doc, getDocFromServer, initializeFirestore, onSnapshot, orderBy, query, runTransaction, serverTimestamp, where } from './firebase/firebase-firestore.js';

const RUECKSICHT = 60; // Sekunden: Was knapp vor der Marke noch unterwegs war, kommt noch einmal mit
export function oeffneVerbindung({ emulator, ...config }) {
  const app = initializeApp(config), auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] }), db = initializeFirestore(app, { ignoreUndefinedProperties: true });
  if (emulator) { connectAuthEmulator(auth, `http://${emulator}:9099`, { disableWarnings: true }); connectFirestoreEmulator(db, emulator, 8080); }
  auth.languageCode = 'de'; let horcht = null;
  const APP = TotpMultiFactorGenerator.FACTOR_ID, faktor = () => auth.currentUser && multiFactor(auth.currentUser).enrolledFactors.find((f) => f.factorId === APP);
  /** Verlangt das Konto einen Code, kommt statt null zurück, wie es damit weitergeht. */
  const mitCode = (versuch) => versuch.then(() => null, (e) => {
    if (e.code !== 'auth/multi-factor-auth-required') throw e;
    const r = getMultiFactorResolver(auth, e), f = r.hints.find((h) => h.factorId === APP); if (!f) throw e;
    return { weiter: (code) => r.resolveSignIn(TotpMultiFactorGenerator.assertionForSignIn(f.uid, code)) };
  });
  return {
    beiAnmeldung(fn) { horcht?.(); let zuletzt = false; /* auch die erste Meldung „niemand“ zählt */ horcht = onAuthStateChanged(auth, (n) => { if (n?.uid === zuletzt) return; zuletzt = n?.uid; fn(n ? { uid: n.uid } : null); }); },
    anmelden: (mail, wort) => mitCode(signInWithEmailAndPassword(auth, mail, wort)),
    /* Anmeldung mit Code */
    codeAn: () => !!faktor(),
    async mailBestaetigt() { await reload(auth.currentUser); return auth.currentUser.emailVerified; },
    schickeMail: () => sendEmailVerification(auth.currentUser),
    pruefe: (wort) => mitCode(reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(auth.currentUser.email, wort))),
    async neuerCode() {
      const n = auth.currentUser, g = await TotpMultiFactorGenerator.generateSecret(await multiFactor(n).getSession());
      return { schluessel: g.secretKey, link: `otpauth://totp/${encodeURIComponent('Koyomi')}:${encodeURIComponent(n.email)}?secret=${g.secretKey}&issuer=Koyomi&algorithm=${g.hashingAlgorithm}&digits=${g.codeLength}&period=${g.codeIntervalSeconds}`, fertig: (code) => multiFactor(n).enroll(TotpMultiFactorGenerator.assertionForEnrollment(g, code), 'Code') };
    },
    /** Firebase meldet dabei alle Geräte ab; ausgeschaltet ist es dann trotzdem. */
    async codeAus() { try { await multiFactor(auth.currentUser).unenroll(faktor()); } catch (e) { if (e.code !== 'auth/user-token-expired') throw e; } },
    abmelden: () => signOut(auth),
    /** Der Briefkasten, siehe briefkasten.js. */
    fach(uid) {
      const kaesten = collection(db, 'briefkasten'), alle = collection(db, 'notizen', uid, 'dinge');
      return {
        lausche(melde, fehler) {
          const innen = new Map(), aus = (z) => { innen.get(z)?.(); innen.delete(z); };
          const aussen = onSnapshot(query(kaesten, where('uid', '==', uid)), { includeMetadataChanges: true }, (s) => {
            if (s.metadata.fromCache) return;
            const da = s.docs.filter((d) => !d.metadata.hasPendingWrites).map((d) => d.id).sort(); for (const z of [...innen.keys()]) if (!da.includes(z)) aus(z);
            melde({ zugaenge: da });
            for (const z of da) if (!innen.has(z)) innen.set(z, onSnapshot(collection(kaesten, z, 'post'), (p) => melde({ briefe: p.docChanges().filter((c) => c.type === 'added').map((c) => ({ zugang: z, id: c.doc.id, zeit: c.doc.data().zeit })) }), () => { if (innen.has(z)) fehler(); }));
          }, fehler);
          return () => { aussen(); for (const z of [...innen.keys()]) aus(z); };
        },
        nimm: (zugang, id, mache) => runTransaction(db, async (t) => { const ort = doc(kaesten, zugang, 'post', id), b = await t.get(ort); if (!b.exists()) return; t.delete(ort); for (const { k, d } of mache(b.data())) t.set(doc(alle, k), { d, server: serverTimestamp() }); }),
        richteEin: (zugang) => runTransaction(db, async (t) => { t.set(doc(kaesten, zugang), { uid }); }),
        schliesse: (zugaenge) => runTransaction(db, async (t) => { for (const z of zugaenge) t.delete(doc(kaesten, z)); }),
      };
    },
    /** Bilder, eines je Dokument. Als Vorgang geschrieben, damit es ohne Netz gleich scheitert, statt ewig zu warten. */
    bilder(uid) {
      const ort = (id) => doc(db, 'notizen', uid, 'bilder', id);
      return {
        hole: async (id) => { const d = await getDocFromServer(ort(id)); return d.exists() ? d.data().b.toUint8Array().slice().buffer : null; },
        lege: (id, b) => runTransaction(db, async (t) => { t.set(ort(id), { b: Bytes.fromUint8Array(new Uint8Array(b)), typ: 'image/jpeg', server: serverTimestamp() }); }),
        loesche: (id) => runTransaction(db, async (t) => { t.delete(ort(id)); }),
      };
    },
    tor(uid) {
      const alle = collection(db, 'notizen', uid, 'dinge');
      return {
        lausche(marke, melde, fehler) {
          const q = marke ? query(alle, where('server', '>', new Timestamp(marke - RUECKSICHT, 0)), orderBy('server')) : query(alle, orderBy('server'));
          return onSnapshot(q, { includeMetadataChanges: true }, (s) => {
            if (s.metadata.fromCache) return;
            const neu = s.docChanges().filter((c) => c.type !== 'removed'); let bis = marke; for (const c of neu) bis = Math.max(bis ?? 0, c.doc.data().server?.seconds ?? 0);
            marke = bis; melde(neu.map((c) => ({ k: c.doc.id, d: c.doc.data().d })), bis);
          }, (e) => fehler(e.code === 'permission-denied' ? 'verweigert' : e.code));
        },
        schreibe: (pakete) => runTransaction(db, async (t) => {
          const orte = pakete.map(({ k }) => doc(alle, k)), da = await Promise.all(orte.map((o) => t.get(o))), veraltet = [];
          pakete.forEach((p, i) => { const dort = da[i].exists() ? da[i].data().d : null; if (ueberholt(p, dort)) veraltet.push({ k: p.k, d: dort }); else t.set(orte[i], { d: p.d, server: serverTimestamp() }); });
          return veraltet;
        }),
      };
    },
  };
}
