# ParkingMap Sofia

Sofya'da park alanı aramak ve kişisel park geçmişi tutmak için mobil öncelikli PWA. Ana dil Türkçe, diğer diller İngilizce ve Bulgarca. Misafir kullanımı için API anahtarı gerekmez. [Adım adım Türkçe kurulum](SETUP_TR.md).

**Güvenlik** · Aracı güvenli şekilde durdurduktan sonra kullanın. Tabelalar ve yerel kurallar geçerlidir. OSM hatalı veya eski olabilir. Uygulama boş yer, yasal uygunluk veya güncel ücret garantisi vermez.

## Başlangıç

Node.js 24 ve npm kullanın. Bağımlılıklar sürümleriyle ve package-lock.json ile sabitlenmiştir.

```sh
npm ci
npm run dev
```

Yerel adres genellikle http://localhost:5173/ParkingMapSofia/ olur. İlk açılışta merkezi Sofya görünür. GPS simgesi izin ister. Konum sunucuya otomatik kaydedilmez. Haritada dokunduğunuz nokta yeni merkez olur. Mavi ekleme düğmesi merkez koordinatlarıyla form açar. İsterseniz elle değiştirin. Liste başlığının üstündeki tutamaç mobilde genişletir. Filtreleri yana kaydırabilir veya katmanlar panelinden seçebilirsiniz.

| Komut | İşlev |
|---|---|
| npm run dev | Geliştirme sunucusu |
| npm test | Vitest, izole PostgreSQL, PostGIS ve RLS |
| npm run build | TypeScript kontrolü, Vite, manifest ve Workbox |
| npx playwright install chromium | Tarayıcı kurulumu |
| npm run e2e | Üretim derlemesini 4173 portunda sınar |
| npm run preview | dist önizlemesi |
| npm run format | Kaynak kodu biçimlendirme |

## Mimari

```mermaid
flowchart TD
  A[GitHub Actions] -->|test ve derleme| B[GitHub Pages]
  B --> C[React + TypeScript + Tailwind + Lucide]
  C --> D[Leaflet ve markercluster]
  D --> E[OSM yolları ve park verisi]
  D --> F[İsteğe bağlı OSM raster katmanı]
  C --> G[Yerel POI dizini]
  C -->|Elle sorgu| H[Nominatim veya Overpass]
  C --> I[Misafir localStorage]
  C --> J[Supabase Auth ve Google OAuth]
  J --> K[PostgreSQL ve PostGIS + RLS]
  J --> L[Özel Storage]
  M[Workbox] --> E
  M --> G
```

- `src/main.tsx` ekranlar, hash navigasyonu, profil, eşitleme ve bildirimler. `src/forms.tsx` özel kayıtlar, AVM girişleri ve kurye notları.
- `src/map.ts` Leaflet üzerindeki yerel Canvas haritasını ve görüntü alanına yakın marker kümelerini yönetir. `src/data.ts` OSM yorumlama, arama, Haversine ve ağırlıklı sıralama içerir.
- `src/stats.ts`, `src/analysis.tsx` ve `src/timer.tsx` deneyimler, bölge analizi ve sayacı yönetir. Analiz ve ısı haritası istek üzerine yüklenir.
- `src/cloud.ts` isteğe bağlı Supabase istemcisi ve JPEG dönüştürme içerir. Misafir derlemesinde istemci kütüphanesi paket dışında kalır.

## Çevre değişkenleri

`.env.example` dosyasını `.env.local` olarak kopyalayın. Tüm değişkenler isteğe bağlıdır ve derleme sırasında herkes tarafından okunabilir.

| Ad | Değer |
|---|---|
| VITE_SUPABASE_URL | Yeni projenin HTTPS API adresi |
| VITE_SUPABASE_PUBLISHABLE_KEY | sb_publishable_ ile başlayan istemci anahtarı |
| VITE_GEOCODER | Nominatim search uyumlu HTTPS uç noktası |
| VITE_OVERPASS | Overpass interpreter uyumlu HTTPS uç noktası |

## Veri ve kullanım hakları

