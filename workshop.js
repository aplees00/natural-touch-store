/* ============================================
   ورشة الصياغة - API
   ============================================ */

const W_URL = "https://ylirrkzuonwyiicczotc.supabase.co";
const W_KEY = "sb_publishable_pzM97Ikwr3h_ez4CHLPhJw_DEX10YGC";

async function wsb(path, options = {}) {
    const url = W_URL + "/rest/v1" + path;
    const headers = {
        "apikey": W_KEY,
        "Authorization": "Bearer " + W_KEY,
        "Content-Type": "application/json",
        "Prefer": "return=representation",
        ...(options.headers || {})
    };
    try {
        const res = await fetch(url, { ...options, headers });
        const text = await res.text();
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.substring(0, 150)}`);
        return text ? JSON.parse(text) : null;
    } catch (err) {
        console.error("❌ Workshop API:", err);
        throw err;
    }
}

/* ========== المراحل ========== */
const Stages = {
    async list() {
        return await wsb("/workshop_stages?select=*&order=order_index.asc");
    },
    async get(id) {
        const rows = await wsb(`/workshop_stages?id=eq.${id}&select=*`);
        return rows?.[0] || null;
    },
    async create(d) {
        // إيجاد أعلى ترتيب
        const all = await this.list() || [];
        const maxOrder = all.length > 0 ? Math.max(...all.map(s => s.order_index)) : 0;
        return await wsb("/workshop_stages", {
            method: "POST",
            body: JSON.stringify({
                name: d.name,
                description: d.description || null,
                icon: d.icon || "🔧",
                order_index: d.order_index || (maxOrder + 1),
                default_worker_id: d.default_worker_id || null,
                is_final: !!d.is_final
            })
        });
    },
    async update(id, d) {
        return await wsb(`/workshop_stages?id=eq.${id}`, {
            method: "PATCH",
            body: JSON.stringify({
                name: d.name,
                description: d.description || null,
                icon: d.icon || "🔧",
                order_index: d.order_index,
                default_worker_id: d.default_worker_id || null,
                is_final: !!d.is_final
            })
        });
    },
    async remove(id) {
        return await wsb(`/workshop_stages?id=eq.${id}`, { method: "DELETE" });
    },
    async reorder(list) {
        // list = [{id, order_index}, ...]
        const promises = list.map(item => 
            wsb(`/workshop_stages?id=eq.${item.id}`, {
                method: "PATCH",
                body: JSON.stringify({ order_index: item.order_index })
            })
        );
        return Promise.all(promises);
    }
};

/* ========== العمال والصاغة ========== */
const Workers = {
    async list() {
        return await wsb("/workshop_workers?select=*&order=created_at.asc");
    },
    async get(id) {
        const rows = await wsb(`/workshop_workers?id=eq.${id}&select=*`);
        return rows?.[0] || null;
    },
    async findByUsername(username) {
        const rows = await wsb(`/workshop_workers?username=eq.${encodeURIComponent(username)}&select=*`);
        return rows?.[0] || null;
    },
    async create(d) {
        return await wsb("/workshop_workers", {
            method: "POST",
            body: JSON.stringify({
                name: d.name,
                phone: d.phone || null,
                username: d.username,
                password: d.password,
                role: d.role || "worker",
                is_active: d.is_active !== false
            })
        });
    },
    async update(id, d) {
        const payload = {
            name: d.name,
            phone: d.phone || null,
            username: d.username,
            role: d.role || "worker",
            is_active: d.is_active !== false
        };
        if (d.password) payload.password = d.password;
        return await wsb(`/workshop_workers?id=eq.${id}`, {
            method: "PATCH",
            body: JSON.stringify(payload)
        });
    },
    async remove(id) {
        return await wsb(`/workshop_workers?id=eq.${id}`, { method: "DELETE" });
    }
};

/* ========== طلبات الورشة ========== */
const WorkshopOrders = {
    async list() {
        return await wsb("/workshop_orders?select=*&order=created_at.desc");
    },
    async get(id) {
        const rows = await wsb(`/workshop_orders?id=eq.${id}&select=*`);
        return rows?.[0] || null;
    },
    async findByNumber(orderNumber) {
        const rows = await wsb(`/workshop_orders?order_number=eq.${encodeURIComponent(orderNumber)}&select=*`);
        return rows?.[0] || null;
    },
    async listByWorker(workerId) {
        return await wsb(`/workshop_orders?current_worker_id=eq.${workerId}&select=*&order=created_at.desc`);
    },
    async create(d) {
        // جلب المرحلة الأولى
        const stages = await Stages.list() || [];
        const firstStage = stages[0];
        
        return await wsb("/workshop_orders", {
            method: "POST",
            body: JSON.stringify({
                order_number: d.order_number,
                customer_name: d.customer_name || null,
                customer_phone: d.customer_phone || null,
                items: d.items || [],
                notes: d.notes || null,
                current_stage_id: firstStage?.id || null,
                current_worker_id: firstStage?.default_worker_id || null,
                status: "pending",
                priority: d.priority || "normal",
                started_at: new Date().toISOString()
            })
        });
    },
    async update(id, d) {
        return await wsb(`/workshop_orders?id=eq.${id}`, {
            method: "PATCH",
            body: JSON.stringify(d)
        });
    },
    async updateStage(id, stageId, workerId) {
        return await wsb(`/workshop_orders?id=eq.${id}`, {
            method: "PATCH",
            body: JSON.stringify({
                current_stage_id: stageId,
                current_worker_id: workerId
            })
        });
    },
    async complete(id) {
        return await wsb(`/workshop_orders?id=eq.${id}`, {
            method: "PATCH",
            body: JSON.stringify({
                status: "done",
                completed_at: new Date().toISOString()
            })
        });
    },
    async remove(id) {
        return await wsb(`/workshop_orders?id=eq.${id}`, { method: "DELETE" });
    }
};

/* ========== سجل المراحل ========== */
const StageHistory = {
    async listByOrder(orderId) {
        return await wsb(`/order_stage_history?workshop_order_id=eq.${orderId}&select=*&order=started_at.asc`);
    },
    async create(d) {
        return await wsb("/order_stage_history", {
            method: "POST",
            body: JSON.stringify({
                workshop_order_id: d.workshop_order_id,
                stage_id: d.stage_id || null,
                stage_name: d.stage_name || null,
                worker_id: d.worker_id || null,
                worker_name: d.worker_name || null,
                status: d.status || "pending",
                notes: d.notes || null,
                image_url: d.image_url || null
            })
        });
    },
    async complete(id, notes, imageUrl) {
        return await wsb(`/order_stage_history?id=eq.${id}`, {
            method: "PATCH",
            body: JSON.stringify({
                status: "completed",
                notes: notes || null,
                image_url: imageUrl || null,
                completed_at: new Date().toISOString()
            })
        });
    },
    async remove(id) {
        return await wsb(`/order_stage_history?id=eq.${id}`, { method: "DELETE" });
    }
};

/* ========== الإشعارات ========== */
const Notifications = {
    async listByWorker(workerId) {
        return await wsb(`/workshop_notifications?worker_id=eq.${workerId}&select=*&order=created_at.desc&limit=50`);
    },
    async listAll() {
        return await wsb("/workshop_notifications?select=*&order=created_at.desc&limit=100");
    },
    async create(d) {
        return await wsb("/workshop_notifications", {
            method: "POST",
            body: JSON.stringify({
                worker_id: d.worker_id || null,
                workshop_order_id: d.workshop_order_id || null,
                title: d.title,
                message: d.message || null
            })
        });
    },
    async markRead(id) {
        return await wsb(`/workshop_notifications?id=eq.${id}`, {
            method: "PATCH",
            body: JSON.stringify({ is_read: true })
        });
    },
    async remove(id) {
        return await wsb(`/workshop_notifications?id=eq.${id}`, { method: "DELETE" });
    }
};

/* ========== العمليات المركبة ========== */

// إكمال مرحلة والانتقال للتالية
async function completeStageAndMove(orderId, currentStageId, workerId, notes, imageUrl) {
    try {
        // 1. جلب الطلب
        const order = await WorkshopOrders.get(orderId);
        if (!order) throw new Error("الطلب غير موجود");

        // 2. جلب المراحل
        const stages = await Stages.list() || [];
        const currentStage = stages.find(s => String(s.id) === String(currentStageId));
        const currentIndex = stages.findIndex(s => String(s.id) === String(currentStageId));

        // 3. تسجيل المرحلة الحالية في السجل
        const historyEntry = await StageHistory.create({
            workshop_order_id: orderId,
            stage_id: currentStageId,
            stage_name: currentStage?.name || "",
            worker_id: workerId,
            worker_name: "",
            status: "completed",
            notes: notes || null,
            image_url: imageUrl || null
        });

        // 4. تحديث الـ history status إلى completed
        if (historyEntry?.[0]?.id) {
            await StageHistory.complete(historyEntry[0].id, notes, imageUrl);
        }

        // 5. تحديد المرحلة التالية
        if (currentIndex < stages.length - 1) {
            const nextStage = stages[currentIndex + 1];
            await WorkshopOrders.updateStage(orderId, nextStage.id, nextStage.default_worker_id);
            
            // 6. إشعار للصائغ التالي
            if (nextStage.default_worker_id) {
                await Notifications.create({
                    worker_id: nextStage.default_worker_id,
                    workshop_order_id: orderId,
                    title: "طلب جديد بانتظارك",
                    message: `الطلب ${order.order_number} وصل لمرحلتك: ${nextStage.name}`
                });
            }
            
            return { success: true, nextStage, order };
        } else {
            // المرحلة الأخيرة - الطلب مكتمل
            await WorkshopOrders.complete(orderId);
            
            // إشعار عام
            await Notifications.create({
                worker_id: null,
                workshop_order_id: orderId,
                title: "✅ الطلب مكتمل",
                message: `الطلب ${order.order_number} جاهز للتسليم`
            });
            
            return { success: true, completed: true, order };
        }
    } catch (err) {
        console.error("completeStageAndMove error:", err);
        throw err;
    }
}

/* ========== رفع صور الورشة ========== */
async function uploadStageImage(file) {
    let blob = file;
    if (file instanceof File) {
        try {
            blob = await compressImage(file, 800, 0.75);
        } catch (err) { blob = file; }
    }
    const nameParts = (file.name || "image.jpg").split(".");
    let ext = nameParts.length > 1 ? nameParts.pop().toLowerCase() : "jpg";
    const allowedExts = ["jpg","jpeg","png","webp","gif"];
    if (!allowedExts.includes(ext)) ext = "jpg";
    
    const filename = `stage-${Date.now()}-${Math.random().toString(36).slice(2,8)}.${ext}`;
    const uploadUrl = `${W_URL}/storage/v1/object/product-images/${filename}`;
    
    const res = await fetch(uploadUrl, {
        method: "POST",
        headers: {
            "apikey": W_KEY,
            "Authorization": "Bearer " + W_KEY,
            "Content-Type": blob.type || "image/jpeg",
            "x-upsert": "false"
        },
        body: blob
    });
    
    if (!res.ok) {
        const errText = await res.text();
        throw new Error(`فشل الرفع (${res.status}): ${errText.slice(0, 100)}`);
    }
    
    return `${W_URL}/storage/v1/object/public/product-images/${filename}`;
}

/* ========== ضغط الصور ========== */
function compressImage(file, maxWidth = 800, quality = 0.75) {
    return new Promise((resolve) => {
        if (file.size <= 200 * 1024) { resolve(file); return; }
        try {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    try {
                        const canvas = document.createElement("canvas");
                        let w = img.width, h = img.height;
                        if (w > maxWidth) {
                            h = Math.round(h * maxWidth / w);
                            w = maxWidth;
                        }
                        canvas.width = w;
                        canvas.height = h;
                        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
                        if (typeof canvas.toBlob === "function") {
                            canvas.toBlob((blob) => resolve(blob || file), "image/jpeg", quality);
                        } else {
                            resolve(file);
                        }
                    } catch(err) { resolve(file); }
                };
                img.onerror = () => resolve(file);
                img.src = e.target.result;
            };
            reader.onerror = () => resolve(file);
            reader.readAsDataURL(file);
        } catch(err) { resolve(file); }
    });
}

/* ========== تصدير ========== */
window.WS = {
    Stages,
    Workers,
    Orders: WorkshopOrders,
    History: StageHistory,
    Notifications,
    completeStageAndMove,
    uploadStageImage,
    compressImage,
    wsb
};

console.log("✅ workshop.js محمّل");
