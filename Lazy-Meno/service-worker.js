// ==========================================================
// ==    الملف (SERVICE-WORKER.JS) V24.0 - (حساب Frequency)  ==
// ==  (تحديث أعمدة سناب + حساب التكرار تلقائياً)           ==
// ==========================================================

// --- الخطوة 1: الـ ID الخاص بالشيت ---
const SHEET_ID = "1ptDNVlfLS_pxfzRg7NWxo4U7Z4xT7GoFcqF--RukuUE";

// --- الخطوة 2: تحديد أسماء ملفات الكاشطات (لا تغيير) ---
const SCRAPER_FILES = {
    salla: 'scrapers/salla-scraper.js',
    meta: 'scrapers/meta-scraper.js',
    snapchat: 'scrapers/snapchat-scraper.js',
    tiktok: 'scrapers/tiktok-scraper.js',
    google: 'scrapers/google-scraper.js'
};

// --- الخطوة 3: تحديد أسماء الشيتات والأعمدة (معدل) ---
const SHEET_INFO = {
    salla: {
        tabName: 'Store',
        columns: ['Date', 'Total Orders', 'Total Sales']
    },
    meta: {
        tabName: 'Meta',
        columns: [
            'Date', 'Amount Spent', 'Impressions', 'Reach', 'Link Clicks', 
            'Landing page views', 'Add to Carts', 'Checkouts initiated', 
            'Purchases', 'Purchase Value', 'Frequency'
        ]
    },
    snapchat: {
        tabName: 'Snapchat',
        // ( ( ( ( ( ( ( ( ( ( هذا هو الإصلاح 1 ) ) ) ) ) ) ) ) )
        // (إضافة الأعمدة الجديدة + عمود Frequency)
        columns: [
            'Date', 
            'Amount Spent', 
            'Impressions', 
            'Reach', // <-- (جديد)
            'Clicks', // <-- (كان 'Swipes')
            'Landing page views', // <-- (جديد)
            'Add to Carts', 
            'Checkouts initiated', // <-- (جديد)
            'Purchases', 
            'Purchase Value',
            'Frequency' // <-- (جديد ومحسوب)
        ]
        // ( ( ( ( ( ( ( ( ( ( نهاية الإصلاح 1 ) ) ) ) ) ) ) ) )
    },
// ... (داخل const SHEET_INFO) ...
    tiktok: {
        tabName: 'TikTok',
        // (الترتيب القديم كان: ['Date', 'Amount Spent', 'Impressions', 'Clicks', 'Purchases', 'Purchase Value', 'Add to Carts'])
        // (الترتيب الجديد ليطابق الكاشط V21)
        columns: [
            'Date', 
            'Amount Spent', 
            'Impressions', 
            'Reach', // <-- جديد
            'Clicks', 
            'Page views (website)', // <-- جديد
            'Add to Carts',
            'Checkouts initiated', // <-- جديد
            'Purchases', 
            'Purchase Value',
            'Frequency' // <-- جديد
        ]
    },
// ...
// ... (داخل const SHEET_INFO) ...
    google: {
        tabName: 'Google',
        columns: [
            'Date', 
            'Amount Spent', 
            'Impressions', 
            'Reach', // <-- (جديد)
            'Clicks', 
            'Page views (website)', // <-- (جديد)
            'Add to Carts', // <-- (جديد)
            'Checkouts initiated', // <-- (جديد)
            'Purchases', 
            'Purchase Value'
        ]
    }
// ...
};


// =================================================
// == 1. المستمع الرئيسي للرسائل (لا تغيير) ==
// =================================================
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    (async () => {
        
        // ( ... أكواد المصادقة ... )
        if (message.action === "checkAuth") {
            try { await getAuthToken(false); sendResponse({ status: 'success' }); } 
            catch (e) { sendResponse({ status: 'error', message: e.message }); }
        }
        if (message.action === "getAuthToken") {
            try { await getAuthToken(true); sendResponse({ status: 'success', message: '✅ تم الربط مع جوجل بنجاح.' }); } 
            catch (e) { sendResponse({ status: 'error', message: `❌ فشل الربط: ${e.message}` }); }
        }
        if (message.action === "getSallaDates") {
             try {
                const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
                const results = await chrome.scripting.executeScript({
                    target: { tabId: tab.id },
                    func: () => {
                        const headers = document.querySelectorAll('ul.resource__items-list > header');
                        return Array.from(headers).map(h => h.innerText.trim());
                    }
                });
                sendResponse({ status: 'success', dates: results[0].result });
             } catch (e) { sendResponse({ status: 'error', message: e.message }); }
        }
        
        // ( ... لوجيك تشغيل الكشط - لا تغيير ... )
        if (message.action === "runScraping") {
            const platform = message.platform;
            const tabName = SHEET_INFO[platform].tabName;

            try {
                if (platform === 'salla') {
                    await chrome.storage.local.set({ targetSallaDate: message.selectedDate });
                }

                const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
                const results = await chrome.scripting.executeScript({
                    target: { tabId: tab.id },
                    files: [SCRAPER_FILES[platform]]
                });

                const data = results[0].result;
                if (!data) throw new Error('لم ترجع دالة الكشط أي بيانات.');
                if (data.error) throw new Error(data.error);
                
                if (platform === 'salla' && data['Total Orders'] === 0) {
                    sendResponse({ status: 'success', message: '⚠️ [سلة] لم يتم العثور على طلبات لهذا التاريخ.' });
                    return;
                }

                sendResponse({ 
                    status: 'success_scraped', 
                    message: `✅ [${tabName}] تم الكشط. جاري الإرسال لجوجل...`,
                    data: data 
                });
                
                await writeToSheet(platform, data);
                
            } catch (e) {
                sendResponse({ status: 'error', message: `❌ [${tabName}] فشل: ${e.message}` });
            }
        }
    })();
    
    return true; 
});


