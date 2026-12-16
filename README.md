# Mimar Sinan Camileri – Eğim Duyarlı Erişilebilirlik WebGIS

Tarihi Yarımada'daki seçili sekiz Mimar Sinan camisine toplu taşıma duraklarından yürüyerek erişimin, sokak eğimini hesaba katarak incelendiği CBS projesinin web haritası.

**Canlı harita:** https://bercin21.github.io/sinan-camileri-webgis/

İstanbul Teknik Üniversitesi · Geomatik Mühendisliği · CBS Projesi, 2026

## Proje

**Tarihi Yarımada'daki Seçili Mimar Sinan Camilerinin Eğim Duyarlı Yürüme ve Toplu Taşıma Erişilebilirliği Analizi ile Ziyaret Rotası Önerisi**

| Grup | Çalışma |
|---|---|
| 1. grup | Veri tabanı ve sistem mimarisi (PostgreSQL/PostGIS, pgRouting) |
| 2. grup | Eğimli ve eğimsiz yaya ağı, 5/10/15 dk izokronlar |
| 3. grup | Erişilebilirlik skoru, 8×8 süre matrisi, ziyaret rotası |
| 4. grup | Doğruluk analizi, WebGIS (GeoServer + Leaflet) |

Ekip: Talha Bulut, Ebrar Köç, Esranur Adıyaman, Ezgi Karabulut, Sefure Babaoğlu, Feyza Berçin, Nuriye Eda Şener, Fatma Zülal Kanal

## Haritada neler var

- **Camiler sekmesi:** sekiz cami için en yakın duraktan eğimli ve eğimsiz yürüme süresi, erişilebilirlik skoru, eğim kaybı ve sıra
- **Rota sekmesi:** eğimli ağda en kısa açık uçlu ziyaret rotası (154,0 dk, 11,7 km), kapalı tur ve eğimsiz rota karşılaştırması
- **Süre matrisi:** camiler arası 8×8 eğimli ve eğimsiz yürüme süreleri
- **Doğruluk:** 24 durak–cami rotasında model süreleri ile Google Haritalar yaya süreleri; ME, MAE, RMSE
- **Katmanlar:** Fatih sınırı, eğim haritası, eğim sınıflı yaya ağı, izokronlar, 493 durak, rotalar

## Yöntem

- Yürüme hızı: Tobler (1993), V = 6·exp(−3,5·|S + 0,05|) km/sa, S yönlü eğim (±%30 ile sınırlı)
- Eğimsiz karşılaştırma: S = 0 → 5,04 km/sa
- En kısa süre: Dijkstra; ziyaret rotası: 8! sıranın tamamı taranarak
- Koordinat sistemi: veriler EPSG:5254 (TUREF/TM30), web için EPSG:4326, görüntüleme EPSG:3857

## Doğruluk analizi (özet)

| Karşılaştırma | n | ME (dk) | MAE (dk) | RMSE (dk) |
|---|---|---|---|---|
| Eğimli model – Google | 24 | −2,20 | 2,23 | 4,21 |
| Eğimsiz model – Google | 24 | −3,51 | 3,51 | 5,01 |
| Eğimli model – Google, güzergâhı uyumlu rotalar | 20 | −1,11 | 1,13 | 1,42 |
| Eğimsiz model – Google, güzergâhı uyumlu rotalar | 20 | −2,50 | 2,50 | 2,95 |

Google süreleri tahmindir; saha ölçümü ayrıca planlanmıştır.

## Çalıştırma

**Web sürümü:** `index.html` herhangi bir statik sunucudan açılır (GitHub Pages bu depoyu doğrudan yayımlar).

**GeoServer ile:** GeoServer 2.27 (Java 17) çalışırken:

```bash
GS_USER=admin GS_PASS='<şifre>' bash geoserver/geoserver_kur.sh
```

Betik `sinan` çalışma alanını, GeoPackage ve GeoTIFF depolarını, 10 katmanı ve SLD stillerini oluşturur, web dosyalarını GeoServer'a yükler ve WMS/WFS testlerini yapar. Uygulama `http://localhost:8080/geoserver/www/sinan/index.html` adresinden açılır ve katmanları WMS olarak da ekler.

## Dosyalar

```
index.html, css/, js/        Leaflet uygulaması
data/                        katmanların web kopyası (EPSG:4326)
vendor/leaflet/              Leaflet 1.9.4
geoserver/                   GeoServer kurulum betiği, SLD stilleri, GeoPackage ve eğim rasteri
```

## Veri kaynakları ve lisanslar

- Yol ağı, duraklar, camiler, ilçe sınırı: © OpenStreetMap katkıcıları, [ODbL 1.0](https://www.openstreetmap.org/copyright)
- Yükseklik: Copernicus DEM GLO-30, © DLR e.V. 2010–2014 ve © Airbus Defence and Space GmbH 2014–2018, ESA Copernicus programı
- Referans süreler: Google Haritalar yaya yol tarifi (yalnızca karşılaştırma tablosunda; haritada katman olarak yayımlanmaz)
- Leaflet: BSD-2-Clause

## Kaynaklar

- Tobler, W. (1993). Three presentations on geographical analysis and modeling. NCGIA Technical Report 93-1.
- Higgins, C. D. (2021). Hiking with Tobler. *Findings*. https://doi.org/10.32866/001c.28107
- Campbell, M. J., Dennison, P. E., & Thompson, M. P. (2022). *Computers, Environment and Urban Systems*, 97, 101866. https://doi.org/10.1016/j.compenvurbsys.2022.101866
