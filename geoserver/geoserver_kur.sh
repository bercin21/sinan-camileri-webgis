#!/bin/bash
# 4. Grup – GeoServer yapılandırma ve test betiği (yalnızca curl; macOS ve Linux)
# 1.–3. grubun çıktılarını GeoServer'da yayımlar:
#   veri/grup4_webgis.gpkg  (EPSG:5254; 2. grubun ağı/izokronları/durakları, 3. grubun rotası, camiler, 4. grubun doğrulama rotaları)
#   veri/egim_yuzde_fatih.tif (2. grubun eğim rasteri)
#   İsteğe bağlı: 1. grubun PostGIS veri tabanı (sinan şeması) – PG_PASS ortam değişkeni verilirse
# Şifreler koda yazılmaz: GS_USER / GS_PASS (GeoServer), PG_USER / PG_PASS / PG_DB (PostGIS) ortam değişkenleri.
# GS_PASS verilmezse yalnızca yerel ilk kurulumun varsayılan hesabı denenir; sunum sonrası değiştirin.
set -u
export no_proxy="localhost,127.0.0.1,::1${no_proxy:+,$no_proxy}"; export NO_PROXY="$no_proxy"
GSD="$(cd "$(dirname "$0")" && pwd)"
KOK="$(cd "$GSD/.." && pwd)"
GS_URL="${GS_URL:-http://localhost:8080/geoserver}"
GS_USER="${GS_USER:-admin}"
GS_PASS="${GS_PASS:-geoserver}"
WS="sinan"; DS="grup4"
GPKG="$GSD/grup4_webgis.gpkg"; [ -f "$GPKG" ] || GPKG="$GSD/veri/grup4_webgis.gpkg"
TIF="$GSD/egim_yuzde_fatih.tif"; [ -f "$TIF" ] || TIF="$GSD/veri/egim_yuzde_fatih.tif"
WEB="$KOK/06_Leaflet_WebGIS"; [ -d "$WEB" ] || WEB="$KOK"
RAPOR="$GSD/test_raporu.txt"
REST="$GS_URL/rest"
TMP="${TMPDIR:-/tmp}/gs4_$$"; mkdir -p "$TMP"
C=(curl -s -u "$GS_USER:$GS_PASS" -o "$TMP/c.txt" -w "%{http_code}")
KATMANLAR="fatih_sinir egimli_ag izokron_egimli izokron_egimsiz duraklar ziyaret_rotasi rota_duraklari dogrulama_rotalari camiler"
BBOX="28.905,40.995,28.990,41.040"   # Tarihi Yarımada, EPSG:4326 (lon/lat)
HATA=0
ok(){ echo "  [OK]   $*"; echo "[OK]   $*" >> "$RAPOR"; }
hata(){ echo "  [HATA] $*"; echo "[HATA] $*" >> "$RAPOR"; HATA=$((HATA+1)); }
echo "GeoServer test raporu – $(date '+%Y-%m-%d %H:%M:%S')" > "$RAPOR"
echo "GeoServer: $GS_URL · workspace: $WS" >> "$RAPOR"

[ -f "$GPKG" ] || { hata "GeoPackage yok: $GPKG"; exit 1; }
k=$("${C[@]}" "$REST/about/version.json")
[ "$k" = "200" ] && ok "REST erişimi ($(grep -o '"Version":"[^"]*"' "$TMP/c.txt" | head -1))" || { hata "REST erişilemedi (HTTP $k). GeoServer açık mı, kullanıcı/şifre doğru mu?"; exit 1; }

echo "1) Workspace"
k=$("${C[@]}" -X POST -H "Content-Type: application/json" -d "{\"workspace\":{\"name\":\"$WS\"}}" "$REST/workspaces")
case $k in 201) ok "workspace '$WS' oluşturuldu";; *) "${C[@]}" "$REST/workspaces/$WS.json" | grep -q 200 && ok "workspace '$WS' zaten var" || hata "workspace HTTP $k";; esac

echo "2) GeoPackage veri deposu (1.–4. grup katmanları)"
k=$("${C[@]}" -X POST -H "Content-Type: application/json" \
  -d "{\"dataStore\":{\"name\":\"$DS\",\"connectionParameters\":{\"entry\":[{\"@key\":\"database\",\"\$\":\"$GPKG\"},{\"@key\":\"dbtype\",\"\$\":\"geopkg\"}]}}}" \
  "$REST/workspaces/$WS/datastores")
case $k in 201) ok "veri deposu '$DS' oluşturuldu";; *) "${C[@]}" "$REST/workspaces/$WS/datastores/$DS.json" | grep -q 200 && ok "veri deposu '$DS' zaten var" || hata "veri deposu HTTP $k: $(head -c 200 "$TMP/c.txt")";; esac

