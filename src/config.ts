// إعدادات الويب العامة (ليست أسراراً). يمكن تجاوزها بمتغيرات VITE_* عند البناء.
const e = import.meta.env
export const cfg = {
  apiKey: e.VITE_FB_API_KEY || 'AIzaSyBdceNR_5ar8T04u-qQDNcmjUptd8ctP_c',
  authDomain: e.VITE_FB_AUTH_DOMAIN || 'ananas-academy-d09e2.firebaseapp.com',
  projectId: e.VITE_FB_PROJECT_ID || 'ananas-academy-d09e2',
  storageBucket: e.VITE_FB_BUCKET || 'ananas-academy-d09e2.firebasestorage.app',
  messagingSenderId: e.VITE_FB_SENDER_ID || '964459560905',
  appId: e.VITE_FB_APP_ID || '1:964459560905:web:46042a3ce20a81cb027218',
  region: e.VITE_FB_REGION || 'europe-west1',
  cloud: e.VITE_CLOUDINARY_CLOUD || 'gdxfziqt',
  preset: e.VITE_CLOUDINARY_PRESET || 'ananas-academy',
}
try { const q = new URLSearchParams(location.search).get('demo'); if (q === '1') localStorage.setItem('forceDemo', '1'); if (q === '0') localStorage.removeItem('forceDemo') } catch {}
export const forceDemo = () => { try { return localStorage.getItem('forceDemo') === '1' } catch { return false } }
