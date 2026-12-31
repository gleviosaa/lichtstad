# Lichtstad

Lichtstad, tarayıcıda çalışan, Eindhoven'ın 1:1 ölçekli haritasında geçen, hikâyeli bir açık dünya bulmaca oyunudur. Bu dosya oyunu kendi bilgisayarında çalıştırmak veya haritayı yeniden üretmek isteyen kişi içindir.

## Oyunu başlat

```bash
# Bir kez: bağımlılıkları kur ve derle
npm install
npm run build

# Oyna: http://localhost:5180
npm run play
```

Belirli bir landmark'ta başlamak için adrese `?start=<id>` ekle, örneğin `http://localhost:5180/?start=evoluon`. Bütün kimlikler `src/game/places.ts` içinde.

Oyun, ekran kartı yetişmezse ayrıntıyı kendiliğinden düşürür; görüntü boyutunu en son ve az düşürür, böylece görüntü net kalır. Bu ayar menüde: Akıcılığı koru. Hazır ayarlar Düşük, Orta, Yüksek ve En yüksek; her birini aynı menüde tek tek değiştirebilirsin. Oyunu aynı anda tek sekmede aç; ikinci sekme hızı yarıya indirir.

## Hikâye ve bulmacalar

Şehrin ışığı sönmüştür. Oyuncu, Nel'in telsizdeki yönlendirmesiyle 12 filamanı toplar. Her sandıktan çıkan eşya sonraki bulmacayı açar.

| Sıra | Yer | Bulmaca türü | Sandıktan çıkan |
|---|---|---|---|
| 1 | 18 Septemberplein | Sesle arama | Telsiz |
| 2 | Lichttoren | Tırmanma | Radyo lambası |
| 3 | Klokgebouw | Dalga eşleştirme | Porselen sigorta |
| 4 | De Witte Dame | Işık söndürme panosu | Dolap anahtarı |
| 5 | Eindhoven Centraal | Şifre çözme | Diyapazon |
| 6 | Sint-Catharinakerk | Ezgi tekrarı | Gümüş ayna |
| 7 | TU/e | Işın yansıtma | Pirinç dişli |
| 8 | Genneper Watermolen | Su paylaştırma | Bisiklet dinamosu |
| 9 | Hovenring | Süreli bisiklet turu | Yıldız taşı |
| 10 | Van Gogh-pad | Tek çizgide takımyıldız, yalnız gece | Krom sarısı |
| 11 | Van Abbemuseum | Doğru bakış noktası | Mercek |
| 12 | Karpendonkse Plas | Sudaki yansımadan yol bulma | Boş cam fanus |
| 13 | Evoluon | Gezegen halkaları ve tırmanma | Son kıvılcım, iki sondan biri |

Beş isteğe bağlı usta parkuru daha var. Her biri kalıcı bir yetenek verir, örneğin daha hızlı bisiklet.

### Gizli yerler

Beş gizli yer haritada ve minimapte görünmez. Yaklaşınca kapının arkasından bir ses gelir; ses yaklaştıkça güçlenir. Her birinde eski bir cam fotoğraf vardır, beşi birden son bir ödül açar.

<details>
<summary>Yerlerini göster (oyunu bozar)</summary>

| Yer | Zorluk nereden geliyor |
|---|---|
| Lichttoren'in bodrumu | Karanlık; deneme ampulü 14 saniye yanar |
| Klokgebouw'un arkası | Alttan yükselen karanlık ve saatle açılan kapaklar |
| Dommel'in altı | Labirent ve sahte duvarlar |
| İstasyonun bagaj tüneli | Kapıları tersine çeviren kollar ve başa döndüren kaydırak |
| İnşaat vinci | Yükseklik ve sekiz saniyede bir gelen rüzgâr |

</details>

## Zorluk

Açılış ekranında ve menüde seçilir, oyun sırasında değiştirilebilir.

| Seviye | Basamaklar | Kenar ve ışık ipi | Diğer |
|---|---|---|---|
| Rahat | Dar olanlara geniş tahta serilir | Kenarlar seni tutar, ip hiç bitmez | Asansörler yavaş, süreler uzun |
| Normal | Yalnız en dar olanlarda tahta var | Eller kenarı kendiliğinden yakalar, iki fener arasında üç ip | Asansörler ve süreler biraz rahat |
| Usta | Tahta yok | Kendin tutunursun, ip yok | Rüzgâr sert, asılıyken yorulursun |

## İşler ve cüzdan

Hikâyeden bağımsız dört iş var. Hiçbiri zorunlu değil; kazandığın euroyla Gardırop'tan giysi alırsın. Oyunda gerçek parayla alışveriş yoktur.

