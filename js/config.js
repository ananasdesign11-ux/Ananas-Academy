// ضع هنا إعدادات مشروعك. هذه القيم ليست سرية (الحماية في firestore.rules).
export const firebaseConfig = {
  apiKey: 'AIzaSyBdceNR_5ar8T04u-qQDNcmjUptd8ctP_c',
  authDomain: 'ananas-academy-d09e2.firebaseapp.com',
  projectId: 'ananas-academy-d09e2',
  storageBucket: 'ananas-academy-d09e2.firebasestorage.app',
  messagingSenderId: '964459560905',
  appId: '1:964459560905:web:46042a3ce20a81cb027218',
};

export const cloudinaryConfig = {
  cloudName: 'gdxfziqt',
  uploadPreset: 'ananas-academy', // Unsigned upload preset
};

export const FIREBASE_VERSION = '10.12.2';
export const isConfigured = () => !firebaseConfig.apiKey.startsWith('PUT_');
export const cloudinaryReady = () => !cloudinaryConfig.cloudName.startsWith('PUT_');

// المساعد الذكي: رابط الـ Worker بعد نشره (يمكن ضبطه أيضاً من إعدادات الإدارة). لا تضع هنا أي مفتاح
export const aiConfig = { endpoint: '' };