[© OpenStreetMap katılımcıları](https://www.openstreetmap.org/copyright) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Kaynak [BBBike Sofia PBF](https://download.bbbike.org/osm/bbbike/Sofia/). 11 Aralık 2026'da alınan dosyanın HTTP Last-Modified tarihi 5 Aralık 2026. `public/spots.json`, `poi.json` ve `roads.json` değiştirilmiş türetilmiş veri tabanlarıdır ve ODbL ile dağıtılır. Bu JSON dosyaları açık biçimde depoda ve yayında mevcuttur. Yeniden dağıtımda kaynak ve lisans bildirimlerini koruyun.

Paket 5.179 amenity=parking nesnesi ve park etiketi taşıyan 1.520 diğer nesne içerir. Toplam 6.699 kayıt içinde 16 relation vardır. Bunlar park kapasitesi değildir. 26.848 yer ve yol adı ile 58.524 harita geometrisi yereldir. Kapsam 42.58–42.79 N, 23.19–23.50 E kutusuyla ve BBBike kesitiyle sınırlıdır. Harita sadeleştirilmiştir. Alanlar çevreleyen kutunun ortasına yerleştirilir, giriş koordinatları değildir. İsimsiz park başlığında 90 m içindeki yaklaşık sokak adı veya kimlik gösterilir. Nesne tarihi son OSM düzenlemesidir, saha denetimi anlamına gelmez.

Yeni paket üretimi için Python ve osmium 4.4.0 gerekir. Kaynak dosyayı indirdikten sonra proje kökünde çalıştırın.

```sh
python -m pip install osmium==4.4.0
python scripts/extract.py /path/to/Sofia.osm.pbf
node scripts/streets.mjs
```

Yenilemede dosya tarihini doğrulayın, `src/main.tsx` içindeki 2026-12-05 etiketlerini ve bu belgedeki sayıları güncelleyin. Derleme ve testleri tekrarlayın.

### Sınıflandırma ve öneriler

[OSM yol kenarı şeması](https://wiki.openstreetmap.org/wiki/Street_parking) için parking:left/right/both, eski parking:lane ve parking:condition etiketleri okunur. Kimlik tür, OSM numarası ve gerektiğinde yol tarafını içerir. Aynı kimlikteki canlı sonuç önceliklidir. Farklı kimliklerle eşlenen fiziksel mükerrerler veya silinmiş nesneler sonraki paket yenilemesine kadar kalabilir. Karmaşık zaman ve taraf ifadeleri bütünüyle çözümlenmez. Yol kenarı etiketleri ayrı katmandadır ve önerilere girmez.

Yeşil için açık erişim ve fee=no gerekir. Mavi ücretli, mor kapalı veya özel, turuncu koşullu, kırmızı OSM'deki açık yasak, gri belirsiz, sarı kişisel kayıttır. Belediye Green Zone yeşil ücretsiz işaretlerle karıştırılmamalıdır. Özel girişler ve yalnızca engelli kullanımına ayrıldığı belirlenen alanlar öneri dışıdır. Kapasitede engelli kontenjanı bulunan karma otoparklarda yalnızca genel alanlar kullanılmalıdır. Belirsiz verili tesisler ayrıca kontrol edilmelidir. Kişisel kayıtları önerilere almak için yasal ve halka açık olduğunu onaylayın.

Sıralama puanı mesafe, ücretsiz kullanım, açık erişim, son puan, geçmiş başarı, veri yaşı ve kişisel kayıt tercihinin ağırlıklı toplamıdır. Profil ağırlıkları değiştirir. Arama hedefe, hedef yoksa harita merkezine göre yapılır. Yürüme tahmini kuş uçuşu mesafeyi dakikada 75 metreye böler. Yol, duvar, yaya geçidi ve kat farklarını hesaba katmaz. Öneriler en yüksek 50 sonuçla sınırlıdır.

Deneyimler UTC zaman damgasıyla tutulur. Sofya saatine göre aynı gün iki, aynı üç saatlik aralık üç kat ağırlık alır. 180 günlük üstel azalma ve bekleme cezası uygulanır. İlk üç sonuç başarılı kabul edilir. Beş örnekten veya iki etkin ağırlıktan azsa tahmin gösterilmez. %35 ve %70 eşikleri düşük, orta ve yüksek sınıflarını ayırır. Bölge analizi OSM referansları çevresinde bir kilometrelik daireler kullanır. Bunlar idari sınırlar değildir. En iyi dilim için aynı dilimde en az beş deneme gerekir. Isı haritası en az on deneyimin konum yoğunluğunu gösterir.

### Harici servisler

- [Nominatim kullanım politikası](https://operations.osmfoundation.org/policies/nominatim/) gereği yazı sırasında yalnızca 220 ms gecikmeli yerel arama yapılır. Enter veya büyüteç adres metnini gönderir. Oturum önbelleği, 1,5 saniye istemci aralığı ve 9 saniye zaman aşımı vardır. Kişisel veya gizli teslimat adreslerini genel servise göndermeyin. Sağlayıcının uygulama başına toplam 1 istek/s sınırını statik istemci genelinde garanti etmek mümkün değildir. Çok kullanıcılı yayından önce merkezi hız sınırlamalı bir sağlayıcıya geçin.
- [Overpass](https://wiki.openstreetmap.org/wiki/Overpass_API) yalnızca Katmanlar → Alanı yenile ile yakınlaştırma 15 ve üstünde görünür alanı sorgular. 30 saniye bekleme, hareketle iptal, 20 saniye zaman aşımı ve geçici hatalarda iki artan bekleme vardır. 4xx yanıtları tekrar denenmez. Son başarılı sonuç yerelde saklanır. Bu geliştirme ortamındaki deneme reddedildi. Canlı veri doğrulanmadı.
- [OSM tile politikası](https://operations.osmfoundation.org/policies/tiles/) geçerlidir. İsteğe bağlı raster katmanda yalnızca tarayıcının normal HTTP önbelleği kullanılır. Toplu indirme ve Workbox tile önbelleği yoktur. Harici hizmetlerde kota veya erişim değişebilir. Google ve Apple yalnızca navigasyon bağlantılarıdır.
### Ücretli bölge katmanları

[Софияплан açık veri kataloğu](https://sofiaplan.bg/api/#dataset-34) serbest kullanıma izin verir. [CGM veri seti 34](https://api.sofiaplan.bg/datasets/34) 1 Eylül 2020 tarihli yerel park alt bölge geometrilerini sağlar. Bunlar güncel saatlik park sınırları olarak doğrulanmadı. 11 Aralık 2026 tarihinde [mavi](https://www.sofiatraffic.bg/bg/info-center/karti-na-podzoni-za-lokalno) ve [yeşil](https://www.sofiatraffic.bg/bg/info-center/karti-na-podzoni-za-lokalno-1) CGM galerilerindeki alt bölge numaraları ile eşleştirildi. 13 mavi ve 10 yeşil poligon grubu gösterilir. Öneriler, numarasız kayıtlar ve eşleşmeyen 8 ve 11 hariç tutuldu. 26–36 için kesin geometri eklenmedi. Eski poligonlar yeniden çizilmedi. Yeniden üretmek için indirilen orijinal dosyayla `node scripts/zones.mjs dosya.geojson` çalıştırın ve güncel galerileri yeniden kontrol edin.

İki renk de ücretli bölgeyi ifade eder. Katmanlar menüsü görünürlüğü cihazda saklar. Seçilen koordinat sınıra yaklaşık 12 m mesafedeyse veya birden fazla poligonla eşleşirse kesin sınıflandırma yapılmaz. Kapsam dışı alan ücretsiz kabul edilmez. Bölge sokak boyunca değişebilir. Park alanının kendi tarifesi, erişimi ve park izni ayrı değerlendirilmelidir.

[CGM saatlik park bilgileri](https://www.sofiatraffic.bg/bg/info-center/pochasovo-plateno-parkirane) sayfasının son düzenleme tarihi 10 Ağustos 2026. Saatler, saatlik ücretler, SMS ve süre sınırları bu yayına göre gösterilir. Güncel geçerlilik aralığı ve tatil istisnaları doğrulanmadığı için otomatik tutar ve ödeme yoktur. Tabelaları kontrol edin.

## Veritabanı ve güvenlik

Supabase'te **ayrı** proje oluşturup [migration](supabase/migrations/202612110001_init.sql) içeriğini SQL Editor'da çalıştırın. Auth → URL Configuration bölümüne Pages adresini ve yerel yönlendirmeleri ekleyin. Email bağlantısını açın. Google Cloud'da web OAuth istemcisi oluşturun. Google redirect URI alanına Supabase callback adresini, Supabase Google sağlayıcısına istemci bilgilerini girin. [Ayrıntılı adımlar](SETUP_TR.md). Service role, Google secret veya veritabanı parolasını hiçbir VITE değişkenine koymayın.

- Public parking_spots, GiST geography indeksi ve security invoker nearby(lat,lng,radius) işleviyle salt okunurdur. Yalnızca yönetici veri yükleyebilir. Migration OSM verisini sunucuya kopyalamaz. Web uygulaması doğrudan yerel paketi kullanır.
- Düşük kullanım için profil ayarları, özel noktalar, girişler, deneyim ve favoriler kullanıcı başına tek private_maps JSONB belgesinde tutulur. Kullanıcı FK ve PK, RLS, 2 MB sınırı ve revizyon karşılaştırması vardır. Senkronizasyon giriş, sayfa yenileme, uygun sekme dönüşleri ve yazma sırasında gerçekleşir. Eşzamanlı değişiklikler otomatik birleştirilmez. Çakışmada dışa aktarıp sayfayı yenileyin. Hesapta çevrimdışı yazma kuyruğu kalıcı değildir. Misafir kayıtları hesaba aktarılmaz.
- Storage özel parking kovasında kullanıcı kimliği klasörüne kısıtlıdır. 5 MB'a kadar JPEG, PNG ve WebP istemcide küçültülüp EXIF taşımayan yeni JPEG olarak yazılır. Kova sınırı 1 MB, okuma URL'si 10 dakika. Eski veya başarısız yüklemelerden kalan nesneler yönetici temizliği gerektirebilir. Dışa aktarma hesap fotoğraflarının nesne yollarını içerir.
- Misafir kayıtları ve sayaç tarayıcıda kalır. Paylaşılan cihazda tarayıcı verilerini koruyun. GitHub Pages aynı kullanıcı altındaki projelerde aynı origin'i paylaşır. Diğer yayınlara güvenmiyorsanız özel alan adı kullanın. Harici adres aramasını profilden kapatabilirsiniz. Konum paylaşma ve navigasyon harici hizmete seçilen koordinatları iletir.
- `src/rls.test.ts` PGlite, gerçek PostGIS, iki geçici kullanıcı ve örnek Auth/Storage şemalarıyla migration'ı çalıştırır. Canlı Supabase, Google OAuth ve nesne hizmetinin yerini tamamen tutmaz. Kullanıcı verilerine erişmez.

## Yayın, PWA ve maliyet

Boş alpozr/ParkingMapSofia deposunda Settings → Pages → GitHub Actions seçin. İstemci değişkenlerini Repository variables olarak ekleyip main'e gönderin. [İş akışı](.github/workflows/pages.yml) PR'larda doğrulama yapar, main'de test ve derleme başarılı olunca dist yayınlar. Hedef https://alpozr.github.io/ParkingMapSofia/ adresidir. Vite tabanı ve hash rotaları alt dizinde yenilemeyi destekler. Yayın adımları [SETUP_TR.md](SETUP_TR.md) dosyasındadır.

iPhone'da Safari → Paylaş → Ana Ekrana Ekle, Android'de Chrome → Uygulamayı yükle. İlk çevrimiçi açılışta Workbox yaklaşık 8 MB kabuk, harita geometrisi ve yerel veriyi saklar. Güncelleme bildirimiyle yeni sürüm yüklenir. Çevrimdışı yerel arama, harita ve misafir özellikleri kullanılabilir. Dış navigasyon, raster, bulut ve çevrimiçi sorgular bağlantı gerektirir. Sayaç cihazdaki bitiş zamanından hesaplanır. iOS dahil arka planda veya kapalı uygulamada bildirim garantisi yoktur.

Açık GitHub deposu, Pages ve Supabase Free kotaları içinde temel maliyet **0 €/ay** hedeflenir. Harici sağlayıcı, SMTP, özel alan adı veya büyüyen trafik ek maliyet doğurabilir.

## Sorun giderme

- Beyaz ekran veya 404 durumunda Pages kaynağı, Vite base, HTTPS ve son Actions çalışmasını kontrol edin. Eski PWA varsa misafir verilerini dışa aktarıp servis çalışanını yenileyin.
- Harita boşsa Sofya merkezine dönün, filtreleri sıfırlayın, isteğe bağlı rasterı kapatın ve yerel JSON dosyalarının erişimini kontrol edin.
- GPS reddedildiyse tarayıcı site izinlerini kontrol edin veya haritaya dokunun. Masaüstünde konum doğruluğu düşebilir.
- Profil yalnızca misafir gösteriyorsa iki açık değişkeni, sb_publishable_ ön ekini ve son build'i kontrol edin. Giriş döngüsünde callback, sondaki eğik çizgi ve e-posta kotalarını inceleyin.
- PGlite ilk çalıştırmada WASM başlatır. Bellek ve süre kısıtlıysa tarayıcı testlerinden ayrı çalıştırın. Chromium sistem bağımlılıkları için kurulum rehberine bakın.
