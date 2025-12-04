// ==========================================================
// ==      ملف كاشط "تيك توك" (TIKTOK-SCRAPER.JS) V22.0     ==
// ==   (إصلاح: العودة للوجيك التاريخ V20 + أعمدة V21)        ==
// ==========================================================
(async () => {

    // --- (دالة مساعدة لتنظيف الأرقام - لا تغيير) ---
    function cleanValue(value, key) {
        if (!value || value === '-' || value === 'SAR') return '0';

        if (key === 'Impressions' || key === 'Clicks' || key === 'Purchases' || key === 'Add to Carts' || key === 'Reach' || key === 'Page views (website)' || key === 'Checkouts initiated') {
            return value.replace(/[^0-9]/g, '');
        }

        if (key === 'Amount Spent' || key === 'Purchase Value' || key === 'Frequency') {
            let cleanedValue = value.replace(/SAR|,/g, '').trim();
            cleanedValue = cleanedValue.replace(',', '.');
            const floatValue = parseFloat(cleanedValue) || 0;

            if (key === 'Frequency') {
                return floatValue.toString();
            }
            return floatValue.toFixed(2);
        }
        
        return value;
    }

    try {
        // --- 1. كشط التاريخ ---
        // ( ( ( ( ( ( ( ( ( ( هذا هو الإصلاح V22 ) ) ) ) ) ) ) ) )
        // (العودة إلى لوجيك V20 الأصلي الذي نجح في تقريرك)
        let reportDate;
        const dateElements = document.querySelectorAll('[data-testid="date-picker-index-5K6SKb"] .date-picker-item');
        if (!dateElements || dateElements.length === 0) {
            throw new Error('لم يتم العثور على عنصر تاريخ التقرير (date-picker V20).');
        }
        const dateString = dateElements[dateElements.length - 1].innerText.trim();
        if (!dateString.match(/^\d{4}-\d{2}-\d{2}$/)) {
            throw new Error(`صيغة التاريخ V20 غير متوقعة: ${dateString}`);
        }
        reportDate = dateString;
        // ( ( ( ( ( ( ( ( ( ( نهاية الإصلاح ) ) ) ) ) ) ) ) )


        // --- 2. كشط البيانات ---
        // (هذا اللوجيك من V21 صحيح 100% بناءً على تقرير الأعمدة)
        const COLUMN_NAME_MAP = {
            'Cost': 'Amount Spent',
            'Impressions': 'Impressions',
            'Reach': 'Reach',
            'Clicks (destination)': 'Clicks',
            'Page views (website)': 'Page views (website)',
            'Adds to cart (website)': 'Add to Carts',
            'Checkouts initiated (website)': 'Checkouts initiated',
            'Purchases (website)': 'Purchases',
            'Purchase value (website)': 'Purchase Value',
            'Frequency': 'Frequency'
        };

        const results = {};
        for (const key of Object.values(COLUMN_NAME_MAP)) {
            results[key] = '0';
        }

        const headerCells = document.querySelectorAll('div.pt-header .custom-column .pt-cell.header-cell');
        const totalsCells = document.querySelectorAll('div.pt-footer .custom-column .pt-cell.footer-cell');

        if (!headerCells.length || !totalsCells.length) {
            throw new Error('لم يتم العثور على صف الهيدر أو الفوتر (Totals).');
        }

        const headerIndexMap = {};
        headerCells.forEach((cell, index) => {
            const titleEl = cell.querySelector('.title-hover-custom-text') || cell.querySelector('.main-content');
            if (titleEl) {
                const headerText = titleEl.innerText.trim();
                if (COLUMN_NAME_MAP[headerText]) {
                    headerIndexMap[COLUMN_NAME_MAP[headerText]] = index;
                }
            }
        });

        for (const [key, index] of Object.entries(headerIndexMap)) {
            const totalCell = totalsCells[index];
            if (totalCell) {
                const value = totalCell.innerText.trim();
                results[key] = cleanValue(value, key);
            }
        }

        // --- 3. إرجاع البيانات + التاريخ ---
        results['Date'] = reportDate;
        return results;

    } catch (e) {
        return { error: `خطأ في كشط تيك توك: ${e.message}` };
    }
})();