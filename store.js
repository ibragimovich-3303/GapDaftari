// Firebase bilan ishlaydigan yagona fayl. Ekran kodi app.js ichida.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile, signOut } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, query, where, onSnapshot, getDoc, getDocs, setDoc, deleteDoc, writeBatch, terminate, clearIndexedDbPersistence } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';

// Bu sozlama maxfiy emas: himoya firestore.rules ichida.
const app = initializeApp({
  apiKey: 'AIzaSyCZxaei-gbNImvFJ3UpdPx5II_xuZNQfsM',
  authDomain: 'gap-daftari.firebaseapp.com',
  projectId: 'gap-daftari',
  storageBucket: 'gap-daftari.firebasestorage.app',
  messagingSenderId: '207737244572',
  appId: '1:207737244572:web:77db1ed8ad1390f3599659'
});
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });

// Telefon raqami email ko'rinishida saqlanadi: SMS kerak emas. firestore.rules shu domenni tekshiradi.
const mail = phone => phone + '@tel.gap-daftari.firebaseapp.com';
const me = () => auth.currentUser.email;
const gapRef = id => doc(db, 'gaps', id);
const invRef = code => doc(db, 'invites', code);
const claimRef = (gid, c) => doc(db, 'gaps', gid, 'claims', c.r + '_' + c.m);
const joinRef = (gid, id) => doc(db, 'gaps', gid, 'joins', id);

export const onUser = cb => onAuthStateChanged(auth, u => cb(u ? { id: u.email, name: u.displayName || '' } : null));
export const signUp = async (phone, pass, name) => { const c = await createUserWithEmailAndPassword(auth, mail(phone), pass); await updateProfile(c.user, { displayName: name }); };
export const signIn = (phone, pass) => signInWithEmailAndPassword(auth, mail(phone), pass);
export const leave = async () => { await signOut(auth); try { await terminate(db); await clearIndexedDbPersistence(db); } catch {} };

export const watchGaps = (cb, bad) => onSnapshot(query(collection(db, 'gaps'), where('people', 'array-contains', me())), s => cb(s.docs.map(d => ({ ...d.data(), id: d.id }))), bad);
export const watchClaims = (gid, cb, bad) => onSnapshot(collection(db, 'gaps', gid, 'claims'), s => cb(s.docs.map(d => d.data())), bad);
export const watchJoins = (gid, cb, bad) => onSnapshot(collection(db, 'gaps', gid, 'joins'), s => cb(s.docs.map(d => ({ ...d.data(), id: d.id }))), bad);
export const watchMyJoin = (gid, cb, bad) => onSnapshot(joinRef(gid, me()), s => { if (!s.metadata.fromCache) cb(s.exists()); }, bad);

export const createGap = async (data, invite) => {
  const ref = doc(collection(db, 'gaps')), b = writeBatch(db);
  b.set(ref, data); b.set(invRef(data.code), { ...invite, gid: ref.id });
  await b.commit(); return ref.id;
};
// fields: gap hujjatidagi o'zgarishlar. ops: drop/put - "berdim" belgilari, join - so'rov, invite - taklif.
export const saveGap = (gid, fields, ops = {}) => {
  const b = writeBatch(db);
  b.update(gapRef(gid), fields);
  (ops.drop || []).forEach(c => b.delete(claimRef(gid, c)));
  (ops.put || []).forEach(c => b.set(claimRef(gid, c), c));
  if (ops.join) b.delete(joinRef(gid, ops.join));
  if (ops.invite) b.set(invRef(ops.invite.code), { ...ops.invite.data, gid });
  if (ops.oldCode) b.delete(invRef(ops.oldCode));
  return b.commit();
};
export const deleteGap = async (gid, code) => {
  const [c, j] = await Promise.all(['claims', 'joins'].map(n => getDocs(collection(db, 'gaps', gid, n))));
  const b = writeBatch(db);
  [...c.docs, ...j.docs].forEach(d => b.delete(d.ref));
  b.delete(invRef(code)); b.delete(gapRef(gid));
  return b.commit();
};
export const putClaim = (gid, c) => setDoc(claimRef(gid, c), { ...c, u: me() });
export const dropClaim = (gid, c) => deleteDoc(claimRef(gid, c));
export const getInvite = async code => { const s = await getDoc(invRef(code)); return s.exists() ? s.data() : null; };
export const putJoin = (gid, j) => setDoc(joinRef(gid, me()), j);
export const dropJoin = (gid, id) => deleteDoc(joinRef(gid, id || me()));
