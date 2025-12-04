// ==========================================================
// ==      ملف كاشط "جوجل" (GOOGLE-SCRAPER.JS) V3.2         ==
// ==   (إصلاح: "Math.round" لإجبار "0.03" -> "0")            ==
// ==========================================================
(async () => {

    // (دالة مساعدة لتحويل تاريخ جوجل - لا تغيير)
    function parseGoogleDate(dateText) {
        try {
            const dateMatch = dateText.match(/(\w{3} \d{1,2}, \d{4})/);
            if (!dateMatch) throw new Error("No date match");
            
            const dateString = dateMatch[1];
            const dateObj = new Date(dateString);
            const year = dateObj.getFullYear();
            const month = String(dateObj.getMonth() + 1).padStart(2, '0');
            const day = String(dateObj.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
        } catch (e) {
            return new Date().toISOString().split('T')[0]; // Failsafe
        }
    }

    // (دالة تنظيف الأموال - لا تغيير)
    function parseGoogleValue(text) {
        if (!text || text === '—' || text === '--') return '0';
        const cleaned = text.replace(/SAR|,|\/day/g, '').trim(); 
        const floatValue = parseFloat(cleaned) || 0;
        return floatValue.toFixed(2);
    }
    
    // ( ( ( ( ( ( ( ( ( ( هذا هو الإصلاح V3.2 ) ) ) ) ) ) ) ) )
    // (دالة تنظيف الأرقام الصحيحة - أصبحت أذكى)
    function parseGoogleInt(text) {
        if (!text || text === '—' || text === '--') return '0';
        
        // (1. إزالة فواصل الآلاف "9,382" -> "9382")
        // (نحن نفترض أن جوجل تستخدم "." كفاصل عشري، كما أثبت V-DEBUG-4)
        let cleaned = text.replace(/,/g, ''); 
        
        // (2. تحويلها إلى float)
        // ("3.00" -> 3.0)
        // ("0.03" -> 0.03) <-- المشكلة
        const floatValue = parseFloat(cleaned) || 0;
        
        // (3. (((( هذا هو الإصلاح الحقيقي )))) )
        // (تقريبها إلى "أقرب عدد صحيح")
        // (3.0 -> 3)
        // (0.03 -> 0)
        const intValue = Math.round(floatValue);
        
        // (4. إرجاعها كنص)
        return intValue.toString(); // ("0.03" -> 0 -> "0")
    }
    // ( ( ( ( ( ( ( ( ( ( نهاية الإصلاح ) ) ) ) ) ) ) ) )

    try {
        // --- 1. كشط التاريخ (لا تغيير) ---
        const dateEl = document.querySelector('div[role="button"][aria-label*="Not applicable"]');
        if (!dateEl) throw new Error('لم يتم العثور على عنصر تاريخ التقرير (aria-label*="Not applicable").');
        const reportDate = parseGoogleDate(dateEl.innerText);

        // --- 2. كشط البيانات (لوجيك V3.0 - لا تغيير) ---
        const COLUMN_MAP = {
            'Amount Spent': 'stats.cost',
            'Impressions': 'stats.impressions',
            'Clicks': 'stats.clicks',
            'Page views (website)': 'stats.results_conversions_page_view',
            'Checkouts initiated': 'stats.results_conversions_begin_checkout',
            'Add to Carts': 'stats.results_conversions_add_to_cart',
            'Purchases': 'stats.results_conversions_purchase',
            'Purchase Value': 'stats.conversion_value'
        };

        const results = {};

        const allRows = document.querySelectorAll('div[role="row"], tr[role="row"]');
        let totalsRow = null;
        allRows.forEach(row => {
            if (row.innerText && row.innerText.includes('Total: Account')) {
                totalsRow = row;
            }
        });

        if (!totalsRow) {
            throw new Error('لم يتم العثور على صف الإجمالي (Total: Account). الرجاء التمرير لأسفل الجدول.');
        }

        const containerCell = totalsRow.querySelector('div[role="presentation"]');
        if (!containerCell) {
             throw new Error('لم يتم العثور على "الخلية الحاوية" (role="presentation") داخل صف الإجمالي.');
        }

        // (القراءة "بالاسم" مباشرة)
        for (const [key, essfield] of Object.entries(COLUMN_MAP)) {
            const cell = containerCell.querySelector(`ess-cell[essfield="${essfield}"]`);
            
            if (cell) {
                const valueText = cell.innerText.trim();
                
                if (key === 'Amount Spent' || key === 'Purchase Value') {
                    results[key] = parseGoogleValue(valueText);
                } else {
                    // (الآن "Add to Carts" و "Purchases" ستستخدم V3.2)
                    results[key] = parseGoogleInt(valueText);
                }
            } else {
                results[key] = '0';
            }
        }

        // (ملاحظتك الخاصة: الظهور = الوصول)
        results['Reach'] = results['Impressions'];

        // --- 3. إرجاع البيانات ---
        results['Date'] = reportDate;
        return results;

    } catch (e) {
        return { error: `خطأ في كشط جوجل: ${e.message}` };
    }
})();