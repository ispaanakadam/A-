# 🔥 Sarı Site Fiyat Analizörü v2.0 - Neural Edition 
mamievet06
![Version](https://img.shields.io/badge/version-2.0-yellow)
![Node](https://img.shields.io/badge/node-%3E%3D18.0.0-green)
![License](https://img.shields.io/badge/license-MIT-blue)

> **2026 Neobrutalist Cyber Design** ile hazırlanmış ultra-modern ikinci el fiyat analiz aracı.

## ✨ Özellikler

- 🤖 **AI-Powered Analysis** - Yapay zeka destekli fiyat karşılaştırması
- 🎨 **Ultra Modern UI** - Glassmorphism + Neobrutalism tasarım
- ⚡ **Real-Time Scraping** - Akakçe'den anlık fiyat çekimi
- 🎭 **Sarcasm Engine** - Eğlenceli mizah motoru ile sonuç yorumlama
- 🔮 **Bahane Deşifresi** - Satıcı klişelerini gerçek anlamına çevir
- 🌊 **Smooth Animations** - Micro-interactions ve 3D effects
- 📱 **Fully Responsive** - Mobil ve desktop uyumlu

## 🚀 Kurulum

### Gereksinimler
- Node.js >= 18.0.0
- npm veya yarn

### Adımlar

```bash
# 1. Bağımlılıkları yükle
npm install

# 2. .env dosyasını oluştur (opsiyonel - Gemini AI için)
# GEMINI_API_KEY=your_api_key_here

# 3. Sunucuyu başlat
npm start
```

Tarayıcıda: **http://localhost:3000**

## 🎯 Kullanım

1. **Donanım modelini gir** (örn: RTX 4070, RX 7800 XT)
2. **İkinci el fiyatı gir** (sahibinden.com'dan)
3. **BAŞLAT** butonuna bas
4. AI analiz sonucunu izle! 🔥

## 🎨 Tasarım Özellikleri

### 2026 Modern Tasarım Dili
- ✨ Animated gradient mesh backgrounds
- 🔮 Glassmorphism cards (backdrop blur)
- 💎 Neobrutalist button styles
- 🌊 Smooth micro-interactions
- 🎯 3D depth & hover effects
- 🎨 Gradient text animations
- ⚡ Floating particles
- 🌟 Neon glow effects
- 📐 Bento box layout

### Renk Paleti
```css
Neon Yellow: #FFED4E
Neon Green:  #00ff88
Neon Red:    #ff3366
Neon Blue:   #00d4ff
Purple:      #a855f7
Pink:        #ec4899
```

### Font Stack
- **Display:** Space Grotesk (başlıklar)
- **Body:** Sora (içerik)
- **Mono:** JetBrains Mono (kod/sayılar)

## 🛠️ Teknoloji Stack

### Backend
- **Express.js** - Web server
- **Puppeteer** - Web scraping
- **Puppeteer Stealth** - Anti-bot protection
- **Google Gemini AI** - Bahane çevirisi (opsiyonel)
- **dotenv** - Environment variables

### Frontend
- **Tailwind CSS** - Utility-first CSS
- **Vanilla JavaScript** - Hafif ve hızlı
- **Font Awesome** - Icon set
- **Google Fonts** - Typography

## 📁 Proje Yapısı

```
├── server.js           # Express backend + Puppeteer scraper
├── index.html          # Frontend (HTML + JS + CSS)
├── package.json        # Dependencies
├── .env               # Environment variables (opsiyonel)
└── README.md          # Bu dosya
```

## 🎭 Mizah Motoru

Satıcı bahanelerini AI ile deşifre et:

| Bahane | Gerçek Anlam |
|--------|--------------|
| "Mining yapılmadı" | 7/24 kripto madenciliği |
| "Bayan kullandı" | Toz tutmuş, bakımsız |
| "Kutusu var" | İçi şüpheli |
| "Model yükseltiyorum" | Kartım bozuk |
| "Overclock yapılmadı" | Aşırı voltaj verildi |

## 🔒 Güvenlik İpuçları

- ✅ **Param Güvende** kullan
- ✅ **Elden test ederek al**
- ✅ **Furmark testi iste**
- ✅ **Garanti kontrolü yap**
- ❌ **Doğrudan IBAN'a para gönderme**

## 🌟 API Endpoints

### GET `/api/price`
Sıfır fiyatı sorgula

**Query Parameters:**
- `model` (string) - Ürün modeli

**Response:**
```json
{
  "success": true,
  "model": "RTX 4070",
  "scrapedTitle": "MSI RTX 4070 Gaming X Trio",
  "price": 24999,
  "priceFormatted": "24.999 TL",
  "link": "https://akakce.com/...",
  "source": "akakce.com"
}
```

### POST `/api/translate-excuse`
Satıcı bahanesini çevir

**Body:**
```json
{
  "excuse": "Kesinlikle mining yapılmadı",
  "key": "mining"
}
```

## 🎨 Customization

Renkler ve stilleri özelleştirmek için `index.html` içindeki Tailwind config'i düzenle:

```javascript
tailwind.config = {
  theme: {
    extend: {
      colors: {
        cyber: {
          yellow: '#FFED4E',
          // Diğer renkler...
        }
      }
    }
  }
}
```

## 📝 TODO

- [ ] Dark/Light mode toggle
- [ ] Fiyat geçmişi grafiği
- [ ] Favori ürünler
- [ ] E-posta bildirimleri
- [ ] Çoklu site desteği (n11, hepsiburada)
- [ ] PWA support

## 🤝 Katkıda Bulunma

Pull request'ler memnuniyetle karşılanır!

1. Fork'la
2. Feature branch oluştur (`git checkout -b feature/amazing`)
3. Commit'le (`git commit -m 'Add amazing feature'`)
4. Push'la (`git push origin feature/amazing`)
5. Pull Request aç

## ⚖️ Lisans

MIT License - İstediğin gibi kullan, değiştir, paylaş!

## 📧 İletişim

Sorular için issue aç veya pull request gönder.

---

<div align="center">
  
**⚡ 2026 Neural Edition ile güçlendirilmiştir ⚡**

Made with 🔥 by mamievet06

</div>
