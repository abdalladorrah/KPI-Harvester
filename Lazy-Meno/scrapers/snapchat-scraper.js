// ==========================================================
// ==       ملف كاشط "سناب" (SNAPCHAT-SCRAPER.JS) V25.0    ==
// ==   (إصلاح: استخدام الأسماء الصحيحة من تقرير التشخيص)    ==
// ==========================================================
(async () => {

    // (دالة مساعدة لتحويل تاريخ سناب - لا تغيير)
    function parseSnapDate(dateText) {
        try {
            const dateMatch = dateText.match(/(\d{1,2} \w{3} \d{4})/);
            if (!dateMatch) throw new Error("No date match");
            const dateString = dateMatch[1];
            const dateObj = new Date(dateString);
            const year = dateObj.getFullYear();
            const month = String(dateObj.getMonth() + 1).padStart(2, '0');
            const day = String(dateObj.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
        } catch (e) {
            return new Date().toISOString().split('T')[0];
        }
    }

    // (دالة مساعدة لتنظيف الأرقام - لا تغيير)
    function parseSnapValue(text) {
        if (!text || text === '—' || text === '-') return 0;
        const cleaned = text.replace(/[^0-9.]/g, ''); 
        return parseFloat(cleaned) || 0;
    }

    try {
        // --- 1. كشط التاريخ ---
        const dateEl = document.querySelector('[data-testid="app.dateRangePickerDateLabel"]');
        if (!dateEl) throw new Error('لم يتم العثور على تاريخ التقرير في واجهة سناب شات.');
        const reportDate = parseSnapDate(dateEl.innerText);

        // --- 2. كشط البيانات ---

        // ( ( ( ( ( ( ( ( ( ( هذا هو الإصلاح V25 ) ) ) ) ) ) ) ) )
        // (استخدام الأسماء الصحيحة 100% من تقرير التشخيص)
        const COLUMN_MAP = {
            'spend': 'Amount Spent',
            'paid_impressions': 'Impressions',
            'uniques': 'Reach', // <-- (تم الإصلاح: 'uniques' بدلاً من 'paid_reach')
            'total_swipes': 'Clicks',
            'landing_page_views': 'Landing page views',
            'conversion_add_cart': 'Add to Carts',
            'conversion_start_checkout': 'Checkouts initiated', // <-- (تم الإصلاح)
            'conversion_purchases': 'Purchases',
            'conversion_purchases_value': 'Purchase Value'
        };
        // ( ( ( ( ( ( ( ( ( ( نهاية الإصلاح ) ) ) ) ) ) ) ) )

        const results = {};
        for (const key of Object.values(COLUMN_MAP)) {
            results[key] = 0; 
        }
        
        // (استخدام لوجيك V20 لجمع كل الصفوف - لا تغيير)
        const allRows = document.querySelectorAll('[data-testid="sds.virtualTable.Row"]');
        let dataRowsFound = 0;

        allRows.forEach(row => {
            const isDataRow = row.querySelector('[data-column-id="campaign_name"]');
            if (!isDataRow) return;
            dataRowsFound++;

            for (const [columnId, label] of Object.entries(COLUMN_MAP)) {
                const cell = row.querySelector(`[data-column-id="${columnId}"]`);
                if (cell) {
                    results[label] += parseSnapValue(cell.innerText);
                }
            }
        });

        if (dataRowsFound === 0) {
             throw new Error('لم يتم العثور على أي صفوف بيانات (حملات) في الجدول.');
        }

        // --- 3. إرجاع البيانات + التاريخ + (تطبيق سعر التحويل) ---
        const CONVERSION_RATE = 3.75; 

        for (const [key, value] of Object.entries(results)) {
            if (key === 'Amount Spent' || key === 'Purchase Value') {
                const convertedValue = value * CONVERSION_RATE;
                results[key] = convertedValue.toFixed(2);
            } else {
                results[key] = value.toString();
            }
        }
        
        results['Date'] = reportDate;
        return results;

    } catch (e) {
        return { error: `خطأ في كشط سناب شات: ${e.message}` };
    }
})();