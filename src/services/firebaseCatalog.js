import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
} from 'firebase/firestore';
import { getFirebaseDb, isFirebaseConfigured } from '../lib/firebase';

export async function fetchFirestoreCollection(name) {
  if (!isFirebaseConfigured) return [];
  const db = getFirebaseDb();
  if (!db) return [];
  const q = query(collection(db, name), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ firestoreId: d.id, ...d.data() }));
}

export async function addFirestoreComponent(payload) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase is not configured.');
  return addDoc(collection(db, 'components'), {
    ...payload,
    createdAt: serverTimestamp(),
  });
}

export async function addFirestoreProject(payload) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase is not configured.');
  return addDoc(collection(db, 'projects'), {
    ...payload,
    verifiedByClient: true,
    createdAt: serverTimestamp(),
  });
}

export async function deleteFirestoreItem(collectionName, firestoreId) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase is not configured.');
  return deleteDoc(doc(db, collectionName, firestoreId));
}
