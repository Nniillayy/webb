import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "AIzaSyBjB0ycEszGoi67u09fndQ6Rxvx__bNS8c",
  authDomain: "path2-5a856.firebaseapp.com",
  projectId: "path2-5a856",
  storageBucket: "path2-5a856.firebasestorage.app",
  messagingSenderId: "87700072871",
  appId: "1:87700072871:web:2938f436b96b557a07ee82"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app); // Add this line

export const collections = {
  users: 'users',
  subjects: 'subjects',
  marks: 'marks',
  attendance: 'attendance',
  submissions: 'submissions'
} as const;