| İş | Yer | Ne yaparsın |
|---|---|---|
| Barista | The Happiness Café | Çekirdeği öğüt, kahveyi demle, sütü köpürt ve dök |
| Frietkot ustası | 18 Septemberplein, kırmızı beyaz tente | Patatesi iki kez kızart, tuzla, sosunu ekle |
| Bisiklet tamircisi | 18 Septemberplein, mavi tezgâh | Lastik, zincir, fren ve vites onar |
| Bisikletli kurye | 18 Septemberplein, turuncu raf | Üç paketi gerçek adreslere zamanında ve sarsmadan götür |

- **Vardiya**: üç müşteri. İş yerinde `E` ile başlar, `Esc` ile istediğin an biter; hizmet ettiğin müşterinin parası sende kalır. Özen, hızdan daha çok kazandırır.
- **Seviyeler**: her işte Çırak, Kalfa (15 yıldız) ve Usta (45 yıldız). Seviye yeni siparişler ve biraz daha yüksek ücret açar. Unvanını iş panosundan veya günlükten seçersin; arkadaşların adının altında görür.
- **İş panosu**: 18 Septemberplein'de ve haritanın `I` ile açılan "İşler" sekmesinde ücretler, seviyeler ve yol tarifi.
- **Sıradaki kartı**: ne yapabileceğini tek satırda önerir. `Y` yolu gösterir, `O` kapatır; günlükten tamamen kapanır.

## Araba

Şehirdeki her arabaya binebilirsin, park etmiş ya da yolda duran. Sokakta on üç gövde dolaşır: eski hatchback'ten station'a, lüks sedandan spor coupé'ye. Hepsi oyun için çizildi, gerçek markaların adını veya logosunu taşımaz. `C` ile içeriden, ön camdan bakarsın. Minimap ve büyük harita, hikâyedeki hedefe giden yolu çizer; büyük haritada sağ tıklayınca kendi hedefini koyarsın. İki yan iş var:

- **Posta turu**: `brabantpost` kamyonetinde `X`. Beş paket, süreli; çarpmak paketlere zarar verir.
- **Yolcu taşıma**: başka herhangi bir arabada `X`. Üç yolcu; ücret süreye ve sürüşünün rahatlığına bağlıdır.

El freniyle kaydırmak, hızla giderken başka arabaların dibinden geçmek ve havalanmak puan kazandırır. Üç saniye içinde birbirini izleyen hareketler çarpılır, çarparsan zincir kopar. Kaporta çarptığın yerden göçer; araba çok hasar alırsa motor duman çıkarır ve güçten düşer.

Şehir de arabaya karşılık verir:

- **Çitler**: bitki çitleri yavaşça yarılır ve açılan boşluk kalır; yayalar da oradan geçebilir.
- **Park etmiş arabalar**: itince veya çarpınca kayar, sonra yeni yerinde durur ve yine kullanılabilir.
- **Direkler**: lamba, tabela ve bayrak direkleri düşük hızda arabayı durdurur, 16 km/sa üstünde devrilir.
- **Atlamak**: 25 km/sa üstünde `E` arabayı durdurmaz; fenerci yuvarlanarak iner, araba kendi başına yoluna devam eder.
- **Hız kameraları**: ana yollarda 46 koyu renkli sütun durur. Sınırı 4 km/sa aşınca flaş patlar ve arabanın siyah beyaz fotoğrafı ekrana gelir.
- **Polis**: kısa sürede üç kural çiğnersen (kamera, devrilen direk, yırtılan çit) mavi ışıklı bir devriye peşine düşer. Çok uzaklaşarak ya da gözden kaybolarak atlatırsın. Yanında durursan araba sahibine döner, sen yürürsün; ilerleme kaybolmaz. Rahat seviyede dört, Usta'da iki kural yeter. Bulmaca sırasında polis gelmez.

## Evler ve mobilya

Strijp-S'teki stüdyo baştan senindir. Bergen'deki daireyi ve Lichttoren'in çatı katını gezebilir, kazandığın euroyla boş veya eşyalı alabilirsin. Stadhuisplein yakınındaki mobilya dükkânından aldıkların koliyle eve gelir.

- **Evi düzenle**: evin içinde `E`. Eşyayı tıkla ve sürükle, `Q` ve `R` döndürür, `C` köşeyi değiştirir, `X` kaldırır.
- **Otur, dinlen**: sandalye, koltuk, yatak, gardırop ve pikap `E` ile kullanılır.
- **Fotoğraflar ve buluntular**: fotoğraf modunda çektiklerin ve şehirde bulduğun eşyalar evde sergilenebilir. Fotoğraflar yalnızca bu tarayıcıda saklanır.

