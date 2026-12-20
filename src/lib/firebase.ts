'use client';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
// إعدادات عميل Firebase مصمَّمة لتكون علنية؛ الحماية الفعلية في firestore.rules
const firebaseConfig = {
  apiKey: 'AIzaSyDLQtil_zZwOtfJQ9-62qYI6nsUOk_M2YM',
  authDomain: 'ananas-academy-35cd3.firebaseapp.com',
  projectId: 'ananas-academy-35cd3',
  storageBucket: 'ananas-academy-35cd3.firebasestorage.app',
  messagingSenderId: '369649097917',
  appId: '1:369649097917:web:bdbe3035ed613e72fe2bd4',
};
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
