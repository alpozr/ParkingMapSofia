# ParkingMap Sofia kurulum rehberi

## 1. Misafir modunda çalıştırma

1. Node.js 24 ve Git kurun. ZIP indirdiyseniz açın. Terminali `package.json` içeren klasörde açın.
2. Aşağıdaki komutları sırayla çalıştırın.

```sh
npm ci
npm run dev
```

3. Terminaldeki `http://localhost:5173/parking-map-sofia/` adresine gidin. Port doluysa Vite'ın yazdığı portu kullanın. HTML dosyasına çift tıklamak yeterli değildir.
4. GPS isteğe bağlıdır. Haritaya dokunarak merkezi değiştirin. Sağ alttaki mavi düğmeyle bu koordinatları düzenleyip kişisel nokta kaydedin. Telefonda yakın park panelinin üst çizgisine dokunarak listeyi büyütün.
5. Yer adını yazın ve yerel listeden seçin. Kapı numaralı adreslerde büyüteç veya Enter çevrimiçi sorgu başlatır. Profil üzerinden bu isteği kapatabilirsiniz. Misafir kayıtlarını tarayıcı verilerini silmeden önce dışa aktarın.

## 2. Kontrol

Geliştirme sunucusunu Ctrl+C ile kapatın.

```sh
npx playwright install chromium
npm test
npm run build
npm run e2e
npm run preview
```

Linux'ta Chromium sistem paketleri eksikse `npx playwright install --with-deps chromium` kullanın. Kurulu Chromium için Linux örneği `CHROMIUM=/usr/bin/chromium npm run e2e`. PWA denemesi için önizleme adresinde ilk yüklemenin bitmesini bekleyip yeniden açın.

## 3. İsteğe bağlı Supabase

1. [Supabase](https://supabase.com/dashboard) üzerinde ayrı bir ücretsiz proje açın. Mevcut uygulamanın projesini kullanmayın. Kota doluysa ücretli plana geçmeden misafir modunda devam edin.
2. SQL Editor'da yeni sorgu açın. `supabase/migrations/202612110001_init.sql` içeriğini yeni, boş projede **bir kez** çalıştırın. `private_maps` ve `parking_spots` tablolarında RLS etkin, Storage içindeki `parking` kovası özel olmalı.
3. Project Settings → API Keys bölümünden `sb_publishable_` ile başlayan anahtarı, Connect bölümünden proje URL'sini alın. `.env.example` dosyasını `.env.local` adıyla kopyalayın. İlk iki değişkeni doldurun. Vite'ı yeniden başlatın. Hiçbir gizli anahtarı bu dosyaya koymayın.
4. Authentication → URL Configuration altında Site URL olarak `https://alpozr.github.io/parking-map-sofia/` kullanın. Redirect URLs listesine aynı adresi ve `http://localhost:5173/parking-map-sofia/` ekleyin. Önizleme ile giriş gerekiyorsa `http://127.0.0.1:4173/parking-map-sofia/` adresini de ekleyin.
5. Authentication → Providers bölümünde Email sağlayıcısını etkinleştirin. Profil ekranından giriş bağlantısı gönderin, aynı tarayıcıda açın. Varsayılan e-posta servisi alıcı ve gönderim kısıtları uygulayabilir. Genel kullanıma açarken kendi SMTP sağlayıcınızın kotasını inceleyin.
6. İki test hesabıyla ayrı tarayıcılarda giriş yapın. Birinde özel kayıt ve fotoğraf oluşturun, diğerinde görünmediğini kontrol edin. İlk hesapla ikinci cihazda sayfayı yenileyin. SQL politikaları için otomatik testler yalnızca geçici yerel PostgreSQL kullanır.

## 4. Google ile giriş

1. [Google Cloud Console](https://console.cloud.google.com/) üzerinde ayrı proje seçin. Google Auth Platform altında marka, destek e-postası ve hedef kitleyi ayarlayın. Test modunda test hesaplarını ekleyin.
2. Clients → Create Client → Web application seçin. JavaScript origins alanına `https://alpozr.github.io` ve `http://localhost:5173` girin.
3. Supabase Google sağlayıcısının gösterdiği callback adresini Google'da Authorized redirect URIs listesine aynen ekleyin. Biçimi `https://<proje-ref>.supabase.co/auth/v1/callback` olur. Bu adımda Pages adresi kullanılmaz.
4. Client ID ve Client Secret değerlerini yalnızca Supabase Authentication → Providers → Google alanlarına yapıştırın. Sağlayıcıyı etkinleştirip kaydedin. Haritalar API'si gerekmez.
5. Profil → Google ile deneyin. Genel kullanımdan önce Google hedef kitle ve doğrulama gerekliliklerini tamamlayın.

## 5. Bağımsız GitHub Pages yayını

1. [Yeni depo](https://github.com/new) ekranında sahibi **alpozr**, adı **parking-map-sofia**, görünürlüğü **Public** olan boş bir depo oluşturun. README, lisans ve gitignore eklemeyin.
2. Depoda Settings → Pages → Build and deployment → Source → **GitHub Actions** seçin. Bu seçenek ilk commit'ten sonra görünürse seçip Actions ekranından iş akışını yeniden çalıştırın.
3. Bulut kullanacaksanız Settings → Secrets and variables → Actions → Variables alanına `VITE_SUPABASE_URL` ve `VITE_SUPABASE_PUBLISHABLE_KEY` ekleyin. İsteğe bağlı sağlayıcı adreslerini de buradan tanımlayabilirsiniz. Tüm VITE değişkenleri herkese açıktır.
4. ZIP ile başlıyorsanız aşağıdaki ilk bloğu çalıştırın. Hazır Git deposunda bu bloğu atlayın.

```sh
git init -b main
git add .
git commit -m "ParkingMap Sofia"
```

5. `git remote -v` ile hedefi kontrol edin. Origin yoksa ekleyip gönderin. Başka bir projeye ait origin görürseniz klasörü kontrol edin.

```sh
git remote add origin https://github.com/alpozr/parking-map-sofia.git
git push -u origin main
```

6. Actions → ParkingMap Pages altında verify ve deploy adımları başarılı olduğunda [yayın adresini](https://alpozr.github.io/parking-map-sofia/) açın. Profil sayfasında yenileme yapın. Değişkenleri sonradan eklediyseniz yeni build başlatın.

## 6. Telefona ekleme

iPhone'da Safari paylaşım menüsünden Ana Ekrana Ekle'yi seçin. Android'de Chrome menüsünden Uygulamayı yükle veya Ana ekrana ekle'yi seçin. Sayaç için bildirim iznini yalnızca isterseniz verin. Arka planda güvenilir hatırlatma gerekiyorsa cihazın alarmını da kurun.