## Araçların, telefon ve kıyafetler

- **Telefon** (`O`): harita, işler, taksi, araçlar, kamera, galeri, müzik, notlar ve ayarlar tek yerde.
- **Araçlarım**: on araba modelinden altı tanesine kadar satın al, on iki renkten birine boyat, plakasını kendin yaz. Araban en yakın park yerine çağrılır, bıraktığın yerde kalır, istersen satılır. Sokaktaki arabaları ödünç almak ücretsiz kalır.
- **Bisikletler**: omafiets, yarış, kasalı ve elektrikli. Boyası ücretsizdir.
- **Şehir otobüsü**: gerçek Eindhoven hatları (400–408, 1–24, 114, 317–324 ve bölge hatları) kendi yollarında ve duraklarında gider. Durakta `E` sıradaki otobüsleri gösterir; birini seçersen gelene kadar beklersin. Açık kapıda `E` ile bin (€2). Yolda `E` durak ister, kapı açıkken `E` indirir, `C` görüşü değiştirir, `Enter` ile sıradaki bir durağa atlarsın. Hat haritanın dışına çıkıyorsa haritadaki son durakta biter. Sefer aralıkları oyunun kendisine aittir, gerçek tarife değildir.
- **Kiralık scooter**: yer imlerinin yakınında durur, yanında `E` ile kiralanır. Başlangıç €1, sonra her iki dakikada €1. Sürerken kask kendiliğinden takılır.
- **Kıyafet**: HEMA ve De Bijenkorf'ta mont, üst, alt, ayakkabı, şapka ve çanta denenir. Denemek ücretsizdir.
- **Kafe**: The Happiness Café'de ve fırında masaya otur, menüden seç, garson getirsin.
- **Hâlin**: tokluk, enerji ve keyif yalnızca iyi gelir: daha uzun süzülme, daha hızlı koşu, biraz daha çok kazanç. Menüden kapatılabilir.

## Tren

Eindhoven Centraal ile Eindhoven Strijp-S arasında sarı kapılı Sprinter işler. Açık kapının önünde `E` ile bin; yolculuk yaklaşık iki dakika sürer.

| Tuş | İş |
|---|---|
| `C` | Pencere kenarı veya dışarıdan görünüş |
| `Enter` | Yolu atla, durakta in |
| `E` | Kapılar açıkken in |

Strijp-S peronundan merdivenle Beukenlaan alt geçidine inilir. Şehirden çıkan uzun trenlere binilmez; kapıya yaklaşınca oyun bunu söyler.

### Fener renkleri

Fenerin ve atkının rengini `Esc` menüsündeki Oyun bölümünden seçersin. Kehribar baştan açıktır, diğerleri kazanılır:

| Renk | Nasıl açılır |
|---|---|
| Delft mavisi | Posta turunu bitir |
| Gün batımı | Yolcu vardiyasını bitir |
| Dommel yeşili | Işık ipiyle tek koşuda 10 lambaya tutun |
| Asfalt gümüşü | Arabada tek zincirde 1000 puan topla |
| Gece moru | Beş gizli yeri bul |
| Eski altın | 18 başarım topla |

### Top oynayanlar

Parklarda ve geniş meydanlarda gündüz top oynayan küçük gruplar çıkar. Topa koşarak sürebilir, `E` ile şut çekebilirsin; topu geri verirsen seni de oyuna alırlar.

### Başarımlar

Günlüğün (`J`) altında 32 başarım durur: hikâye, keşif, hareket ve direksiyon. Hikâyeyi etkilemezler, ilerlemeleri kayıtla birlikte saklanır.

## Işık ve görüntü

Menüde görüntü ayarı Düşük, Orta, Yüksek veya En yüksek seçilir. İnce yüzey dokusu, vitrinlerin kaldırıma düşen ışığı, sürüklenen sis, cam yansımaları ve kapı önü eşyaları bu ayara bağlıdır; Düşük ayarda kapalıdır. **Renk karakteri** Doğal, Sıcak veya Soğuk olabilir.

Fotoğraf modunda, dışarıdayken **Işın izleme (yavaş)** açılabilir. Yumuşak gölge, yansıma ve duvarlardan seken ışık yazılımla hesaplanır, kamera durunca birkaç saniyede birikir. Resim kaydederken `Esc` vazgeçer. Telefonda ve Düşük, Orta ayarlarda görünmez.

## Tuşlar

