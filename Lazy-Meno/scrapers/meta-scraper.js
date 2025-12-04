// ==========================================================
// ==      ملف كاشط "ميتا" (META-SCRAPER.JS) V23.0         ==
// ==   (إصلاح: تطبيق الإزاحة + 1 ومطابقة أسماء الأعمدة)     ==
// ==========================================================
(async () => {

    // (دالة مساعدة لتحويل تاريخ ميتا - لا تغيير)
    function parseMetaDate(dateText) {
        try {
            const dateMatches = dateText.match(/(\w{3} \d{1,2}, \d{4})/g);
            if (!dateMatches) throw new Error("No date match");
            const dateString = dateMatches[dateMatches.length - 1];
            const dateObj = new Date(dateString);
            const year = dateObj.getFullYear();
            const month = String(dateObj.getMonth() + 1).padStart(2, '0');
            const day = String(dateObj.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
        } catch (e) {
            return new Date().toISOString().split('T')[0];
        }
    }
    
    try {
        // --- 1. كشط التاريخ (لا تغيير) ---
        let dateText = "N/A";
        const dateButton = document.querySelector('div[role="button"][id^="js_el"]');
        if (dateButton) {
            dateText = dateButton.innerText;
        } else {
             const allDivs = Array.from(document.querySelectorAll('div'));
             const dateDiv = allDivs.find(el => el.innerText.match(/(\w{3} \d{1,2}, \d{4})/));
             if(dateDiv) dateText = dateDiv.innerText;
        }
        if (dateText === "N/A") throw new Error('لم يتم العثور على تاريخ التقرير في واجهة ميتا.');
        const reportDate = parseMetaDate(dateText);

        // --- 2. كشط البيانات ---
        
        // ( ( ( ( هذا هو التعديل 1: مطابقة التقرير 100% ) ) ) )
        const COLUMN_MAP = {
            'spend': 'Amount Spent',
            'impressions': 'Impressions',
            'reach': 'Reach',
            'actions:link_click': 'Link Clicks',
            'actions:omni_landing_page_view': 'Landing page views', // (تم التصحيح)
            'actions:omni_add_to_cart': 'Add to Carts',
            'actions:omni_initiated_checkout': 'Checkouts initiated', // (تم التصحيح)
            'actions:omni_purchase': 'Purchases',
            'action_values:omni_purchase': 'Purchase Value',
            'frequency': 'Frequency'
        };

        const results = {};
        for (const key of Object.values(COLUMN_MAP)) {
            results[key] = '0'; // (القيمة الافتراضية 0)
        }

        // (جلب الصفوف - لا تغيير)
        const headerRow = document.querySelector('._1mmd._1mme'); 
        const totalsRow = document.querySelector('._3h1b._1mic'); 
        if (!headerRow || !totalsRow) throw new Error('لم يتم العثور على صف الهيدر أو الإجماليات.');

        
        // (جلب الخلايا - لا تغيير)
        const headerCells = headerRow.querySelectorAll('div[role="columnheader"]');
        const totalCells = totalsRow.querySelectorAll('._4lg0'); 

        if (!headerCells.length || !totalCells.length) {
            throw new Error('لم يتم العثور على خلايا الهيدر أو الإجمالي.');
        }

        // (المرور على الهيدر وتطبيق الإزاحة)
        headerCells.forEach((header, index) => {
            const idEl = header.querySelector('[id^="reporting_table_column"]');
            if (!idEl) return;

            const id = idEl.id;
            const key = id.replace('reporting_table_column_', '');

            if (COLUMN_MAP[key]) {
                const label = COLUMN_MAP[key];

                // ( ( ( ( هذا هو التعديل 2: تطبيق الإزاحة +1 ) ) ) )
                // (مطابقة الهيدر[2] مع الإجمالي[3]، والهيدر[3] مع الإجمالي[4]، وهكذا)
                const totalCell = totalCells[index + 1];
                
                if (totalCell) {
                    let value = 'N/A';
                    const valueElement = totalCell.querySelector('._1b33') || totalCell; 
                    if (valueElement) {
                        const primaryValueEl = valueElement.querySelector('span._3dfi') || valueElement.querySelector('div[geotextcolor="value"]');
                        value = primaryValueEl ? primaryValueEl.innerText.trim() : valueElement.innerText.split('\n')[0].trim();
                    }
                    
                    // (لوجيك التنظيف - لا تغيير)
                    if (label === 'Amount Spent' || label === 'Purchase Value' || label === 'Frequency') {
                        // (إزالة "ر.س." وأي شيء غير الأرقام والنقاط)
                        let cleanedValue = value.replace(/[^0-9.,]/g, '').replace(/,/g, '.');
                        const parts = cleanedValue.split('.');
                        if (parts.length > 1) {
                            cleanedValue = parts.slice(0, -1).join('') + '.' + parts.slice(-1);
                        }
                        const floatValue = parseFloat(cleanedValue) || 0; 
                        
                        if (label === 'Frequency') {
                            results[label] = cleanedValue === '' ? '0' : cleanedValue; 
                        } else {
                            results[label] = floatValue.toFixed(2);
                        }
                    } 
                    else if (label === 'Impressions' || label === 'Link Clicks' || label === 'Purchases' || label === 'Add to Carts' || label === 'Reach' || label === 'Landing page views' || label === 'Checkouts initiated') {
                        // (إزالة أي شيء غير الأرقام)
                        let cleanedInt = value.replace(/[^0-9]/g, '');
                        results[label] = cleanedInt === '' ? '0' : cleanedInt; // (لتحويل "—" إلى "0")
                    } 
                    else {
                        results[label] = value; 
                    }
                }
            }
        });

        // --- 3. إرجاع البيانات + التاريخ ---
        results['Date'] = reportDate;
        return results;

    } catch (e) {
        return { error: `خطأ في كشط ميتا: ${e.message}` };
    }
})();