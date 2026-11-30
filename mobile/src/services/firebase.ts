import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://ais-pre-xfzrgw46vsfhrd2lc2ul74-614920855674.asia-southeast1.run.app';