stil(){ # $1 katman, $2 sld
  local k
  k=$("${C[@]}" -X POST -H "Content-Type: application/vnd.ogc.sld+xml" --data-binary "@$2" "$REST/workspaces/$WS/styles?name=$1")
  [ "$k" = "201" ] || k=$("${C[@]}" -X PUT -H "Content-Type: application/vnd.ogc.sld+xml" --data-binary "@$2" "$REST/workspaces/$WS/styles/$1")
  [ "$k" = "200" -o "$k" = "201" ] || { hata "SLD $1 HTTP $k"; return; }
  k=$("${C[@]}" -X PUT -H "Content-Type: application/json" -d "{\"layer\":{\"defaultStyle\":{\"name\":\"$1\",\"workspace\":\"$WS\"}}}" "$REST/layers/$WS:$1")
  [ "$k" = "200" ] && ok "SLD stili yüklendi ve atandı: $1" || hata "stil atama $1 HTTP $k"
}

echo "3) Vektör katmanlar (yerel KRS EPSG:5254 – TUREF/TM30) ve SLD stilleri"
for L in $KATMANLAR; do
  k=$("${C[@]}" -X POST -H "Content-Type: application/json" \
    -d "{\"featureType\":{\"name\":\"$L\",\"nativeName\":\"$L\",\"srs\":\"EPSG:5254\",\"projectionPolicy\":\"FORCE_DECLARED\"}}" \
    "$REST/workspaces/$WS/datastores/$DS/featuretypes")
  case $k in 201) ok "katman yayımlandı: $WS:$L";; *) grep -qi exist "$TMP/c.txt" && ok "katman zaten var: $WS:$L" || hata "katman $L HTTP $k: $(head -c 200 "$TMP/c.txt")";; esac
  stil "$L" "$GSD/sld/$L.sld"
done

echo "4) Eğim rasteri (2. grup, GeoTIFF)"
if [ -f "$TIF" ]; then
  k=$("${C[@]}" -X PUT -H "Content-Type: image/tiff" --data-binary "@$TIF" "$REST/workspaces/$WS/coveragestores/egim_yuzde/file.geotiff?coverageName=egim_yuzde&configure=first")
  [ "$k" = "200" -o "$k" = "201" ] && ok "raster yayımlandı: $WS:egim_yuzde" || hata "raster HTTP $k: $(head -c 200 "$TMP/c.txt")"
  stil egim_yuzde "$GSD/sld/egim_yuzde.sld"
else hata "eğim rasteri yok: $TIF"; fi

echo "5) 1. grubun PostGIS veri tabanı (isteğe bağlı)"
if [ -n "${PG_PASS:-}" ]; then
  k=$("${C[@]}" -X POST -H "Content-Type: application/json" -d "{\"dataStore\":{\"name\":\"sinan_postgis\",\"connectionParameters\":{\"entry\":[
    {\"@key\":\"host\",\"\$\":\"${PG_HOST:-localhost}\"},{\"@key\":\"port\",\"\$\":\"${PG_PORT:-5432}\"},{\"@key\":\"database\",\"\$\":\"${PG_DB:-sinan}\"},
    {\"@key\":\"schema\",\"\$\":\"sinan\"},{\"@key\":\"user\",\"\$\":\"${PG_USER:-postgres}\"},{\"@key\":\"passwd\",\"\$\":\"$PG_PASS\"},{\"@key\":\"dbtype\",\"\$\":\"postgis\"}]}}}" \
    "$REST/workspaces/$WS/datastores")
  [ "$k" = "201" ] && ok "PostGIS deposu 'sinan_postgis' (1. grup) oluşturuldu" || hata "PostGIS deposu HTTP $k: $(head -c 200 "$TMP/c.txt")"
  for L in cami durak v_kenar_egim v_cami_skor; do
    k=$("${C[@]}" -X POST -H "Content-Type: application/json" -d "{\"featureType\":{\"name\":\"pg_$L\",\"nativeName\":\"$L\",\"srs\":\"EPSG:5254\",\"projectionPolicy\":\"FORCE_DECLARED\"}}" "$REST/workspaces/$WS/datastores/sinan_postgis/featuretypes")
    [ "$k" = "201" ] && ok "PostGIS katmanı: $WS:pg_$L" || hata "PostGIS katmanı $L HTTP $k: $(head -c 150 "$TMP/c.txt")"
  done
else
  echo "  (atlandı: PG_PASS verilmedi. 1. grubun sinan.backup'ı geri yüklendiyse: PG_PASS=... bash geoserver_kur.sh)"; echo "[BİLGİ] PostGIS adımı atlandı (PG_PASS yok)" >> "$RAPOR"
fi

echo "6) Leaflet uygulamasını GeoServer www klasörüne yükleme"
n=0
while IFS= read -r f; do
  rel="${f#$WEB/}"
  case "$f" in *.html) ct="text/html";; *.css) ct="text/css";; *.js) ct="application/javascript";; *.png) ct="image/png";; *) ct="application/octet-stream";; esac
  k=$("${C[@]}" -X PUT -H "Content-Type: $ct" --data-binary "@$f" "$REST/resource/www/$WS/$rel")
  [ "$k" = "200" -o "$k" = "201" ] && n=$((n+1)) || hata "www yükleme $rel HTTP $k"
