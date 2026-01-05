/**
 * متجر سعيد - نظام المصادقة (Firebase Auth)
 * ==========================================
 * تصميم وتطوير: Saeed
 */

const Auth = {
    // المستخدم الحالي
    currentUser: null,

    // ================================
    // 🔐 تسجيل الدخول بالهاتف
    // ================================
    
    // إعداد reCAPTCHA
    setupRecaptcha(containerId) {
        window.recaptchaVerifier = new firebase.auth.RecaptchaVerifier(containerId, {
            'size': 'invisible',
            'callback': (response) => {
                console.log('✅ reCAPTCHA verified');
            }
        });
    },

    // إرسال رمز التحقق
    async sendOTP(phoneNumber) {
        try {
            // تنسيق الرقم
            const formattedPhone = phoneNumber.startsWith('+') ? phoneNumber : '+966' + phoneNumber.replace(/^0/, '');
            
            if (!window.recaptchaVerifier) {
                this.setupRecaptcha('recaptcha-container');
            }

            const confirmationResult = await auth.signInWithPhoneNumber(formattedPhone, window.recaptchaVerifier);
            window.confirmationResult = confirmationResult;
            
            return { success: true, message: 'تم إرسال رمز التحقق' };
        } catch (error) {
            console.error('خطأ في إرسال OTP:', error);
            return { success: false, message: this.getErrorMessage(error.code) };
        }
    },

    // التحقق من الرمز
    async verifyOTP(code) {
        try {
            if (!window.confirmationResult) {
                return { success: false, message: 'يرجى طلب رمز جديد' };
            }

            const result = await window.confirmationResult.confirm(code);
            const user = result.user;

            // حفظ/تحديث بيانات المستخدم
            await Database.users.createOrUpdate(user.uid, {
                phone: user.phoneNumber,
                provider: 'phone'
            });

            this.currentUser = user;
            return { success: true, user, isNewUser: result.additionalUserInfo?.isNewUser };
        } catch (error) {
            console.error('خطأ في التحقق:', error);
            return { success: false, message: this.getErrorMessage(error.code) };
        }
    },

    // ================================
    // 🔐 تسجيل الدخول بـ Google
    // ================================
    async signInWithGoogle() {
        try {
            const provider = new firebase.auth.GoogleAuthProvider();
            provider.setCustomParameters({ prompt: 'select_account' });
            
            const result = await auth.signInWithPopup(provider);
            const user = result.user;

            // حفظ/تحديث بيانات المستخدم
            await Database.users.createOrUpdate(user.uid, {
                name: user.displayName,
                email: user.email,
                avatar: user.photoURL,
                provider: 'google'
            });

            this.currentUser = user;
            return { success: true, user, isNewUser: result.additionalUserInfo?.isNewUser };
        } catch (error) {
            console.error('خطأ في تسجيل الدخول بـ Google:', error);
            return { success: false, message: this.getErrorMessage(error.code) };
        }
    },

    // ================================
    // 🔐 تسجيل الدخول بـ Apple
    // ================================
    async signInWithApple() {
        try {
            const provider = new firebase.auth.OAuthProvider('apple.com');
            provider.addScope('email');
            provider.addScope('name');

            const result = await auth.signInWithPopup(provider);
            const user = result.user;

            await Database.users.createOrUpdate(user.uid, {
                name: user.displayName || 'مستخدم Apple',
                email: user.email,
                provider: 'apple'
            });

            this.currentUser = user;
            return { success: true, user };
        } catch (error) {
            console.error('خطأ في تسجيل الدخول بـ Apple:', error);
            return { success: false, message: this.getErrorMessage(error.code) };
        }
    },

    // ================================
    // 👤 إدارة الحساب
    // ================================
    
    // تحديث الملف الشخصي
    async updateProfile(data) {
        try {
            const user = auth.currentUser;
            if (!user) throw new Error('المستخدم غير مسجل');

            // تحديث في Firebase Auth
            if (data.name) {
                await user.updateProfile({ displayName: data.name });
            }

            // تحديث في Firestore
            await Database.users.createOrUpdate(user.uid, data);

            return { success: true };
        } catch (error) {
            console.error('خطأ في تحديث الملف:', error);
            return { success: false, message: error.message };
        }
    },

    // جلب بيانات المستخدم
    async getUserData() {
        try {
            const user = auth.currentUser;
            if (!user) return null;

            const userData = await Database.users.getById(user.uid);
            return {
                uid: user.uid,
                phone: user.phoneNumber,
                email: user.email,
                displayName: user.displayName,
                photoURL: user.photoURL,
                ...userData
            };
        } catch (error) {
            console.error('خطأ في جلب بيانات المستخدم:', error);
            return null;
        }
    },

    // ================================
    // 🚪 تسجيل الخروج
    // ================================
    async signOut() {
        try {
            await auth.signOut();
            this.currentUser = null;
            return { success: true };
        } catch (error) {
            console.error('خطأ في تسجيل الخروج:', error);
            return { success: false, message: error.message };
        }
    },

    // ================================
    // 🔒 التحقق من الأدمن
    // ================================
    async isAdmin() {
        try {
            const user = auth.currentUser;
            if (!user) return false;

            const userData = await Database.users.getById(user.uid);
            return userData?.role === 'admin';
        } catch (error) {
            return false;
        }
    },

    // ================================
    // 👁️ مراقبة حالة المصادقة
    // ================================
    onAuthStateChanged(callback) {
        return auth.onAuthStateChanged(async (user) => {
            this.currentUser = user;
            if (user) {
                const userData = await this.getUserData();
                callback(userData);
            } else {
                callback(null);
            }
        });
    },

    // ================================
    // 🛡️ حماية الصفحات
    // ================================
    
    // التحقق من تسجيل الدخول
    requireAuth(redirectUrl = '/login.html') {
        if (!auth.currentUser) {
            window.location.href = redirectUrl;
            return false;
        }
        return true;
    },

    // التحقق من صلاحيات الأدمن
    async requireAdmin(redirectUrl = '/index.html') {
        if (!await this.isAdmin()) {
            window.location.href = redirectUrl;
            return false;
        }
        return true;
    },

    // ================================
    // 🔧 مساعدات
    // ================================
    
    // ترجمة رسائل الخطأ
    getErrorMessage(errorCode) {
        const messages = {
            'auth/invalid-phone-number': 'رقم الهاتف غير صحيح',
            'auth/too-many-requests': 'محاولات كثيرة، يرجى الانتظار',
            'auth/invalid-verification-code': 'رمز التحقق غير صحيح',
            'auth/code-expired': 'انتهت صلاحية الرمز',
            'auth/popup-closed-by-user': 'تم إغلاق نافذة تسجيل الدخول',
            'auth/cancelled-popup-request': 'تم إلغاء العملية',
            'auth/network-request-failed': 'خطأ في الاتصال بالإنترنت',
            'auth/user-disabled': 'تم تعطيل هذا الحساب',
            'auth/operation-not-allowed': 'هذه الطريقة غير مفعلة'
        };
        return messages[errorCode] || 'حدث خطأ، يرجى المحاولة مرة أخرى';
    },

    // التحقق من تسجيل الدخول
    isLoggedIn() {
        return !!auth.currentUser;
    },

    // جلب المستخدم الحالي
    getCurrentUser() {
        return auth.currentUser;
    }
};

// تصدير
window.Auth = Auth;
