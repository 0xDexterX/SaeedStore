/**
 * متجر سعيد - إعداد Firebase
 * ================================
 * 
 * خطوات الإعداد:
 * 1. اذهب إلى https://console.firebase.google.com
 * 2. أنشئ مشروع جديد باسم "saeed-store"
 * 3. فعّل Authentication > Phone و Google
 * 4. فعّل Firestore Database
 * 5. انسخ بيانات الـ Config وضعها هنا
 */

// ================================
// 🔥 ضع بيانات Firebase الخاصة بك هنا
// ================================
const firebaseConfig = {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_PROJECT.firebaseapp.com",
    projectId: "YOUR_PROJECT_ID",
    storageBucket: "YOUR_PROJECT.appspot.com",
    messagingSenderId: "YOUR_SENDER_ID",
    appId: "YOUR_APP_ID"
};

// تهيئة Firebase
firebase.initializeApp(firebaseConfig);

// المراجع الرئيسية
const auth = firebase.auth();
const db = firebase.firestore();
const storage = firebase.storage();

// إعداد اللغة العربية للتحقق بالهاتف
auth.languageCode = 'ar';

console.log('✅ تم تهيئة Firebase بنجاح');
