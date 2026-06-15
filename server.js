require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');

puppeteer.use(StealthPlugin());

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve static files from workspace folder (such as css or scripts if separated)
app.use(express.static(__dirname));

// Root route serves the index.html frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Helper function to parse Turkish price format to number
function parsePrice(priceText) {
  if (!priceText) return null;
  // Remove whitespace and non-numeric/non-separator characters
  let clean = priceText.replace(/[^\d.,]/g, '').trim();
  
  if (clean.includes(',') && clean.includes('.')) {
    // Format: 15.499,00
    clean = clean.replace(/\./g, '').replace(',', '.');
  } else if (clean.includes(',')) {
    // Format: 15499,00
    clean = clean.replace(',', '.');
  } else if (clean.includes('.')) {
    // Format: 15.499 or 15499.00
    const parts = clean.split('.');
    if (parts[parts.length - 1].length === 3) {
      // 3 decimal places usually means thousand separator (e.g. 15.499)
      clean = clean.replace(/\./g, '');
    }
  }
  
  const parsed = parseFloat(clean);
  return isNaN(parsed) ? null : parsed;
}

// Helper function to scrape Akakçe
async function scrapeAkakce(model) {
  let browser = null;
  try {
    browser = await puppeteer.launch({
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-web-security',
        '--disable-features=IsolateOrigins,site-per-process',
        '--window-size=1280,800'
      ]
    });

    const page = await browser.newPage();
    
    // Set realistic headers and viewport
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
    await page.setExtraHTTPHeaders({
      'Accept-Language': 'tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
      'Cache-Control': 'no-cache',
      'Pragma': 'no-cache'
    });
    await page.setViewport({ width: 1280, height: 800 });

    // Enable request interception to block media and save resources
    await page.setRequestInterception(true);
    page.on('request', (request) => {
      const resourceType = request.resourceType();
      if (['image', 'media', 'font', 'stylesheet'].includes(resourceType) && resourceType !== 'stylesheet') {
        request.abort();
      } else {
        request.continue();
      }
    });

    // Navigate to Akakce search URL
    const searchUrl = `https://www.akakce.com/arama/?q=${encodeURIComponent(model)}`;
    console.log(`[Akakce Scraper] Sayfaya gidiliyor: ${searchUrl}`);
    
    await page.goto(searchUrl, {
      waitUntil: 'domcontentloaded',
      timeout: 25000
    });

    // Wait 1-2 seconds for JS execution or dynamic load
    await new Promise(resolve => setTimeout(resolve, 1500));

    // Check if the page indicates that no products were found
    const noResults = await page.evaluate(() => {
      const bodyText = document.body.innerText;
      return bodyText.includes('herhangi bir ürün bulunamadı') || 
             bodyText.includes('sonuç bulunamadı') ||
             bodyText.includes('kriterlere uygun sonuç bulunamadı');
    });

    if (noResults) {
      console.log(`[Akakce Scraper] Ürün bulunamadı (akakce "sonuç bulunamadı" uyarısı verdi).`);
      throw new Error('Ürün bulunamadı');
    }

    // Evaluate selectors on the loaded page
    const scrapedData = await page.evaluate(() => {
      // Helper to clean up price texts inside selector
      const cleanString = (str) => str ? str.replace(/\s+/g, ' ').trim() : '';

      // CASE 1: Check if this is a search result list page
      const listItems = document.querySelectorAll('.pr_w, li[data-p], .p_w');
      
      if (listItems.length > 0) {
        const results = [];
        for (const item of listItems) {
          const titleEl = item.querySelector('.pn_v8, h3, .name, a');
          const priceEl = item.querySelector('.pt_v8, .price, .fiyat, span[itemprop="price"]');
          const linkEl = item.querySelector('a');

          if (priceEl && titleEl) {
            results.push({
              title: cleanString(titleEl.innerText),
              priceText: cleanString(priceEl.innerText),
              link: linkEl ? linkEl.href : window.location.href
            });
          }
        }
        if (results.length > 0) {
          return { type: 'list', items: results };
        }
      }

      // CASE 2: Check if redirected directly to a product page
      const detailPriceSelectors = ['span.pt_v8', '.pb_v8', '.price-value', 'span[itemprop="price"]'];
      const detailTitleSelectors = ['h1', '.pn_v8', '#product-name'];
      
      let detailPriceText = '';
      for (const sel of detailPriceSelectors) {
        const el = document.querySelector(sel);
        if (el && el.innerText.trim()) {
          detailPriceText = cleanString(el.innerText);
          break;
        }
      }

      let detailTitle = '';
      for (const sel of detailTitleSelectors) {
        const el = document.querySelector(sel);
        if (el && el.innerText.trim()) {
          detailTitle = cleanString(el.innerText);
          break;
        }
      }

      if (detailPriceText) {
        return {
          type: 'detail',
          items: [{
            title: detailTitle || document.title || 'Ürün Detayı',
            priceText: detailPriceText,
            link: window.location.href
          }]
        };
      }

      // CASE 3: Fallback DOM scanning for anything resembling a price tag
      const allTextNodes = document.querySelectorAll('span, div, p, b, strong, td');
      const candidates = [];
      const priceRegex = /([\d.,]+)\s*(?:TL|TL|t|TL)/i;

      for (const el of allTextNodes) {
        if (el.children.length === 0) {
          const text = el.innerText.trim();
          const match = text.match(priceRegex);
          if (match) {
            const valClean = match[1].replace(/\./g, '').replace(',', '.');
            const valNum = parseFloat(valClean);
            if (!isNaN(valNum) && valNum > 200) {
              candidates.push({
                element: el,
                text: text,
                val: valNum
              });
            }
          }
        }
      }

      if (candidates.length > 0) {
        candidates.sort((a, b) => a.val - b.val);
        const bestCandidate = candidates[0];

        // Find closest title by climbing DOM tree
        let parent = bestCandidate.element.parentElement;
        let inferredTitle = '';
        for (let i = 0; i < 5 && parent; i++) {
          const titleSearch = parent.querySelector('h1, h2, h3, .pn_v8, .name');
          if (titleSearch && titleSearch.innerText.trim()) {
            inferredTitle = titleSearch.innerText.trim();
            break;
          }
          parent = parent.parentElement;
        }

        return {
          type: 'fallback',
          items: [{
            title: inferredTitle || document.title || 'Bulunan Ürün',
            priceText: bestCandidate.text,
            link: window.location.href
          }]
        };
      }

      return { type: 'none', items: [] };
    });

    if (!scrapedData.items || scrapedData.items.length === 0) {
      throw new Error('Ürün bulunamadı');
    }

    // Process the item: filter down to the cheapest valid item
    let cheapestItem = null;
    let minPrice = Infinity;

    for (const item of scrapedData.items) {
      const parsedVal = parsePrice(item.priceText);
      if (parsedVal !== null && parsedVal < minPrice) {
        minPrice = parsedVal;
        cheapestItem = {
          title: item.title,
          priceText: item.priceText,
          price: parsedVal,
          link: item.link
        };
      }
    }

    if (!cheapestItem) {
      throw new Error('Fiyat ayrıştırılamadı');
    }

    return cheapestItem;

  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

// Helper function to clean listing titles for Akakçe search
function cleanTitleForSearch(title) {
  if (!title) return "";
  
  // Try to extract GPUs
  const gpuRegex = /(RTX\s*\d{4}(?:\s*Ti|\s*Super)?|RX\s*\d{4}(?:\s*XT)?|GTX\s*\d{4}(?:\s*Ti|\s*Super)?|Intel\s*Arc\s*[A-Z]\d{3})/i;
  let match = title.match(gpuRegex);
  if (match) return match[0].toUpperCase();

  // Try to extract iPhones
  const iphoneRegex = /(iPhone\s*\d+(?:\s*Pro|\s*Max|\s*Plus)?)/i;
  match = title.match(iphoneRegex);
  if (match) return match[0];

  // Try to extract PlayStation
  const psRegex = /(PlayStation\s*\d+|PS\d)/i;
  match = title.match(psRegex);
  if (match) return match[0];
  
  // Generic cleaner: remove common Turkish listing words
  let cleaned = title.toLowerCase()
      .replace(/satılık|temiz|kutulu|garantili|acil|sorunsuz|sıfır|gibi|fatura|faturalı|kutusu|var|ikinci\s*el/gi, "")
      .replace(/\s+/g, ' ')
      .trim();
      
  return cleaned.split(' ').slice(0, 3).join(' ');
}

// Endpoint: get price from Akakçe manually
app.get('/api/price', async (req, res) => {
  const { model } = req.query;
  
  if (!model) {
    return res.status(400).json({ error: 'Model parametresi zorunludur. Örn: /api/price?model=RTX+4070' });
  }

  console.log(`[Request] Model arama sorgusu: "${model}"`);
  
  try {
    const cheapestItem = await scrapeAkakce(model);
    console.log(`[Success] En düşük fiyat: ${cheapestItem.price} TL - Ürün: "${cheapestItem.title}"`);

    return res.json({
      success: true,
      model: model,
      scrapedTitle: cheapestItem.title,
      price: cheapestItem.price,
      priceFormatted: cheapestItem.priceText,
      link: cheapestItem.link,
      source: 'akakce.com'
    });

  } catch (error) {
    console.error('[Error] Scraper hatası:', error);
    return res.status(500).json({
      success: false,
      error: 'Scraping hatası',
      message: error.message === 'Ürün bulunamadı' ? 'Akakçe\'de bu ürün bulunamadı.' : 'Fiyat bilgisi çekilirken bir hata oluştu.',
      details: error.message
    });
  }
});

// Endpoint: Scrape Sahibinden listing and compare with Akakçe
app.post('/api/analyze-link', async (req, res) => {
  const { url } = req.body;
  
  if (!url) {
    return res.status(400).json({ error: 'İlan linki zorunludur.' });
  }

  if (!url.includes('sahibinden.com')) {
    return res.status(400).json({ error: 'Lütfen geçerli bir sahibinden.com ilan linki girin.' });
  }

  console.log(`[Request] Sahibinden link analizi: "${url}"`);
  
  let browser = null;
  let scrapedTitle = '';
  try {
    browser = await puppeteer.launch({
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-web-security',
        '--disable-features=IsolateOrigins,site-per-process',
        '--window-size=1280,800'
      ]
    });

    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
    await page.setViewport({ width: 1280, height: 800 });

    // Enable request interception to block images/fonts and save resources
    await page.setRequestInterception(true);
    page.on('request', (request) => {
      const resourceType = request.resourceType();
      if (['image', 'media', 'font'].includes(resourceType)) {
        request.abort();
      } else {
        request.continue();
      }
    });

    console.log(`[Scraper] Sahibinden ilan sayfasına gidiliyor...`);
    await page.goto(url, {
      waitUntil: 'domcontentloaded',
      timeout: 25000
    });

    // Wait a brief moment for any layout/script loads
    await new Promise(resolve => setTimeout(resolve, 1500));

    // Check Cloudflare/Captcha
    const isBlocked = await page.evaluate(() => {
      const text = document.body.innerText.toLowerCase();
      const title = document.title.toLowerCase();
      return text.includes('security check') || 
             text.includes('captcha') || 
             text.includes('robot') || 
             text.includes('cloudflare') ||
             text.includes('access denied') ||
             text.includes('tarayıcınızı kontrol ediyoruz') ||
             text.includes('tarayıcınız kontrol ediliyor') ||
             text.includes('checking your browser') ||
             text.includes('just a moment') ||
             text.includes('bir saniye') ||
             text.includes('verify you are human') ||
             text.includes('insan olduğunuzu doğrulayın') ||
             title.includes('attention required') ||
             title.includes('olağandışı aktivite') ||
             title.includes('kullanıcı doğrulama') ||
             title.includes('checking your browser') ||
             title.includes('tarayıcınızı kontrol ediyoruz') ||
             title.includes('just a moment') ||
             title.includes('bir saniye');
    });

    if (isBlocked) {
      console.log(`[Scraper] Sahibinden güvenlik engeline takıldı.`);
      return res.status(403).json({
        success: false,
        error: 'Güvenlik Engeli',
        message: 'Sahibinden bot korumasına (Cloudflare) takıldık. Lütfen manuel analiz kısmından devam edin.'
      });
    }

    const scraped = await page.evaluate(() => {
      const cleanString = (str) => str ? str.replace(/\s+/g, ' ').trim() : '';

      // Title
      const titleEl = document.querySelector('div.classifiedDetailTitle h1, .classifiedDetailTitle h1, .classified-detail-title h1, h1');
      const title = titleEl ? cleanString(titleEl.innerText) : '';

      // Price
      const priceEl = document.querySelector('.classified-price-value, .classifiedInfo h3, span[itemprop="price"], .classified-info-value');
      const priceText = priceEl ? cleanString(priceEl.innerText) : '';

      return { title, priceText };
    });

    console.log(`[Scraper] Sahibinden verileri: Başlık: "${scraped.title}", Fiyat: "${scraped.priceText}"`);

    if (!scraped.title || !scraped.priceText) {
      return res.status(404).json({
        success: false,
        error: 'Veri Çekilemedi',
        message: 'İlan başlığı veya fiyatı ilan sayfasında bulunamadı. Lütfen ilan linkinin doğru ve güncel olduğundan emin olun.'
      });
    }

    scrapedTitle = scraped.title;

    // Parse price
    const secondHandPrice = parsePrice(scraped.priceText);
    if (!secondHandPrice) {
      return res.status(400).json({
        success: false,
        error: 'Fiyat Çözümlenemedi',
        message: `İlandaki fiyat formatı çözümlenemedi: "${scraped.priceText}"`
      });
    }

    // Clean title for Akakçe search query
    const modelSearchQuery = cleanTitleForSearch(scraped.title);
    console.log(`[Scraper] Akakçe için arama sorgusu: "${modelSearchQuery}" (Orijinal: "${scraped.title}")`);

    // Close browser before nested Akakçe scraping to free up memory
    await browser.close();
    browser = null;

    // Run Akakçe search using our clean query
    console.log(`[Scraper] Akakçe sıfır fiyatı aranıyor...`);
    const cheapestItem = await scrapeAkakce(modelSearchQuery);

    console.log(`[Success] Karşılaştırma hazır! İkinci El: ${secondHandPrice} TL, Sıfır: ${cheapestItem.price} TL`);

    return res.json({
      success: true,
      model: modelSearchQuery,
      scrapedTitle: cheapestItem.title,
      price: cheapestItem.price,
      priceFormatted: cheapestItem.priceText,
      link: cheapestItem.link,
      secondHandPrice: secondHandPrice,
      source: 'akakce.com'
    });

  } catch (error) {
    console.error('[Error] Sahibinden Scraper hatası:', error);
    let userMsg = 'İlan bilgileri karşılaştırılırken bir hata oluştu.';
    if (error.message === 'Ürün bulunamadı') {
      userMsg = `Sahibinden'deki ürünü Akakçe'de bulamadık. (Aranan kelime: "${cleanTitleForSearch(scrapedTitle)}")`;
    } else if (error.message) {
      userMsg = error.message;
    }
    return res.status(500).json({
      success: false,
      error: 'Analiz Hatası',
      message: userMsg,
      details: error.message
    });
  } finally {
    if (browser) {
      await browser.close();
    }
  }
});