// =================================================
// == 2. دوال المصادقة (لا تغيير) ==
// =================================================
function getAuthToken(isInteractive) {
    return new Promise((resolve, reject) => {
        chrome.identity.getAuthToken({ interactive: isInteractive }, (token) => {
            if (chrome.runtime.lastError) {
                reject(new Error(chrome.runtime.lastError.message));
            } else {
                resolve(token);
            }
        });
    });
}

// =================================================
// == 3. دوال Google Sheets (الكتابة والقراءة) ==
// =================================================
async function writeToSheet(platformKey, dataObject) {
    try {
        if (!SHEET_ID) {
            throw new Error('الـ Sheet ID غير مُعرف.');
        }

        const token = await getAuthToken(false); 
        
        const date = dataObject['Date']; 
        if (!date) {
            throw new Error(`الكاشط [${platformKey}] لم يرجع تاريخ (Date).`);
        }

        const { tabName, columns } = SHEET_INFO[platformKey];
        if (!columns) throw new Error(`اسم شيت غير مدعوم: ${platformKey}`);
        
        // ( ( ( ( ( ( ( ( ( ( هذا هو الإصلاح 2: حساب التكرار ) ) ) ) ) ) ) ) )
        // (حساب معدل التكرار (Frequency) لسناب شات فقط)
        if (platformKey === 'snapchat') {
            const impressions = parseFloat(dataObject['Impressions'] || 0);
            // (الكاشط V23 سيجلب "Reach" بشكل صحيح الآن)
            const reach = parseFloat(dataObject['Reach'] || 0);
            let frequency = 0;
            if (reach > 0) {
                // (الظهور / الوصول)
                frequency = impressions / reach;
            }
            // (أضف الحقل الجديد إلى البيانات قبل إرسالها)
            dataObject['Frequency'] = frequency.toFixed(2);
        }
        // ( ( ( ( ( ( ( ( ( ( نهاية الإصلاح 2 ) ) ) ) ) ) ) ) )

        // (الآن هذا اللوجيك سيأخذ "Frequency" ويرسلها)
        const dataValues = columns.slice(1).map(headerKey => {
            return dataObject[headerKey] || 'N/A';
        });

        // --- ج. البحث عن التاريخ المحدد (لا تغيير) ---
        const readRange = `${tabName}!A:A`;
        const readUrl = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${readRange}`;
        
        const readResponse = await fetch(readUrl, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!readResponse.ok) {
             const errorData = await readResponse.text();
             console.error("خطأ قراءة الشيت:", errorData);
             if (errorData.includes("Unable to parse range")) {
                 throw new Error(`فشل قراءة الشيت. تأكد من وجود شيت (صفحة) باسم '${tabName}' في ملفك.`);
             }
             throw new Error(`فشل قراءة الشيت. تأكد أن الـ API مُفعّلة وأن الـ ID صحيح.`);
        }
        
        const readResult = await readResponse.json();
        let rowIndex = -1;
        if (readResult.values) {
            rowIndex = readResult.values.findIndex(row => row[0] === date);
        }

        // --- د. الإضافة أو التحديث (لا تغيير) ---
        if (rowIndex === -1) {
            console.log(`[${tabName}] التاريخ ${date} غير موجود. سيتم إضافة صف جديد (Append)...`);
            const appendRange = `${tabName}!A:A`;
            const appendUrl = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${appendRange}:append?valueInputOption=USER_ENTERED`;
            
            const appendResponse = await fetch(appendUrl, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ values: [ [date, ...dataValues] ] })
            });
            if (!appendResponse.ok) throw new Error(`فشل إضافة البيانات: ${await appendResponse.text()}`);
            
        } else {
            console.log(`[${tabName}] التاريخ ${date} موجود. سيتم تحديث الصف (Update) رقم ${rowIndex + 1}...`);
            const rowToUpdate = rowIndex + 1;
            const updateRange = `${tabName}!B${rowToUpdate}`;
            const updateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${updateRange}?valueInputOption=USER_ENTERED`;
            
            const updateResponse = await fetch(updateUrl, {
                method: 'PUT',
                headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ values: [ dataValues ] })
            });
            if (!updateResponse.ok) throw new Error(`فشل تحديث البيانات: ${await updateResponse.text()}`);
        }
        
        console.log(`[${tabName}] تم الإرسال إلى جوجل بنجاح.`);

    } catch (e) {
        console.error("!!!!!!!!!!!! فشل كامل في دالة writeToSheet !!!!!!!!!!!!");
        console.error(e.message);
        console.error("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
    }
}