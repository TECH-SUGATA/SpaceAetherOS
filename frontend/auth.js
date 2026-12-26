// Sign-in: email (backend) and Google (Firebase, then backend)
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';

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

window.Aether.google = async () => {
  const credential = await signInWithPopup(firebaseAuth, provider);
  return window.Aether.api('/api/auth/google', { idToken: await credential.user.getIdToken(true) });
};
window.Aether.googleSignOut = () => signOut(firebaseAuth).catch(() => {});
