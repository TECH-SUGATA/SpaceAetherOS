// Sign-in: email (backend) and Google (Firebase, then backend)
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, sendPasswordResetEmail, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendEmailVerification, updateProfile } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';

// Public Firebase Web App configuration. Never put the Firebase Admin private key here.
const firebaseAuth = getAuth(initializeApp({
  apiKey: 'AIzaSyD_hg5n7_LRf8nHyKICrotzY6P0vfFZ2YA',
  authDomain: 'aetheros-4e7ca.firebaseapp.com',
  projectId: 'aetheros-4e7ca',
  storageBucket: 'aetheros-4e7ca.firebasestorage.app',
  messagingSenderId: '82568974067',
  appId: '1:82568974067:web:497724e2a21bb08990f186',
}));
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });

const session = async (user) => window.Aether.api('/api/auth/firebase', { idToken: await user.getIdToken(true) });

window.Aether.google = async () => session((await signInWithPopup(firebaseAuth, provider)).user);

// New email accounts live in Firebase and must be verified once
window.Aether.signUp = async (name, email, password) => {
  try {
    const { user } = await createUserWithEmailAndPassword(firebaseAuth, email, password);
    await updateProfile(user, { displayName: name });
    await sendEmailVerification(user);
    await signOut(firebaseAuth);
  } catch (err) {
    throw new Error(err.code === 'auth/email-already-in-use' ? 'This email already has an account. Log in or use "Forgot password".'
      : err.code === 'auth/weak-password' ? 'Choose a stronger password.' : 'Could not create the account. Try again.');
  }
};

// Returns null when Firebase does not accept these details
window.Aether.logIn = async (email, password) => {
  let user;
  try {
    ({ user } = await signInWithEmailAndPassword(firebaseAuth, email, password));
  } catch (err) {
    if (err.code === 'auth/too-many-requests') throw new Error('Too many attempts. Try again later.');
    return null;
  }
  try {
    if (!user.emailVerified) {
      await sendEmailVerification(user).catch(() => {});
      throw new Error('Verify your email first. We sent you a link. Check spam too.');
    }
    return await session(user);
  } finally {
    await signOut(firebaseAuth);
  }
};

// Forgot password: Firebase sends the link
window.Aether.sendReset = async (email) => {
  try {
    await sendPasswordResetEmail(firebaseAuth, email);
  } catch (err) {
    if (err.code === 'auth/user-not-found') return; // do not reveal which emails exist
    throw new Error(err.code === 'auth/too-many-requests' ? 'Too many requests. Try again later.' : 'Could not send the email. Try again.');
  }
};
window.Aether.googleSignOut = () => signOut(firebaseAuth).catch(() => {});
