// ==========================================================
// ==         الملف (POPUP.JS) V19.0 - (تمت إضافة تيك توك)    ==
// ==========================================================

document.addEventListener('DOMContentLoaded', async () => {
    
    // --- 0. ربط العناصر ---
    const platformInfo = document.getElementById('platform-info');
    const statusText = document.getElementById('status-text');
    const authButton = document.getElementById('authButton');
    const runButton = document.getElementById('runButton');
    const dataDisplay = document.getElementById('data-display');
    const sallaContainer = document.getElementById('salla-date-container');
    const sallaDatesSelect = document.getElementById('salla-dates');
    
    let platformKey = null;
    let authReady = false;

    // --- 1. المصادقة التلقائية (Silent Auth) ---
    chrome.runtime.sendMessage({ action: "checkAuth" }, (response) => {
        if (response && response.status === 'success') {
            authReady = true;
            platformInfo.textContent = '✅ المصادقة جاهزة. جاري تحديد المنصة...';
            detectPlatform(); 
        } else {
            authReady = false;
            platformInfo.textContent = '⚠️ يتطلب ربط حساب جوجل أولاً.';
            authButton.hidden = false; 
            updateStatus('الرجاء ربط حساب جوجل للبدء.');
        }
    });

    // --- 2. زر المصادقة اليدوية (عند الحاجة) ---
    authButton.addEventListener('click', () => {
        updateStatus('⏳ جاري طلب الإذن من جوجل...');
        sendMessageToWorker({ action: "getAuthToken" }, (response) => {
             if (response.status === 'success') {
                authReady = true;
                authButton.hidden = true;
                detectPlatform();
             }
        });
    });

    // --- 3. تحديد المنصة (معدل لإضافة تيك توك) ---
    async function detectPlatform() {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        
        if (tab.url && tab.url.includes('s.salla.sa/orders')) {
            platformKey = 'salla';
            platformInfo.textContent = 'أنت على منصة سلة.';
            runButton.textContent = 'اكشط التاريخ المحدد';
            fetchSallaDates();
        
        } else if (tab.url && (tab.url.includes('business.facebook.com') || tab.url.includes('adsmanager.facebook.com'))) {
            platformKey = 'meta';
            platformInfo.textContent = 'أنت على منصة ميتا.';
            runButton.disabled = false;
            updateStatus('جاهز لكشط بيانات التاريخ المحدد.');
        
        } else if (tab.url && tab.url.includes('ads.snapchat.com')) {
            platformKey = 'snapchat';
            platformInfo.textContent = 'أنت على منصة سناب.';
            runButton.disabled = false;
            updateStatus('جاهز لكشط بيانات التاريخ المحدد.');
        
        // ( ( ( ( هذا هو التعديل ) ) ) )
        } else if (tab.url && tab.url.includes('ads.tiktok.com')) {
            platformKey = 'tiktok';
            platformInfo.textContent = 'أنت على منصة تيك توك.';
            runButton.disabled = false;
            updateStatus('جاهز لكشط بيانات التاريخ المحدد.');
        // ( ( ( ( نهاية التعديل ) ) ) )
            
        // ( ( ( ( هذا هو التعديل لإضافة جوجل ) ) ) )
        } else if (tab.url && tab.url.includes('ads.google.com')) {
            platformKey = 'google';
            platformInfo.textContent = 'أنت على منصة جوجل.';
            runButton.disabled = false;
            updateStatus('جاهز لكشط بيانات التاريخ المحدد.');
        // ( ( ( ( نهاية التعديل ) ) ) )

        } else {
            platformInfo.textContent = 'صفحة غير مدعومة.';
            platformInfo.style.color = '#f85149';
            updateStatus('الرجاء فتح صفحة مدعومة.');
        }
    }

    // --- 4. جلب تواريخ سلة (خاص بسلة) ---
    function fetchSallaDates() {
        updateStatus('⏳ جاري جلب التواريخ من سلة...');
        sendMessageToWorker({ action: "getSallaDates" }, (response) => {
            if (response.status === 'success' && response.dates.length > 0) {
                sallaDatesSelect.innerHTML = ''; 
                response.dates.forEach(date => {
                    const option = document.createElement('option');
                    option.value = date;
                    option.textContent = date;
                    sallaDatesSelect.appendChild(option);
                });
                sallaContainer.hidden = false; 
                runButton.disabled = false; 
                updateStatus('الرجاء اختيار تاريخ والبدء.');
            } else {
                updateStatus('❌ لم يتم العثور على تواريخ في الصفحة.');
            }
        });
    }

    // --- 5. زر التشغيل الرئيسي (معدل) ---
    runButton.addEventListener('click', () => {
        if (!platformKey || !authReady) return;
        
        runButton.disabled = true;
        updateStatus(`⏳ [${platformKey}] جاري بدء عملية الكشط...`);
        dataDisplay.style.display = 'none'; 

        let message = { action: "runScraping", platform: platformKey };

        if (platformKey === 'salla') {
            message.selectedDate = sallaDatesSelect.value;
        }

        sendMessageToWorker(message, (response) => {
            if (response.status === 'success_scraped') {
                dataDisplay.textContent = JSON.stringify(response.data, null, 2);
                dataDisplay.style.display = 'block';
            }
        });
    });

    // --- 6. الدالة المركزية لإرسال الرسائل ---
    function sendMessageToWorker(message, callback) {
        chrome.runtime.sendMessage(message, (response) => {
            if (chrome.runtime.lastError) {
                updateStatus(`❌ خطأ فادح: ${chrome.runtime.lastError.message}`);
                runButton.disabled = false;
                return;
            }

            if (response && response.message) {
                updateStatus(response.message);
            }

            if (response && response.status !== 'success_scraped') {
                 runButton.disabled = false;
            }

            if (callback) {
                callback(response);
            }
        });
    }
    
    // --- 7. دالة تحديث الحالة ---
    function updateStatus(text) {
        statusText.textContent = text;
        if (text.startsWith('❌') || text.startsWith('⚠️')) {
            statusText.style.color = '#ff6b6b';
        } else if (text.startsWith('✅')) {
            statusText.style.color = '#00ff88';
        } else {
            statusText.style.color = '#00aaff';
        }
    }
});