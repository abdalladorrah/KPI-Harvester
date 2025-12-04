// ==========================================================
// ==      ملف كاشط "سلة" (SALLA-SCRAPER.JS) V20.1 (Fix)   ==
// ==   (إصلاح لوجيك قراءة التاريخ - كان دائماً "الأمس")   ==
// ==========================================================

(async () => {
    
    // --- 0. جلب التاريخ المطلوب من الـ Storage ---
    const storageData = await chrome.storage.local.get('targetSallaDate');
    const targetDateString = storageData.targetSallaDate;
    
    if (!targetDateString) {
        return { error: 'لم يتم تحديد تاريخ الكشط من سلة.' };
    }

    // --- 1. دوال مساعدة ---
    
    // (دالة لتحويل الأرقام الغريبة "𝟧𝟥𝟧" إلى "535")
    function normalizeDigits(str) {
        return str.normalize("NFKD").replace(/[^\u0030-\u0039.]/g, "");
    }

    // (دالة جلب تاريخ الأمس - احتياطية)
    function getYesterdayDateString() {
        const yesterday = new Date(Date.now() - 86400000);
        const year = yesterday.getFullYear();
        const month = String(yesterday.getMonth() + 1).padStart(2, '0');
        const day = String(yesterday.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    // (دالة لتحويل تاريخ سلة إلى صيغة YYYY-MM-DD)
    function parseSallaDate(dateString) { // (مثل: "الأربعاء 12 نوفمبر 2025" أو "الأمس")
        const today = new Date();
        const yesterday = new Date(Date.now() - 86400000);
        
        if (dateString.includes('اليوم')) {
            return today.toISOString().split('T')[0];
        }
        if (dateString.includes('الأمس')) {
            return yesterday.toISOString().split('T')[0];
        }
        
        const months = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
        const parts = dateString.split(' '); // ["الأربعاء", "12", "نوفمبر", "2025"]
        
        // ================== ( ( ( ( هذا هو الإصلاح ) ) ) ) ==================
        // (البحث عن الأرقام وأسماء الأشهر بذكاء)
        const dayPart = parts.find(p => !isNaN(parseInt(p)) && parseInt(p) <= 31);
        const yearPart = parts.find(p => !isNaN(parseInt(p)) && parseInt(p) > 1900);
        const monthPart = parts.find(p => months.some(m => p.includes(m)));

        // (إذا لم نجد اليوم أو الشهر، استخدم الاحتياطي)
        if (!dayPart || !monthPart) {
            return getYesterdayDateString(); // Failsafe
        }

        const day = parseInt(dayPart);
        const monthIndex = months.findIndex(m => monthPart.includes(m));
        const year = yearPart ? parseInt(yearPart) : new Date().getFullYear(); // (افترض السنة الحالية إذا لم تكن مكتوبة)
        // ================== ( ( ( ( نهاية الإصلاح ) ) ) ) ==================

        if (monthIndex === -1) {
            return getYesterdayDateString(); // Failsafe
        }
        
        return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }

    // --- 2. اللوجيك الرئيسي للكاشط (مُبسّط V17) ---
    try {
        const allItems = document.querySelectorAll('ul.resource__items-list > *');
        let matching = false;
        let totalSales = 0;
        let orderCount = 0;
        let actualDateForSheet = getYesterdayDateString(); // (افتراضي)

        for (const item of allItems) {
            if (item.tagName === 'HEADER') {
                const headerText = item.innerText.trim();
                // (البحث عن الهيدر المطابق للتاريخ المحدد)
                if (headerText.includes(targetDateString)) {
                    matching = true;
                    actualDateForSheet = parseSallaDate(headerText); // (الآن ستعمل الدالة بشكل صحيح)
                } else {
                    matching = false;
                }
            } 
            // (إذا كان العنصر "طلب" ويتبع للتاريخ الصحيح)
            else if (item.tagName === 'LI' && item.classList.contains('item-entry') && matching) {
                
                // (1. جلب السعر)
                const priceElement = item.querySelector('.item-entry__price');
                if (priceElement) {
                    const priceText = normalizeDigits(priceElement.innerText);
                    const price = parseFloat(priceText) || 0;
                    totalSales += price;
                }
                
                // (2. جلب الحالة للتحقق من أنه طلب)
                const statusSpan = item.querySelector('.item-entry__status');
                if (statusSpan && statusSpan.innerText.includes(' - ')) {
                    orderCount++;
                }

                item.style.backgroundColor = '#238636'; 
            }
        }
        
        if (orderCount === 0 && totalSales === 0 && !matching) {
             return { error: 'لم يتم العثور على التاريخ المحدد في القائمة. الرجاء التمرير لأسفل.' };
        }

        // (إرجاع البيانات شاملة التاريخ المضبوط)
        return { 
            'Date': actualDateForSheet, 
            'Total Orders': orderCount, 
            'Total Sales': totalSales.toFixed(2)
        };

    } catch (e) {
        return { error: e.message };
    }
})();