Aynı liste oyunda da var: `Esc`, sonra **Hareketler ve tuşlar**.

| Tuş | İş |
|---|---|
| `W A S D`, fare, `Shift` | Yürü, bak, koş |
| `Space` | Zıpla; havada tekrar bas: süzül, bir daha bas (ya da `C`): kanadı kapat ve düş; duvarın yanında: duvardan sıçra; kenarda asılıyken: yukarı çık |
| `Q` | Düşerken: ışık ipiyle son sağlam yere dön. Şehirde: ipi sokak lambasına at, lambadan lambaya uç |
| `B`, `F` | Bisiklete bin veya in, zili çal |
| `E` | Konuş, eşyayı yerine tak, bulmacaya geç, sandığı aç, arabaya bin |
| `C`, `R` | Yuvarlan, kenardan sark veya bırak; son fenere dön |
| `J`, `Enter` | Günlük ve çanta, konuşmayı geç. Çantadaki eşyaya tıkla: eline al, döndür |
| `M`, `Z` | Büyük harita, minimap yakınlığı |
| `I` | Haritada işler |
| `O` | Telefon |
| `Y`, `⌫` | Sıradaki öneriyi göster, kapat |
| `V` | Hareketler: selam ver, alkışla, dans et, otur, işaret et (fare ya da `1`–`5`) |
| `Enter` | Arkadaş odasına yaz (konuşma açıkken konuşmayı geçer). `↑` `↓` hazır mesajlar |
| `Boşluk`, `A D`, `1`–`4`, `Esc` | Vardiyada: işi yap, ayarla, seç, bırak. Kurye turunu `X` bırakır |
| `K` | Bir tırmanışta dört kez düşünce çıkan kolaylaştırma önerisini kabul et |
| `P` | Fotoğraf modu: dünya durur, kamera serbest kalır. `Space` 4K resmi İndirilenler klasörüne kaydeder |
| `H`, `Tab` | Arayüz: tam, sade, kapalı. Sade görünümde `Tab` her şeyi kısaca gösterir |
| `Esc` | Menü: zorluk, görüntü, kamera, ses, hava, dil, yazı boyutu, saat |

Arabada:

| Tuş | İş |
|---|---|
| `W A S D`, `Space` | Sür, el freni |
| `F`, `C`, `R` | Korna, görüş (yakın, uzak, sürücü gözü), radyo |
| `X`, `E` | Yan işi başlat veya bırak, arabadan in (hızla giderken atla) |

Test sürümü kısayolları:

| Tuş | İş |
|---|---|
| `L` | 16 landmark'ın listesi |
| `T`, `G` | Sıradaki hedefe ışınlan, gereken eşyayı al |
| `N` | Bulmacanın sonraki fenerine git |
| `U` | Sıradaki gizli yerin kapısına ışınlan |
| `[` ve `]` | Saati bir saat geri veya ileri al |

## Geliştirme

- **`npm run dev`**: 5199 portunda canlı geliştirme sunucusu.
- **`npm run typecheck`**: TypeScript denetimi.
- **`tools/shot.mjs`**: arayüzsüz sahne fotoğrafı.
- **`tools/ui-shot.mjs`**: gerçek sayfayı tuşlarla oynatıp fotoğraf çeker.
- **`tools/perf.mjs`**: hazır ayarların gerçek kare sürelerini ölçer, örneğin `node tools/perf.mjs low,high plein 6 1600 900`.
- **`tools/check-courses.mjs`**: tırmanışları her seviyede kendi kendine oynayan deneme oyuncusu, örneğin `node tools/check-courses.mjs klok,mill easy,normal,hard`.
- **`tools/check-story.mjs`**: hikâye sırasını, eşyaları, kaydı ve iki sonu gerçek sayfada denetler; bulmacaları çözmez, çözülmüş sayar. `PORT=5180 END=all node tools/check-story.mjs`
- **`tools/check-street.mjs`**: 32 sokak parkurunu bulundukları yere kurup normal tuşlarla sandığa kadar oynar, örneğin `node tools/check-street.mjs rush,ice easy,normal,hard`.
- **`tools/check-puzzles.mjs`**: telefonlar için harita sayfasındaki 32 bulmacayı oyuncunun dokunuşlarıyla sonuna kadar oynar; çözülemeyen ya da birden çok cevabı olan mantık bulmacası varsa hata verir. `node tools/check-puzzles.mjs`
- **`tools/check-dutch.mjs`**: Hollandacası olmayan metinleri listeler. Kaynakta her metin yan yana (Türkçe, İngilizce) yazılır; Hollandacası İngilizcesine göre `src/ui/dutch.ts` içindedir. Yeni metin ekleyince çalıştır: `node tools/check-dutch.mjs`
- **`tools/render-music.mjs`**: `src/core/songs.ts` içindeki müzikleri oyunu açmadan ses dosyasına yazar ve ses düzeylerini listeler, örneğin `node tools/render-music.mjs gallop,neon`. Hangi bulmacada hangi müziğin çalacağı aynı dosyanın sonundadır; ne zaman ve ne kadar güçlü çalacağına `src/core/conductor.ts` karar verir.
- **`tools/check-work.mjs`**: cüzdanı ve vardiyaları tarayıcısız dener: eski kayıt bir kez taşınır, hiçbir ödül iki kez ödenmez, her sipariş bitirilebilir. `node tools/check-work.mjs`
- **`tools/check-roads.mjs`**: trafiğin kullandığı bütün şeritleri oyuncunun arabası boyutunda sürer; takılan, düşen ya da trafikten farklı yükseklikte kalan yerleri listeler. Geliştirme sunucusu açık olmalı. Bütün şehir iki yarıya bölünüp yan yana çalıştırılabilir: `SHARD=0/2 OUT=/tmp/a PARTS=40 node tools/check-roads.mjs` ve `SHARD=1/2 OUT=/tmp/b PARTS=40 node tools/check-roads.mjs`

