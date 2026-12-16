/* 4. Grup WebGIS yapılandırması.
   Sayfa GeoServer'ın www klasöründen açılırsa (http://localhost:8080/geoserver/www/sinan/) GeoServer adresi kendiliğinden bulunur.
   GeoServer'a ulaşılamazsa harita aynı katmanları data/ klasöründeki yerel kopyalardan çizer (yerel mod). */
window.GRUP4_AYAR = {
  geoserver: (location.pathname.indexOf('/geoserver/') >= 0) ? location.origin + '/geoserver' : 'http://localhost:8080/geoserver',
  workspace: 'sinan',
  // 05_GeoServer/geoserver_kur.sh bu katmanları grup4_webgis.gpkg deposundan yayımlar (yerel KRS EPSG:5254)
  wmsKatmanlari: [
    { ad: 'egim_yuzde',         baslik: 'Eğim haritası % (2. grup, raster)', opaklik: 0.7 },
    { ad: 'fatih_sinir',        baslik: 'Fatih ilçe sınırı (2. grup)' },
    { ad: 'egimli_ag',          baslik: 'Eğimli yaya ağı (2. grup)' },
    { ad: 'izokron_egimli',     baslik: 'İzokron – eğimli (2. grup)', opaklik: 0.45 },
    { ad: 'izokron_egimsiz',    baslik: 'İzokron – eğimsiz (2. grup)', opaklik: 0.45 },
    { ad: 'duraklar',           baslik: 'Duraklar (2. grup)' },
    { ad: 'ziyaret_rotasi',     baslik: 'Ziyaret rotası (3. grup)' },
    { ad: 'dogrulama_rotalari', baslik: 'Doğrulama rotaları (4. grup)' },
    { ad: 'camiler',            baslik: 'Camiler (1.–3. grup)', acik: true }
  ],
  // Web sürümü (GitHub Pages): veriler data/ klasöründen okunur. Yerelde GeoServer ile kullanmak için false yapın.
  zorlaYerel: (location.hostname.indexOf('github.io') >= 0),
  modEtiketi: (location.hostname.indexOf('github.io') >= 0) ? 'Web sürümü' : 'Yerel veri modu'
};