done < <(find "$WEB" -type f \( -name '*.html' -o -name '*.css' -o -name '*.js' -o -name '*.png' \))
ok "$n web dosyası yüklendi → $GS_URL/www/$WS/index.html"

echo "7) Servis testleri (WMS 1.1.1 / WFS 2.0.0)"
k=$(curl -s -o "$TMP/wms.xml" -w "%{http_code}" "$GS_URL/$WS/wms?service=WMS&version=1.1.1&request=GetCapabilities")
c=$(grep -c "<Layer queryable" "$TMP/wms.xml" 2>/dev/null); [ "$k" = "200" ] && ok "WMS GetCapabilities: $c katman" || hata "WMS GetCapabilities HTTP $k"
k=$(curl -s -o "$TMP/wfs.xml" -w "%{http_code}" "$GS_URL/$WS/wfs?service=WFS&version=2.0.0&request=GetCapabilities")
[ "$k" = "200" ] && grep -q "camiler" "$TMP/wfs.xml" && ok "WFS GetCapabilities" || hata "WFS GetCapabilities HTTP $k"
mkdir -p "$GSD/test_goruntuleri"
for L in $KATMANLAR egim_yuzde; do
  ct=$(curl -s -o "$GSD/test_goruntuleri/$L.png" -w "%{content_type}" "$GS_URL/$WS/wms?service=WMS&version=1.1.1&request=GetMap&layers=$WS:$L&styles=&bbox=$BBOX&width=1000&height=530&srs=EPSG:4326&format=image/png&transparent=true")
  [ "$ct" = "image/png" ] && ok "WMS GetMap $L → test_goruntuleri/$L.png ($(wc -c < "$GSD/test_goruntuleri/$L.png" | tr -d ' ') bayt)" || hata "WMS GetMap $L ($ct)"
done
for L in $KATMANLAR; do
  cnt=$(curl -s "$GS_URL/$WS/ows?service=WFS&version=2.0.0&request=GetFeature&typeNames=$WS:$L&resultType=hits" | grep -o 'numberMatched="[0-9]*"' | grep -o '[0-9]*')
  [ "${cnt:-0}" -gt 0 ] && ok "WFS GetFeature $L: $cnt nesne" || hata "WFS GetFeature $L: nesne yok"
done
ct=$(curl -s -o "$GSD/test_goruntuleri/birlesik.png" -w "%{content_type}" "$GS_URL/$WS/wms?service=WMS&version=1.1.1&request=GetMap&layers=$WS:egim_yuzde,$WS:izokron_egimli,$WS:fatih_sinir,$WS:ziyaret_rotasi,$WS:camiler&styles=&bbox=$BBOX&width=1400&height=740&srs=EPSG:4326&format=image/png")
[ "$ct" = "image/png" ] && ok "Birleşik WMS haritası → test_goruntuleri/birlesik.png" || hata "Birleşik GetMap ($ct)"
k=$(curl -s -o "$TMP/gfi.json" -w "%{http_code}" "$GS_URL/$WS/wms?service=WMS&version=1.1.1&request=GetFeatureInfo&layers=$WS:camiler&query_layers=$WS:camiler&styles=&bbox=28.9623,41.0147,28.9653,41.0177&width=101&height=101&srs=EPSG:4326&x=50&y=50&info_format=application/json&buffer=25")
grep -q "Süleymaniye" "$TMP/gfi.json" && ok "WMS GetFeatureInfo: Süleymaniye Camii (skor ve süre öznitelikleriyle) döndü" || hata "GetFeatureInfo HTTP $k"
k=$(curl -s -o "$TMP/wfsq.json" -w "%{http_code}" "$GS_URL/$WS/ows?service=WFS&version=2.0.0&request=GetFeature&typeNames=$WS:dogrulama_rotalari&outputFormat=application/json&cql_filter=uyum='Uyumlu'")
u=$(grep -o '"type":"Feature"' "$TMP/wfsq.json" | wc -l | tr -d ' ')
[ "$u" -gt 0 ] && ok "WFS CQL sorgusu (uyum='Uyumlu'): $u rota" || hata "WFS CQL sorgusu HTTP $k"
rm -rf "$TMP"
echo "Sonuç: $HATA hata. Rapor: $RAPOR"; echo "Sonuç: $HATA hata" >> "$RAPOR"