```text
src/
├── core/      # ses, girdi, gürültü fonksiyonları
├── game/      # oyuncu, fizik, kamera, hikâye, bulmacalar, trafik, insanlar
├── render/    # gölge, bulut, yansıma, ışık ve renk hattı
├── ui/        # menü, minimap, harita, metinler
└── world/     # arazi, binalar, ağaçlar, araçlar, landmark'lar
tools/geo/     # açık veriden harita üretimi
public/world/  # üretilmiş harita dosyaları
```

Haritayı yeniden üretmek için `tools/geo/fetch.mjs` ile indirilen `.cache/geo/` verisi gerekir. OpenStreetMap yol verisini `fetch.mjs` indirmez: onu Overpass'tan alıp `.cache/geo/osm/r0.json`–`r3.json` olarak koy. Sırayla:

```bash
node --max-old-space-size=8000 tools/geo/ground.mjs
node --max-old-space-size=8000 tools/geo/buildings.mjs
node --max-old-space-size=8000 tools/geo/objects.mjs
node tools/geo/roads.mjs

# Onarımlar: demiryolu setini ve istinat duvarlarını yükseklik haritasına geri koyar
node tools/geo/under.mjs
node tools/geo/patch.mjs
node tools/geo/ring.mjs
cp public/world/height.bin .cache/geo/height-before-bank.bin
node tools/geo/bank.mjs . public/world/height.bin public/world/bank.json
node tools/geo/ledge.mjs
# köprüler, geçitler ve şeritler: önce şerit listesi (sunucu açıkken), sonra onarım
LANES=.cache/geo/lanes.txt node tools/check-roads.mjs
node tools/geo/decks.mjs
```

`bank.mjs` her zaman `height-before-bank.bin` dosyasından başlar. `cp` satırını yalnızca `ground.mjs` yeni bir yükseklik haritası yazdıktan sonra çalıştır; yoksa set iki kez eklenir.

`decks.mjs` de her zaman ilk çalıştırmada sakladığı asıl dosyalardan başlar (`.cache/geo/o-before-decks/` ve `.cache/geo/before-decks-*`). Haritayı baştan ürettiysen önce bunları sil; yoksa onarım eski haritaya uygulanır.

### Batı şeridi ve Eindhoven Airport

Harita x −8192…4096 arasındadır; −4096'nın batısındaki 4 km'lik şerit ayrı üretilir ve sonunda şehirle birleştirilir. `MAP=west` şeridi, `MAP=wide` iki parçayı birden seçer; ara dosyalar `.cache/geo-west/` ve `.cache/geo-wide/` içinde durur.

