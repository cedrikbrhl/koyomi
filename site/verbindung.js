// Koyomi, die Verbindung zu Firebase. Wird erst geladen, wenn der Abgleich eingeschaltet ist; nur hier kommt die Bibliothek vor.
// Ablage: notizen/{Konto}/dinge/{Kennung} = { d: Zeile oder Seite, server: Zeit des Servers }. Die Server-Zeit ist die Marke, ab der ein Gerät nachhört.
import { ueberholt } from './lager.js';
import { initializeApp } from './firebase/firebase-app.js';
import { EmailAuthProvider, TotpMultiFactorGenerator, browserLocalPersistence, connectAuthEmulator, getMultiFactorResolver, indexedDBLocalPersistence, initializeAuth, multiFactor, onAuthStateChanged, reauthenticateWithCredential, reload, sendEmailVerification, signInWithEmailAndPassword, signOut } from './firebase/firebase-auth.js';
import { Timestamp, collection, connectFirestoreEmulator, doc, initializeFirestore, onSnapshot, orderBy, query, runTransaction, serverTimestamp, where } from './firebase/firebase-firestore.js';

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
