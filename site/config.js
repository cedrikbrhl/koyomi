// Koyomi, Einstellungen: Verbindung für den Abgleich. Koyomi hat ein eigenes Firebase-Projekt, getrennt von allen anderen Apps.
// Die Angaben sind öffentlich und kein Geheimnis: Den Schutz machen die Anmeldung und firestore.rules. null heißt: Alles bleibt auf dem Gerät.
export const VERBINDUNG = {
  apiKey: 'AIzaSyBsHQUW0raFbNXnuEFGKNiqwhKFGpB-QPU',
  authDomain: 'koyomi-4e5c1.firebaseapp.com',
  projectId: 'koyomi-4e5c1',
  storageBucket: 'koyomi-4e5c1.firebasestorage.app',
  messagingSenderId: '538171803138',
  appId: '1:538171803138:web:01728501f983073755491b',
};
// Anmeldung mit Code aus einer App anbieten. Erst auf true, wenn es in Firebase freigeschaltet ist (docs/anmeldung-mit-code.md). Wer den Code schon hat, wird immer danach gefragt.
export const CODE = false;
// Vom iPhone aufschreiben mit einem Kurzbefehl. Braucht firestore.rules mit dem Briefkasten in Firebase (steht dort seit 31.12.2026, docs/kurzbefehl.md).
export const POST = true;