app.post('/api/translate-excuse', async (req, res) => {
  const { excuse, key } = req.body;
  if (!excuse) {
    return res.status(400).json({ error: 'Bahane eksik.' });
  }

  // Check if Gemini API key is available
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim() !== '') {
    try {
      console.log(`[Gemini AI] Bahane çevirisi isteniyor: "${excuse}"`);
      const { GoogleGenerativeAI } = require("@google/generative-ai");
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
      const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
      
      const prompt = `Sen "Sarı Site Fiyat Analizörü" adlı ikinci el donanım analiz uygulamasının Türkçe mizah ve alaycılık motorusun.
Kullanıcı ilan açıklamasındaki şu satıcı bahanesini seçti: "${excuse}".
Bu klişe satıcı bahanesini son derece sarkastik, alaycı, esprili ve güncel sosyal medya argosuyla (örneğin "kanka", "keriz avı", "fırınlama", "mining", "yemleme" vb.) Türkçe deşifre et ve gerçekte ne anlama geldiğini açıkla.
Cevabın tek paragrafta, en fazla 3-4 cümle ve son derece eğlenceli olsun. Başına "Tercüme:" gibi şeyler ekleme, doğrudan cevabı dön.`;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text().trim();
      
      return res.json({
        success: true,
        translation: text,
        source: 'Gemini AI'
      });
    } catch (err) {
      console.error('[Gemini AI] Hata:', err);
      // Fallback to local on error
    }
  }

  // Fallback database
  const localTranslations = {
    mining: "Evin salonunda 12 kartlık rig kurup odayı hamama çevirdim. Kartlar 7/24 çalışmaktan yorulmuş, bellekleri sıcaktan erime noktasına gelmiştir. Muhtemelen termal pedleri kömür kıvamındadır.",
    bayan: "Cihazın içi en son 3 yıl önce temizlendi. Evcil kedimizin tüyleri ve havada uçuşan tozlar kartın üstünde yeni bir medeniyet kurdu. Fanları gıcırdıyor ama çalışıyor işte.",
    box: "Kartın garantisi bitti, muhtemelen 3. sahibiyim. Çalıntı veya fırınlanmış (refurbished) çıkma ihtimali yüksek. 'Kutulu' yazarak güven vermeye çalışıyorum.",
    upgrade: "Bu kart artık en düşük ayarlarda bile oyunları kasmadan oynatamıyor. Drop yemekten canım sıkıldı, elimde patlamadan paraya çevirip kurtulmaya çalışıyorum.",
    games: "Mining yaparken arkada Valorant lobisinde beklettim ki kart boşta duruyor gibi görünsün. Veya kartı fırında ısıtıp lehimlerini geçici olarak birleştirdim.",
    sealed: "İçi hiç açılmadı çünkü açılsa içindeki termal macun yerine kurumuş çimento ve toz yumağı çıkacağını ben de biliyorum. Açarsam kart tamamen bozulur diye korkuyorum.",
    need: "Fiyatı sıfırından %20 pahalı ama 'acil' yazarsam acil durum fırsatı sanıp sorgulamadan alacak bir keriz bulurum diye ümit ediyorum.",
    oc: "Kartın voltaj sınırlarını sonuna kadar zorlayıp alev çıkarana kadar overclock yaptım. Cihaz stabil çalışmadığı için varsayılana çektim, şimdi elden çıkarıyorum.",
    macun: "Kart aşırı ısınıp kapanıyordu, ben de sanayiden aldığım en ucuz diş macunu kıvamındaki termal macunu bolca boca ettim. Vidaları sıkarken de yalama yaptım."
  };

  const text = localTranslations[key] || "Bu bahane o kadar klasik ki, yalanı deşifre etmeye gerek bile yok. Başka bir ilana bakın, paranızı kurtarın.";
  return res.json({
    success: true,
    translation: text,
    source: 'Yerel Veritabanı'
  });
});

app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(` Sarı Site Fiyat Analizörü Sunucusu Hazır!`);
  console.log(` Adres: http://localhost:${PORT}`);
  console.log(` Test sorgusu: http://localhost:${PORT}/api/price?model=RTX+4060`);
  console.log(`=======================================================`);
});
