import { initializeApp } from 'firebase/app'
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  createUserWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth'
import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDocs,
  getFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore'

const firebaseConfig = {
  apiKey: 'AIzaSyDoeMVJ0CogF5yWypb5kzxuoEH3Uqnuw4A',
  authDomain: 'schedule-notifier-890b0.firebaseapp.com',
  projectId: 'schedule-notifier-890b0',
  storageBucket: 'schedule-notifier-890b0.firebasestorage.app',
  messagingSenderId: '719511104811',
  appId: '1:719511104811:web:5228eb01d0ab76e70f296e',
}

export const app = initializeApp(firebaseConfig)
export const auth = getAuth(app)
export const db = getFirestore(app)
const authReady = setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn('Firebase auth persistence setup failed:', err)
})

const googleProvider = new GoogleAuthProvider()
googleProvider.setCustomParameters({ prompt: 'select_account' })

export function toAppUser(firebaseUser) {
  if (!firebaseUser) return null
  const providerId = firebaseUser.providerData?.[0]?.providerId || ''

  return {
    id: firebaseUser.uid,
    name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
    email: firebaseUser.email || '',
    photoURL: firebaseUser.photoURL || '',
    provider: providerId === 'google.com' ? 'gmail' : 'email',
  }
}

export async function signInWithGoogleRedirect() {
  try {
    const result = await signInWithPopup(auth, googleProvider)
    return toAppUser(result.user)
  } catch (err) {
    if (
      err?.code === 'auth/popup-blocked' ||
      err?.code === 'auth/popup-closed-by-user' ||
      err?.code === 'auth/cancelled-popup-request'
    ) {
      await signInWithRedirect(auth, googleProvider)
      return null
    }

    throw err
  }
}

export async function signUpWithEmail({ name, email, password }) {
  await authReady
  const credential = await createUserWithEmailAndPassword(auth, email, password)

  if (name) {
    await updateProfile(credential.user, { displayName: name })
  }

  return {
    ...toAppUser(credential.user),
    name: name || credential.user.displayName || email.split('@')[0],
  }
}

export async function signInWithEmail({ email, password }) {
  await authReady
  const credential = await signInWithEmailAndPassword(auth, email, password)
  return toAppUser(credential.user)
}

export async function getGoogleRedirectUser() {
  try {
    await authReady
    const result = await getRedirectResult(auth)
    return result?.user ? toAppUser(result.user) : null
  } catch (err) {
    if (err?.code === 'auth/no-auth-event') return null
    throw err
  }
}

export function watchAuthState(callback) {
  return onAuthStateChanged(auth, (firebaseUser) => {
    callback(toAppUser(firebaseUser))
  })
}

export function logoutFirebase() {
  return signOut(auth)
}

function makeGroupCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase()
}

function requireUser(user) {
  if (!user?.id) throw new Error('Please log in first.')
}

export async function createGroup({ name, user }) {
  requireUser(user)
  const cleanName = name.trim()
  if (!cleanName) throw new Error('Please enter a group name.')

  const group = {
    name: cleanName,
    code: makeGroupCode(),
    ownerId: user.id,
    members: [user.id],
    memberEmails: [user.email || user.name || user.id],
    createdAt: serverTimestamp(),
  }

  const ref = await addDoc(collection(db, 'groups'), group)
  return { id: ref.id, ...group }
}

export async function joinGroupByCode({ code, user }) {
  requireUser(user)
  const cleanCode = code.trim().toUpperCase()
  if (!cleanCode) throw new Error('Please enter a group code.')

  const snapshot = await getDocs(
    query(collection(db, 'groups'), where('code', '==', cleanCode)),
  )

  if (snapshot.empty) throw new Error('Group code was not found.')

  const groupDoc = snapshot.docs[0]
  await updateDoc(groupDoc.ref, {
    members: arrayUnion(user.id),
    memberEmails: arrayUnion(user.email || user.name || user.id),
  })

  return { id: groupDoc.id, ...groupDoc.data() }
}

export async function deleteGroup({ groupId, user }) {
  requireUser(user)
  if (!groupId) throw new Error('Please select a group first.')

  const eventsSnapshot = await getDocs(collection(db, 'groups', groupId, 'events'))
  await Promise.all(eventsSnapshot.docs.map((eventDoc) => deleteDoc(eventDoc.ref)))
  await deleteDoc(doc(db, 'groups', groupId))
}

export function watchUserGroups(user, callback, onError) {
  if (!user?.id) {
    callback([])
    return () => {}
  }

  return onSnapshot(
    query(collection(db, 'groups'), where('members', 'array-contains', user.id)),
    (snapshot) => {
      callback(snapshot.docs.map((groupDoc) => ({ id: groupDoc.id, ...groupDoc.data() })))
    },
    onError,
  )
}

export function watchGroupEvents(groupId, callback, onError) {
  if (!groupId) {
    callback([])
    return () => {}
  }

  return onSnapshot(
    collection(db, 'groups', groupId, 'events'),
    (snapshot) => {
      callback(snapshot.docs.map((eventDoc) => ({ id: eventDoc.id, ...eventDoc.data() })))
    },
    onError,
  )
}

export function addGroupEvent(groupId, event) {
  return addDoc(collection(db, 'groups', groupId, 'events'), {
    ...event,
    completed: event.completed ?? false,
    notifiedEarly: false,
    notifiedNow: false,
    alarmDismissed: false,
    createdAt: serverTimestamp(),
  })
}

export function updateGroupEvent(groupId, id, updates) {
  return updateDoc(doc(db, 'groups', groupId, 'events', id), {
    ...updates,
    notifiedEarly: false,
    notifiedNow: false,
    alarmDismissed: false,
  })
}

export function deleteGroupEvent(groupId, id) {
  return deleteDoc(doc(db, 'groups', groupId, 'events', id))
}

export function patchGroupEvent(groupId, id, updates) {
  return updateDoc(doc(db, 'groups', groupId, 'events', id), updates)
}