```bash
MAP=west node tools/geo/ground.mjs     # sonra aynı şekilde patch, buildings, objects, under
MAP=wide node tools/geo/roads.mjs
cp .cache/geo-west/out/height.bin .cache/geo-west/height-before-flat.bin
MAP=west node tools/geo/flat.mjs . .cache/geo-west/out/height.bin
MAP=west node tools/geo/ledge.mjs
MAP=west node tools/geo/apron.mjs      # apron ve yeni terminalin zemini
MAP=wide node tools/geo/roads.mjs      # pist ve taksi yolu çizgileri (airfield.mjs)
node tools/geo/neckerspoel.mjs         # otobüs garından köprüye çıkan rampa
node tools/geo/merge.mjs               # şehir + şerit -> public/world
LANES=.cache/geo-west/lanes-world.txt node tools/check-roads.mjs   # geliştirme sunucusu açıkken
MAP=west node tools/geo/decks.mjs && node tools/geo/merge.mjs
node tools/geo/airfield.mjs            # src/world/airfield-data.ts
node tools/geo/quays.mjs               # kanal duvarları (public/world/quays.json)
node tools/geo/abut.mjs                # köprü ayağı duvarları yolun altında kalır (public/world/o)
node tools/geo/banks.mjs               # istinat duvarları düz, önlerindeki yol düz (height.bin); lids.mjs'ten önce
node tools/geo/dents.mjs               # yoldaki tek tük çukur ve tümsekler
node tools/geo/lids.mjs                # tünel üstünden geçen sokaklar, köprü ucu çukurları (public/world/lids.json)
node tools/geo/buslines.mjs            # otobüs hatları ve durak direkleri; yol numaraları değiştiği için her merge.mjs'ten sonra
```

Heykeller ayrı üretilir: `node tools/build-statues.mjs`, oyundaki insan modellerinden Anton Philips, Jan van Hooff ve Frits Philips'in bronz figürlerini çıkarır (`public/world/statues.bin`). Klokgebouw'un kule başı ve saatleri `src/world/klok.ts` içindedir.

`merge.mjs` şehrin dosyalarını ilk çalıştırmada `.cache/geo/city-world/` içine kopyalar ve hep oradan okur. `buslines.mjs`, Overpass'tan alınan otobüs hatlarını (`type=route`, `route=bus` ilişkileri, üyeleri ve durak noktaları) `.cache/geo/osm/bus.json` içinde bekler.

## Kaynaklar ve lisanslar

| Kaynak | Kullanım | Lisans |
|---|---|---|
| © 3DBAG by tudelft3d and 3DGI | Bina biçimleri | CC BY 4.0 |
| Beeldmateriaal Nederland, PDOK üzerinden | Renkler | CC BY 4.0 |
| © OpenStreetMap katkıcıları | Şeritler, yönler, geçitler, duraklar, otobüs hatları (`public/world/bus.json`), peronlar | ODbL 1.0 |
| AHN, PDOK üzerinden | Arazi yüksekliği | CC0 |
| BGT, PDOK üzerinden | Yol, su ve bitki alanları | CC0 1.0 (PDOK API kaydına göre) |
| Gemeente Eindhoven, "Bomen" | Ağaç yerleri ve türleri | Kamu malı |
| MakeHuman | İnsan modellerinin temeli | CC0 |
| Quaternius animasyon kütüphanesi | Karakter hareketleri | CC0 1.0, metni `tools/src-assets/LICENSE` |
| 100STYLE (Mason, Starke, Komura) | Kaydedilmiş yürüyüşler ve ayakta duruş, oyuna uyarlandı | CC BY 4.0 |

Diğer modeller, dokular ve sesler kodla üretilir. Yazılım paketleri dahil tam liste: [docs/ATTRIBUTION.md](docs/ATTRIBUTION.md).

*Durum: 2026-12-29 | 13 adımlık hikâye, 5 usta parkuru, 5 gizli yer, iki son, sürülebilen arabalar, 2 yan iş ve iki istasyon arasında tren*

## Night Shift and neighbourhood stories

Start **Night Shift** from the title, or open **M** and select a shop in the Night shift tab. Use **Route** for guidance or **Travel nearby** to go straight to the street. On foot, press **E** to enter, walk to the counter and talk, then try the recorder on your right. Use the numbered choices or click. **Esc** leaves a conversation. Return through the double doors or choose your next stop on the map. Visit the six shops in any order. Your recordings and ending are saved separately from the main quest in the same browser save.

Talk to passers-by or open **J** to take an errand. **E** collects and delivers each item on foot at street level. Try approaching the ginger cat at 18 Septemberplein or calling to birds. The journal keeps your field notes. Outside, **Esc → Find a parked car** locates a nearby parked vehicle when one is available. Use **E** to get in, **C** to change views and **Space** to brake.

The searchable city directory uses a local OpenStreetMap snapshot. See [data credits and limitations](docs/ATTRIBUTION.md).

## Playing together

On a Mac with dependencies installed, double-click **Multiplayer-Lichtstad.command** on the host. Keep its Terminal window open and share the **Network** URL with players on the same trusted Wi-Fi. Only the host needs the project. For a local-only game, use **Play-Lichtstad.command** on port 5273. Each browser stores progress separately for each address and port.

