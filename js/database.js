/**
 * متجر سعيد - قاعدة البيانات (Firebase Firestore)
 * ================================================
 * تصميم وتطوير: Saeed
 */

const Database = {
    
    // ================================
    // 📦 المنتجات
    // ================================
    products: {
        // جلب كل المنتجات
        async getAll(filters = {}) {
            try {
                let query = db.collection('products');
                
                if (filters.category && filters.category !== 'الكل') {
                    query = query.where('category', '==', filters.category);
                }
                if (filters.active !== undefined) {
                    query = query.where('active', '==', filters.active);
                }
                if (filters.featured) {
                    query = query.where('featured', '==', true);
                }
                
                const snapshot = await query.get();
                return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            } catch (error) {
                console.error('خطأ في جلب المنتجات:', error);
                return [];
            }
        },

        // جلب منتج واحد
        async getById(id) {
            try {
                const doc = await db.collection('products').doc(id).get();
                return doc.exists ? { id: doc.id, ...doc.data() } : null;
            } catch (error) {
                console.error('خطأ في جلب المنتج:', error);
                return null;
            }
        },

        // إضافة منتج جديد
        async add(productData) {
            try {
                const data = {
                    ...productData,
                    sold: 0,
                    rating: 0,
                    reviews: 0,
                    active: true,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                };
                const docRef = await db.collection('products').add(data);
                return { id: docRef.id, ...data };
            } catch (error) {
                console.error('خطأ في إضافة المنتج:', error);
                throw error;
            }
        },

        // تحديث منتج
        async update(id, updates) {
            try {
                updates.updatedAt = firebase.firestore.FieldValue.serverTimestamp();
                await db.collection('products').doc(id).update(updates);
                return { id, ...updates };
            } catch (error) {
                console.error('خطأ في تحديث المنتج:', error);
                throw error;
            }
        },

        // حذف منتج
        async delete(id) {
            try {
                await db.collection('products').doc(id).delete();
                return true;
            } catch (error) {
                console.error('خطأ في حذف المنتج:', error);
                throw error;
            }
        },

        // البحث في المنتجات
        async search(searchTerm) {
            try {
                const snapshot = await db.collection('products').get();
                const products = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                const term = searchTerm.toLowerCase();
                return products.filter(p => 
                    p.name.toLowerCase().includes(term) || 
                    p.description?.toLowerCase().includes(term)
                );
            } catch (error) {
                console.error('خطأ في البحث:', error);
                return [];
            }
        },

        // الاستماع للتغييرات في الوقت الحقيقي
        onSnapshot(callback) {
            return db.collection('products')
                .where('active', '==', true)
                .onSnapshot(snapshot => {
                    const products = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                    callback(products);
                });
        }
    },

    // ================================
    // 📂 الأقسام
    // ================================
    categories: {
        async getAll() {
            try {
                const snapshot = await db.collection('categories').orderBy('order').get();
                return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            } catch (error) {
                console.error('خطأ في جلب الأقسام:', error);
                return [];
            }
        },

        async add(categoryData) {
            try {
                const docRef = await db.collection('categories').add(categoryData);
                return { id: docRef.id, ...categoryData };
            } catch (error) {
                console.error('خطأ في إضافة القسم:', error);
                throw error;
            }
        }
    },

    // ================================
    // 🛒 سلة التسوق
    // ================================
    cart: {
        // جلب سلة المستخدم
        async get(userId) {
            try {
                const doc = await db.collection('carts').doc(userId).get();
                return doc.exists ? doc.data().items : [];
            } catch (error) {
                console.error('خطأ في جلب السلة:', error);
                return [];
            }
        },

        // إضافة للسلة
        async addItem(userId, productId, quantity = 1) {
            try {
                const cartRef = db.collection('carts').doc(userId);
                const cart = await cartRef.get();
                let items = cart.exists ? cart.data().items : [];
                
                const existingIndex = items.findIndex(item => item.productId === productId);
                
                if (existingIndex > -1) {
                    items[existingIndex].quantity += quantity;
                } else {
                    items.push({ productId, quantity, addedAt: new Date() });
                }
                
                await cartRef.set({ items, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
                return items;
            } catch (error) {
                console.error('خطأ في إضافة للسلة:', error);
                throw error;
            }
        },

        // تحديث الكمية
        async updateQuantity(userId, productId, quantity) {
            try {
                const cartRef = db.collection('carts').doc(userId);
                const cart = await cartRef.get();
                let items = cart.exists ? cart.data().items : [];
                
                if (quantity <= 0) {
                    items = items.filter(item => item.productId !== productId);
                } else {
                    const index = items.findIndex(item => item.productId === productId);
                    if (index > -1) items[index].quantity = quantity;
                }
                
                await cartRef.set({ items, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
                return items;
            } catch (error) {
                console.error('خطأ في تحديث السلة:', error);
                throw error;
            }
        },

        // حذف من السلة
        async removeItem(userId, productId) {
            return this.updateQuantity(userId, productId, 0);
        },

        // تفريغ السلة
        async clear(userId) {
            try {
                await db.collection('carts').doc(userId).delete();
                return [];
            } catch (error) {
                console.error('خطأ في تفريغ السلة:', error);
                throw error;
            }
        }
    },

    // ================================
    // 📦 الطلبات
    // ================================
    orders: {
        // إنشاء طلب جديد
        async create(orderData) {
            try {
                // توليد رقم طلب فريد
                const orderNumber = 'ORD' + Date.now().toString().slice(-8);
                
                const data = {
                    ...orderData,
                    orderNumber,
                    status: 'pending',
                    paymentStatus: orderData.paymentMethod === 'cod' ? 'pending' : 'processing',
                    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
                    statusHistory: [{
                        status: 'pending',
                        timestamp: new Date(),
                        note: 'تم إنشاء الطلب'
                    }]
                };
                
                const docRef = await db.collection('orders').add(data);
                
                // تحديث مخزون المنتجات
                for (const item of orderData.items) {
                    await db.collection('products').doc(item.productId).update({
                        stock: firebase.firestore.FieldValue.increment(-item.quantity),
                        sold: firebase.firestore.FieldValue.increment(item.quantity)
                    });
                }
                
                return { id: docRef.id, orderNumber, ...data };
            } catch (error) {
                console.error('خطأ في إنشاء الطلب:', error);
                throw error;
            }
        },

        // جلب طلبات المستخدم
        async getByUser(userId) {
            try {
                const snapshot = await db.collection('orders')
                    .where('userId', '==', userId)
                    .orderBy('createdAt', 'desc')
                    .get();
                return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            } catch (error) {
                console.error('خطأ في جلب الطلبات:', error);
                return [];
            }
        },

        // جلب كل الطلبات (للأدمن)
        async getAll(filters = {}) {
            try {
                let query = db.collection('orders').orderBy('createdAt', 'desc');
                
                if (filters.status) {
                    query = query.where('status', '==', filters.status);
                }
                if (filters.limit) {
                    query = query.limit(filters.limit);
                }
                
                const snapshot = await query.get();
                return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            } catch (error) {
                console.error('خطأ في جلب الطلبات:', error);
                return [];
            }
        },

        // جلب طلب واحد
        async getById(orderId) {
            try {
                const doc = await db.collection('orders').doc(orderId).get();
                return doc.exists ? { id: doc.id, ...doc.data() } : null;
            } catch (error) {
                console.error('خطأ في جلب الطلب:', error);
                return null;
            }
        },

        // تحديث حالة الطلب
        async updateStatus(orderId, status, note = '') {
            try {
                const orderRef = db.collection('orders').doc(orderId);
                
                await orderRef.update({
                    status,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
                    statusHistory: firebase.firestore.FieldValue.arrayUnion({
                        status,
                        timestamp: new Date(),
                        note
                    })
                });
                
                return true;
            } catch (error) {
                console.error('خطأ في تحديث حالة الطلب:', error);
                throw error;
            }
        },

        // الاستماع لطلبات جديدة (للأدمن)
        onNewOrders(callback) {
            return db.collection('orders')
                .where('status', '==', 'pending')
                .onSnapshot(snapshot => {
                    const orders = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                    callback(orders);
                });
        }
    },

    // ================================
    // 👥 المستخدمين
    // ================================
    users: {
        // إنشاء/تحديث مستخدم
        async createOrUpdate(userId, userData) {
            try {
                const userRef = db.collection('users').doc(userId);
                const user = await userRef.get();
                
                if (user.exists) {
                    await userRef.update({
                        ...userData,
                        lastLogin: firebase.firestore.FieldValue.serverTimestamp()
                    });
                } else {
                    await userRef.set({
                        ...userData,
                        role: 'customer',
                        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                        lastLogin: firebase.firestore.FieldValue.serverTimestamp()
                    });
                }
                
                return { id: userId, ...userData };
            } catch (error) {
                console.error('خطأ في حفظ المستخدم:', error);
                throw error;
            }
        },

        // جلب مستخدم
        async getById(userId) {
            try {
                const doc = await db.collection('users').doc(userId).get();
                return doc.exists ? { id: doc.id, ...doc.data() } : null;
            } catch (error) {
                console.error('خطأ في جلب المستخدم:', error);
                return null;
            }
        },

        // جلب كل المستخدمين (للأدمن)
        async getAll() {
            try {
                const snapshot = await db.collection('users')
                    .where('role', '==', 'customer')
                    .orderBy('createdAt', 'desc')
                    .get();
                return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            } catch (error) {
                console.error('خطأ في جلب المستخدمين:', error);
                return [];
            }
        },

        // تحديث العنوان
        async updateAddress(userId, address) {
            try {
                await db.collection('users').doc(userId).update({
                    address,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                return true;
            } catch (error) {
                console.error('خطأ في تحديث العنوان:', error);
                throw error;
            }
        }
    },

    // ================================
    // ❤️ المفضلة
    // ================================
    wishlist: {
        async get(userId) {
            try {
                const doc = await db.collection('wishlists').doc(userId).get();
                return doc.exists ? doc.data().products : [];
            } catch (error) {
                console.error('خطأ في جلب المفضلة:', error);
                return [];
            }
        },

        async toggle(userId, productId) {
            try {
                const wishlistRef = db.collection('wishlists').doc(userId);
                const wishlist = await wishlistRef.get();
                let products = wishlist.exists ? wishlist.data().products : [];
                
                const index = products.indexOf(productId);
                if (index > -1) {
                    products.splice(index, 1);
                } else {
                    products.push(productId);
                }
                
                await wishlistRef.set({ products, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
                return products;
            } catch (error) {
                console.error('خطأ في تحديث المفضلة:', error);
                throw error;
            }
        }
    },

    // ================================
    // 🎟️ كوبونات الخصم
    // ================================
    coupons: {
        async validate(code) {
            try {
                const snapshot = await db.collection('coupons')
                    .where('code', '==', code.toUpperCase())
                    .where('active', '==', true)
                    .get();
                
                if (snapshot.empty) {
                    return { valid: false, message: 'كود الخصم غير صحيح' };
                }
                
                const coupon = { id: snapshot.docs[0].id, ...snapshot.docs[0].data() };
                
                // التحقق من الصلاحية
                if (coupon.expiresAt && coupon.expiresAt.toDate() < new Date()) {
                    return { valid: false, message: 'كود الخصم منتهي الصلاحية' };
                }
                
                if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
                    return { valid: false, message: 'تم استنفاد كود الخصم' };
                }
                
                return { valid: true, coupon };
            } catch (error) {
                console.error('خطأ في التحقق من الكوبون:', error);
                return { valid: false, message: 'حدث خطأ' };
            }
        },

        async use(couponId) {
            try {
                await db.collection('coupons').doc(couponId).update({
                    usedCount: firebase.firestore.FieldValue.increment(1)
                });
                return true;
            } catch (error) {
                console.error('خطأ في استخدام الكوبون:', error);
                throw error;
            }
        }
    },

    // ================================
    // 🚚 شركات الشحن
    // ================================
    shipping: {
        async getActive() {
            try {
                const snapshot = await db.collection('shipping')
                    .where('active', '==', true)
                    .get();
                return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            } catch (error) {
                console.error('خطأ في جلب شركات الشحن:', error);
                return [];
            }
        },

        async getAll() {
            try {
                const snapshot = await db.collection('shipping').get();
                return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            } catch (error) {
                console.error('خطأ في جلب شركات الشحن:', error);
                return [];
            }
        },

        async update(id, data) {
            try {
                await db.collection('shipping').doc(id).update(data);
                return true;
            } catch (error) {
                console.error('خطأ في تحديث شركة الشحن:', error);
                throw error;
            }
        }
    },

    // ================================
    // 📊 التحليلات والإحصائيات
    // ================================
    analytics: {
        // إحصائيات لوحة التحكم
        async getDashboardStats() {
            try {
                const [products, orders, users] = await Promise.all([
                    db.collection('products').get(),
                    db.collection('orders').get(),
                    db.collection('users').where('role', '==', 'customer').get()
                ]);
                
                const allOrders = orders.docs.map(doc => doc.data());
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                
                const todayOrders = allOrders.filter(o => 
                    o.createdAt?.toDate() >= today
                );
                
                const totalRevenue = allOrders
                    .filter(o => o.status !== 'cancelled')
                    .reduce((sum, o) => sum + (o.total || 0), 0);
                
                const todayRevenue = todayOrders
                    .filter(o => o.status !== 'cancelled')
                    .reduce((sum, o) => sum + (o.total || 0), 0);
                
                return {
                    totalProducts: products.size,
                    totalOrders: orders.size,
                    totalCustomers: users.size,
                    totalRevenue,
                    todayRevenue,
                    todayOrders: todayOrders.length,
                    pendingOrders: allOrders.filter(o => o.status === 'pending').length
                };
            } catch (error) {
                console.error('خطأ في جلب الإحصائيات:', error);
                return {};
            }
        },

        // المنتجات الأكثر مبيعاً
        async getTopProducts(limit = 5) {
            try {
                const snapshot = await db.collection('products')
                    .orderBy('sold', 'desc')
                    .limit(limit)
                    .get();
                return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            } catch (error) {
                console.error('خطأ في جلب أفضل المنتجات:', error);
                return [];
            }
        },

        // تقرير المبيعات
        async getSalesReport(startDate, endDate) {
            try {
                const snapshot = await db.collection('orders')
                    .where('createdAt', '>=', startDate)
                    .where('createdAt', '<=', endDate)
                    .where('status', '!=', 'cancelled')
                    .get();
                
                const orders = snapshot.docs.map(doc => doc.data());
                
                return {
                    totalOrders: orders.length,
                    totalRevenue: orders.reduce((sum, o) => sum + (o.total || 0), 0),
                    averageOrderValue: orders.length > 0 
                        ? orders.reduce((sum, o) => sum + (o.total || 0), 0) / orders.length 
                        : 0
                };
            } catch (error) {
                console.error('خطأ في جلب تقرير المبيعات:', error);
                return {};
            }
        }
    },

    // ================================
    // ⚙️ الإعدادات
    // ================================
    settings: {
        async get() {
            try {
                const doc = await db.collection('settings').doc('store').get();
                return doc.exists ? doc.data() : {};
            } catch (error) {
                console.error('خطأ في جلب الإعدادات:', error);
                return {};
            }
        },

        async update(settings) {
            try {
                await db.collection('settings').doc('store').set(settings, { merge: true });
                return true;
            } catch (error) {
                console.error('خطأ في تحديث الإعدادات:', error);
                throw error;
            }
        }
    },

    // ================================
    // 🔧 تهيئة البيانات الأولية
    // ================================
    async initializeData() {
        try {
            // التحقق من وجود بيانات
            const products = await db.collection('products').limit(1).get();
            if (!products.empty) {
                console.log('✅ البيانات موجودة مسبقاً');
                return;
            }

            console.log('📦 جاري إضافة البيانات الأولية...');

            // إضافة الأقسام
            const categories = [
                { name: 'إلكترونيات', icon: '💻', order: 1 },
                { name: 'أزياء', icon: '👔', order: 2 },
                { name: 'إكسسوارات', icon: '💍', order: 3 },
                { name: 'منزل وحديقة', icon: '🏠', order: 4 },
                { name: 'رياضة', icon: '⚽', order: 5 }
            ];
            for (const cat of categories) {
                await db.collection('categories').add(cat);
            }

            // إضافة المنتجات
            const productsData = [
                { name: "سماعات لاسلكية برو", category: "إلكترونيات", price: 299, oldPrice: 399, emoji: "🎧", description: "سماعات بلوتوث عالية الجودة مع عزل للضوضاء", stock: 50, sold: 89, rating: 4.8, reviews: 124, active: true, featured: true },
                { name: "ساعة ذكية سبورت", category: "إلكترونيات", price: 499, oldPrice: null, emoji: "⌚", description: "ساعة ذكية متعددة الاستخدامات", stock: 35, sold: 178, rating: 4.9, reviews: 256, active: true, featured: true },
                { name: "حقيبة جلد فاخرة", category: "أزياء", price: 350, oldPrice: 450, emoji: "👜", description: "حقيبة من الجلد الطبيعي", stock: 25, sold: 67, rating: 4.7, reviews: 89, active: true, featured: false },
                { name: "نظارة شمسية كلاسيك", category: "إكسسوارات", price: 180, oldPrice: 220, emoji: "🕶️", description: "نظارة شمسية بتصميم كلاسيكي", stock: 100, sold: 145, rating: 4.5, reviews: 67, active: true, featured: true },
                { name: "كمبيوتر محمول ألترا", category: "إلكترونيات", price: 4500, oldPrice: 5200, emoji: "💻", description: "لابتوب خفيف وقوي", stock: 15, sold: 23, rating: 4.9, reviews: 45, active: true, featured: true },
                { name: "كاميرا احترافية", category: "إلكترونيات", price: 2800, oldPrice: null, emoji: "📷", description: "كاميرا رقمية بدقة 4K", stock: 20, sold: 19, rating: 4.8, reviews: 34, active: true, featured: false },
                { name: "سبيكر بلوتوث", category: "إلكترونيات", price: 220, oldPrice: 280, emoji: "🔊", description: "مكبر صوت محمول", stock: 80, sold: 234, rating: 4.6, reviews: 198, active: true, featured: false },
                { name: "محفظة جلد رجالي", category: "إكسسوارات", price: 150, oldPrice: null, emoji: "👛", description: "محفظة أنيقة من الجلد", stock: 120, sold: 287, rating: 4.7, reviews: 312, active: true, featured: true }
            ];
            for (const prod of productsData) {
                prod.createdAt = firebase.firestore.FieldValue.serverTimestamp();
                await db.collection('products').add(prod);
            }

            // إضافة شركات الشحن
            const shippingData = [
                { name: "أرامكس", logo: "🚚", baseRate: 25, perKg: 5, estimatedDays: "2-4", active: true },
                { name: "SMSA", logo: "📦", baseRate: 20, perKg: 4, estimatedDays: "1-3", active: true },
                { name: "DHL", logo: "✈️", baseRate: 35, perKg: 8, estimatedDays: "1-2", active: true },
                { name: "FedEx", logo: "🛫", baseRate: 40, perKg: 10, estimatedDays: "1-2", active: false }
            ];
            for (const ship of shippingData) {
                await db.collection('shipping').add(ship);
            }

            // إضافة كوبون ترحيبي
            await db.collection('coupons').add({
                code: "WELCOME10",
                type: "percentage",
                value: 10,
                minOrder: 100,
                maxDiscount: 50,
                usageLimit: 100,
                usedCount: 0,
                active: true,
                expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000) // سنة
            });

            // إضافة الإعدادات
            await db.collection('settings').doc('store').set({
                storeName: "متجر سعيد",
                storeEmail: "info@saeedstore.com",
                storePhone: "0500000000",
                currency: "SAR",
                currencySymbol: "ر.س",
                taxRate: 15,
                freeShippingMin: 500
            });

            console.log('✅ تم إضافة البيانات الأولية بنجاح!');
        } catch (error) {
            console.error('❌ خطأ في تهيئة البيانات:', error);
        }
    }
};

// تصدير قاعدة البيانات
window.Database = Database;
