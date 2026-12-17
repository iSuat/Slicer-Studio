# OpenSlicer Studio

[English](README.md) | **Türkçe**

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-1.6--beta-green.svg)](index.html)
[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-Donate-yellow.svg?logo=buy-me-a-coffee)](https://www.buymeacoffee.com/iSuat)

**OpenSlicer Studio, bir 3D modeli lazer kesim veya CNC router ile kesebileceğiniz düz parçalara dönüştürür**: üst üste katmanlar, birbirine geçen kaburgalar ya da ışınsal kanatlar; plakalarınıza yerleştirilmiş ve kesim dosyası olarak dışa aktarılmış halde.

**Autodesk 123D Make** veya **Slicer for Fusion 360** kullandıysanız ve artık çalıştıramıyorsanız, bu program sizin için. Tarayıcıda çalışır: kurulum yok, hesap yok. Modeliniz asla basitleştirilmez; keskin kenarlar ve küçük detaylar modellediğiniz gibi kalır.

## 1.6 beta'daki yenilikler
- **İnternetsiz çalışır.** Uygulamanın ihtiyaç duyduğu her şey artık indirdiğiniz klasörün içinde; internet bağlantısı olmadan açılır. Her yere taşıyabileceğiniz gerçek tek dosyalık sürüm yolda.
- **Küçük modeller detaylarını korur.** Küçük parçalardaki ince delik ve detaylar (örneğin 25 mm'lik bir parçadaki Ø1 mm delikler) dilimlemede artık kaybolmuyor.
- **Daha hızlı dilimleme**, özellikle detaylı modellerde.
- **Daha güvenli Live Watch.** CAD programınızın hâlâ kaydetmekte olduğu bir model yarım haliyle yüklenmez; izlenen dosya okunamaz hale gelirse size haber verilir.

Tüm değişiklikler: [CHANGELOG.md](CHANGELOG.md) (İngilizce).

---

## Başlarken
1. Bu depoyu indirin (yeşil **Code** düğmesi → **Download ZIP**) ve zip'i açın.
2. `index.html` dosyasını **Google Chrome** veya **Microsoft Edge** ile açın (Firefox ve Safari'de de çalışır, Live Watch hariç).
3. Açılış ekranında **Open model…** düğmesine tıklayın ya da modelinizi (`.STL`, `.OBJ` veya `.3MF`) pencerenin herhangi bir yerine sürükleyip bırakın. Önce hazır bir sonuç görmek için bir örneğe de tıklayabilirsiniz.
4. Plaka ölçünüzü ve malzeme kalınlığını girin, bir yapım tekniği seçin ve dışa aktarın.

> İndirdikten sonra internet bağlantısı olmadan çalışır.

---

## Nasıl çalışır

```mermaid
flowchart TD
  A["📂 İçe aktar<br/>STL · OBJ · 3MF"] --> B["🧭 Hazırla<br/>taşı · döndür · ölçekle<br/>yüzeye yatır · Z-kesim"]
  B --> C["📐 Plaka ve malzeme<br/>ölçü · kalınlık · takım"]
  C --> D{"Teknik"}
  D -->|Stacked| E["Katmanlar<br/>+ oyma · pimler · pullar"]
  D -->|Interlocked| F["X / Y kaburgalar<br/>+ yuvalar · yuva etiketleri"]
  D -->|Radial| G["Kanatlar ve halkalar<br/>+ yuvalar · merkez deliği"]
  E --> H["🗂️ Kesim yerleşimi<br/>parçalar plakalara dizilir"]
  F --> H
  G --> H
  H --> I["✅ Kontrol<br/>Model Issues · Assembly Steps"]
  I --> J["💾 Dışa aktar"]
  J --> K["✂️ Lazer / CNC<br/>DXF · SVG · EPS · ZIP"]
  J --> L["🖨️ 3D yazıcı<br/>3MF · STL"]
```

Modeli CAD programınızda mı değiştirdiniz? **Live Watch** ile otomatik yeniden yüklenir, ayarlarınız olduğu gibi kalır.

---

## Yapım teknikleri

### Stacked Slices (Katmanlı Dilimler)
Model, malzeme kalınlığında paralel katmanlara bölünür; sonra yapıştırılarak veya pimlenerek yeniden birleştirilir.
- **Skip Layers:** daha hafif ve hızlı yapım için yalnızca her 2. veya 3. katmanı kesin.
- **Hollow (İçi boş):** her katmanın içini eşit duvar kalınlığıyla boşaltır; üst ve alt kapakları dolu bırakır.
- **Dübeller / hizalama pimleri:** yuvarlak, kare veya dikdörtgen. 3D'de sürükleyerek yerleştirin; üstte ve altta kaç katmanın delinmeyeceğini (kör delik) ayarlayın. Dübel boyları için bir kesim listesi oluşturulur.
- **Ara pullar:** katman atladığınızda boşluklar için delikli ara pullar otomatik oluşturulur.
- **Eğik dilimleme:** istediğiniz yönde dilimleyin. Eğik modeller merkezden dışa doğru dilimlenir; böylece simetrik nesneler aynı uç parçalarla başlar.

### Interlocked Slices (Geçmeli Izgara)
X ve Y yönünde, yumurta kolisi gibi birbirine geçen kaburgalar.
- Her kesişimde yarım geçme yuvaları; Y kaburgaları tabanı oluşturur, X kaburgaları yukarıdan geçer.
- **Yuva etiketleri:** her yuvaya, içine girecek kaburganın kodu kazınır (`Y-3`, `X-2`).
- **Kaburga kaydırma:** tek bir kaburgayı 3D'de veya kaydırıcıyla kendi ekseni boyunca taşıyın.
- Fiziksel olarak birleştirilemeyen parçalar macenta renkle vurgulanır.

### Radial Slices (Işınsal Dilimler)
Bir merkez eksen etrafında dikey kanatlar (`R-1…R-n`) ve yatay halkalar (`Z-1…Z-m`); lambalar ve dönel formlar için ideal.
- Deseni tabla merkezine kilitleyin, halkaları içe doğru daraltın, her halkaya ayrı merkez deliği ekleyin.
- Montaj önizlemesinde kanatlar merkeze doğru kayarak yerine oturur.

### Tüm tekniklerde
- **CNC köşe boşaltma:** takım çapınıza göre T-Bone veya Dog-Bone köşeler, yuva ağızlarında giriş pahı (Notch Factor).
- Daha sıkı veya gevşek geçme için **yuva toleransı (Slot Offset)**: her yuva ve pim deliği genişliğine eklenir, bu yüzden negatif değer lazer kerf payını da karşılar. Dış hatların kerf payını lazer veya CAM programınızda ayarlayın (örneğin LightBurn kerf offset); iki yerde birden ayarlamak payı iki kez uygular.

---

## Modeli hazırlama
- Ekrandaki araçlarla **taşıma, döndürme, ölçekleme**; her biri ayrı ayrı sıfırlanabilir.
- **Lay on Face (`F`):** modelin herhangi bir düz yüzüne tıklayarak onu tablaya yatırın.
- **Z-Cut:** modelin altını kesip düzleştirmek için tablanın altına batırın.
- **Center (`C`)** ve **Drop to Bed** (tablaya indir).
- **Ham model görünümü (👁️):** orijinal modeli incelemek için dilimleri gizleyin.
- 20 mm'lik minyatürlerden 10 m üzeri mimari ve mobilya modellerine kadar çalışır.

### Live Watch (yalnızca Chrome / Edge)
CAD programınızdan (Fusion 360, Blender, Rhino, SolidWorks, FreeCAD…) dışa aktardığınız bir dosyayı seçin. Dosyayı her yeniden kaydettiğinizde OpenSlicer Studio onu otomatik yükler; kamera, konum ve ayarlarınız korunur.

---

## Kesim yerleşimi ve dışa aktarma
- Parçalar; plaka ölçünüz, kenar boşluğu ve takım çapına göre gerektiği kadar plakaya yerleştirilir. Küçük parçalar büyüklerin deliklerinin içine yerleştirilebilir.
- İstemediğiniz parçaları gizleyin; `Ctrl` / `Shift` ile birden fazla seçin.
- **Bir plakaya çift tıklayarak** tam ekran inceleyin (yakınlaştırma, kaydırma, plakalar arasında ok tuşları).
- **Model Issues** sorunları listeler (plakadan büyük parçalar, adalara bölünen parçalar, birleştirilemeyen montajlar); birine tıklayınca ilgili parçaya gidersiniz.
- **Montaj Adımları:** yapım sırasını 3D'de adım adım izleyin.

### Dışa aktarma formatları
| Format | Kullanım |
|---|---|
| **DXF** (AutoCAD R12) | Tüm CAM / lazer yazılımları (LightBurn, Vectric, Fusion 360, AutoCAD…) |
| **SVG**, **EPS** | Lazer yazılımları, Illustrator, Inkscape |
| **ZIP** | Tüm plakalar tek seferde |
| **3MF**, **STL** | Her parça ayrı 3D nesne olarak, 3D baskı için (Bambu Studio, OrcaSlicer, PrusaSlicer, Cura) |

Kesim dosyaları renk kodlu katmanlar kullanır:

| Katman | Renk | İçerik |
|---|---|---|
| `OUTER_CUT` | Kırmızı | Dış konturlar ve yuvalar |
| `INNER_CUT` | Sarı | Delikler ve boşaltmalar |
| `DOWEL_HOLES` | Yeşil | Dübel / pim delikleri |
| `LABELS_PART` | Camgöbeği | Parça numaraları (tek çizgi font, çift kesim yapmadan kazınır) |
| `LABELS_SLOT` | Macenta | Yuva hedef etiketleri |
| `SHEET_BORDER` | Beyaz | Plaka sınırı |

---

## Klavye kısayolları
| Tuş | İşlem |
|---|---|
| `Ctrl+Z` / `Ctrl+Y` | Geri al / Yinele |
| `T` | Taşı (Z-Cut için tablanın altına sürükleyin) |
| `R` | Döndür |
| `S` | Ölçekle |
| `C` | Tablada ortala |
| `F` | Lay on Face |
| `Esc` | Seçim moduna dön / pencereyi kapat |
| `Del` | Seçili dübeli sil |
| `Ctrl` / `Shift` + tık | Birden fazla parça seç |
| Plakaya çift tık | Tam ekran plaka görünümü |

---

## Dil
Arayüz İngilizce ve Türkçe kullanılabilir (üst çubuktaki 🌐 menüsü).

---

## Destek
OpenSlicer Studio ücretsiz ve açık kaynaklıdır. Size zaman kazandırıyorsa ve geliştirilmesine destek olmak isterseniz:

<a href="https://www.buymeacoffee.com/iSuat"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="50"></a>

Bir hata buldunuz veya bir fikriniz mi var? [GitHub'da bir issue açın](https://github.com/iSuat/Slicer-Studio/issues).

---

## Teşekkürler
Şu açık kaynak kütüphanelerle geliştirildi:
- **[Three.js](https://threejs.org/) r128** (MIT): 3D görüntüleme, model yükleyiciler, dışbükey zarf.
- **[ClipperLib](https://sourceforge.net/projects/polyclipping/) 6.4.2** (Boost Software License 1.0): 2D boolean işlemleri ve ofsetler.
- **[JSZip](https://stuk.github.io/jszip/) 3.10.1** (MIT / GPLv3): 3MF okuma ve ZIP dışa aktarma.

Esin kaynakları: Autodesk® Slicer for Fusion 360 / 123D Make (fabrikasyon iş akışı) ve OrcaSlicer / Bambu Studio / PrusaSlicer (Lay on Face ve döndürme gimbal'ı gibi görünüm araçları).

## Lisans
[GNU General Public License v3.0](LICENSE).

## Ticari markalar
Autodesk®, Fusion 360® ve 123D Make®, Autodesk, Inc.'in tescilli ticari markalarıdır. OpenSlicer Studio bağımsız bir açık kaynak projesidir; Autodesk, Inc. ile bir bağlantısı yoktur ve onun tarafından desteklenmemektedir. Ürün adları yalnızca uyumluluğu ve geçmişi açıklamak için kullanılmıştır.