Use Node.js with the project's npm dependencies installed. On one computer run `npm run build` then `npm run coop`. On a trusted LAN open the same **Network** URL printed by Vite on each computer, including port 5272. In **Play with friends** enter different nicknames and the same room code (4–32 ASCII letters, numbers or hyphens), or choose **Make a room** and send the invitation link, then **Enter the game**. Everybody picks a face, hair, body and outfit under **Your character**, on the title screen, in the menu or on the phone. Press **L** and pick **18 Septemberplein** to meet. Use **Esc → Play with friends** to see who is there or leave. Room members see each other walk, climb, glide, ride and drive, with their names and the clothes they wear. Up to six players can explore together. Quest progress, weather, traffic, NPCs and inventory remain local.

**On the phone (`O`) under Friends** you see who is in the room and how far away they are. *Go to them* puts you beside them, *Show the way* lets the route follow them, *Invite home* works while you are in a home of your own (they see your furniture, never your photos), and *Mute* hides their messages. Friends are also on the minimap and the map as a dot with their first letter. `E` beside a friend's car that stands still gets you in, `C` looks out of the window or from outside. An invitation is answered with `Y` or `⌫`.

**Games** work alone and in a room, and are listed on the phone (`O`) under Games:

- *Chess and draughts* at the concrete tables near seven landmarks, or at the chess table you can buy for your home. Sit down with `E`, choose a game, then play Sanne, Joris or Hans (three strengths) or ask a friend in the room. Draughts follows the Dutch rules: 10 × 10, taking is compulsory and the way that takes most goes first. Both sides check every move. `node_modules/.bin/tsx tools/check-boards.ts` compares the move generators with published counts.
- *Basketball* at four hoops: sixty seconds, `E` raises the ball, `E` again lets go. The room sees your score.
- *Light hunt*: twenty lights round 18 Septemberplein, five minutes, the same places for everybody. The last minute shows the rest on the map.

The tables and hoops are additions of the game, not real street furniture.

Everything goes over one WebSocket (`tools/rooms.mjs`, `tools/socket.mjs`, no extra packages). The server checks every message, limits their size and number, and forgets a player whose connection has been silent for 12 seconds. When the connection breaks the game goes on alone and joins the room again by itself. Test the endpoint with `node tools/check-friends.mjs http://localhost:5272`.

For a two-player browser check, run `npm run build` then `node tools/check-multiplayer.mjs`. Open the printed test URL in a WebGL2 browser and keep it in front until PASS or FAIL appears. The check runs two game frames on port 5274, joins a test room, checks both avatars and scarves, walks one player and leaves the room.

This is a small trusted-group preview. A room code is not an account or access control. Static hosting alone cannot run the room server. For remote networks use a shared private network or an appropriately secured server. Never expose the development server publicly.

## Street life and outfits

Open **J → Wardrobe** to check your balance and change owned coats. At HEMA and De Bijenkorf talk to the clerk for fittings. Earn in-game euros from tape recovery, deliveries, wildlife encounters, circuits, and main quest milestones. Approach benches, sculpture, bike racks, service boxes or streetlights on foot and press **E** when prompted.

## Street courses

Thirty-two street courses stand beside real places in the city. Each is played with the character: light the first lamp, climb, and open the chest at the top. No two work the same way: hop over the roofs of buses that keep changing bays, cross on lids lifted by steam, run along a match that burns behind you, lean to steer a robot, ride a carousel of radio valves to its roof, catch platforms that only a moving spotlight shows. Together with the large puzzles that makes 55.

The keys are the usual ones: walk, `Space` to jump and grab a ledge, `Q` for the rope of light, `E` for valves, crates and the chest, `R` to go back to the last lamp. Touch works the same with the buttons on the screen. The phone (`O`) lists the courses under Puzzles and shows the way, and the turquoise pieces on the map are the ones still waiting. The first time you open a chest earns a few euros. Lit lamps are remembered.

A course is built when you come within 320 metres (200 on a phone) and taken down again when you are far away, so the city needs no more memory for them. They live in `src/game/courses/`. `node tools/check-street.mjs all normal` climbs every one of them with the ordinary controls; a second argument picks the levels.

The light map page (`?mode=map`) for phones that cannot open the 3D city keeps its own 32 panel puzzles. `node tools/check-puzzles.mjs` plays those, and `node tools/check-flights.mjs` checks its Night flight routes.

### Moths and Night flights

Open **Phone → Puzzles → Moths** to see your collection. Each of the 32 street courses unlocks a different city moth. Moths from an older save stay yours. Tap an unlocked moth to bring it along outdoors, or tap again to let it rest. Progress stays in this browser’s game save.

Every day three courses go dark again and are marked in violet. Pick one in the album for directions, light its lamps and climb to the chest once more, at any hour. That unlocks 32 Moon variants. When a course comes round on another day, finish it again to add a gold spot to each wing, up to three. The three change at local midnight. Every course appears within 11 days and missing a day costs nothing.

## Notice boards

Eight wooden notice boards carry a side quest each, and no two are played the same way: find a cat by its meow, dig where a shadow ends at two o'clock, take three postcards, follow a man without being noticed, count things in the city for a child's homework, balance six pie boxes on your head, pace out a map drawn on a napkin, race a bottle down the Dommel. Read the note with `E` and take it on, or give it up at any time. The boards are on the map as small sheets of paper and on the phone (`O`) under Puzzles, Notice boards.

## Taxi

Open the phone (`O`), Taxi, and choose a place, your home or any point on the map. The car drives to your street through the traffic and waits. Get in with `E` and you ride in the back seat; `C` looks from outside, `E` asks the driver to stop, `Enter` skips the rest. The price depends on the distance. With too little money the driver takes you for free.

## Goals of the day

Three small goals every day, in the phone (`O`) under Today: finish a shift, photograph today's subject, go somewhere new. Each pays €10, all three together another €15. There is no streak: a day you skip costs nothing.

## Events of the year

The calendar of your own computer opens an event. The first one is **New Year on the Markt**, from 20 December to 3 January: a tree with lights, stalls, strings of lamps and a clock that counts down. Choose **Try it now** under **Events of the year** in the menu (`Esc`) to see it on any other day, or put it away there.

- **Gifts.** Twelve wrapped boxes lie in the streets around the square. A line on the screen says how far the nearest one is, and it can be heard when you are close. Each is worth €3, all twelve €25 more and a crate of fireworks that you can light whenever you like.
- **Midnight.** Press `E` at the clock for the last twenty seconds of the year and a minute of fireworks. On 31 December it starts by itself at the real midnight, unless you are busy with a puzzle, a job or a conversation.
- An oliebol or a hot chocolate costs €2.

The stalls and the tree are imagined, not a copy of a real market. More events go in `FEASTS` in `src/game/season.ts`.

## Bug reports

A player presses **K**, or chooses **Report a bug** in the menu (`Esc`) or under **…** on a phone. The game takes a picture of the screen as it is, the player writes a message and sees the picture before sending it, and may leave it out. The report also carries the place, what the player was doing, the browser and the build. The IP address is not kept, and room codes in the page address are left out.

Reports go to the Worker (`cloudflare/reports.mjs`) and are kept for 180 days in a private store. They can only be read on `/reports`, which opens with a private key after the `#` of its link. There the owner decides: **Yes, fix it**, **No**, or **Mark as fixed**. Only reports with the state `fix` may be worked on. What a player wrote is a description of a fault, never an instruction to whoever fixes it.

A game served from your own computer passes its reports on to the public site (`tools/report-relay.mjs`).

## Playing on a phone

Start **Multiplayer-Lichtstad.command** on a Mac with the dependencies installed, or run `npm run build` and `npm run coop`. Keep the host awake on the same trusted Wi-Fi. Open the **Network** URL in a WebGL2-capable phone browser. Landscape gives the widest view. Touch controls appear automatically, and adding `?touch=1` forces them on. Use `?touch=0` for keyboard controls. Phone mode starts at a lower texture resolution, with a 30 fps target and low graphics by default.

- Move with the left stick. Push it to the edge to sprint. Swipe the view with another finger to turn.
- Tap **Use** for the action shown, **Jump** again in midair to glide, or **Bike** to ride. In cars the stick steers and accelerates. Hold **Brake** to stop.
- Tap the map icon to search for shops or set a route. Drag the map or pinch to zoom. Tap or drag puzzle controls and hold for reverse actions.
- For multiplayer, set distinct nicknames and the same room code under **Play with friends**. Tap **… → Meet at square** to regroup. Saves stay in the current browser and address.

The browser check in `tools/check-multiplayer.mjs` joins a desktop player and a touch player, checks simultaneous movement and camera input, jumping, the map and journal, and rotates the phone layout to portrait. It uses simulated pointer events and does not measure phone hardware performance.

Phones load the bag's pictures from `public/items/`. After changing `src/game/items.ts`, serve a build and run `node tools/bake-icons.mjs http://localhost:5290`. When loading is cut off twice, the page says at which step and offers the puzzle map (`src/core/boot-log.ts`).
