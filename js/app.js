/* 4. Grup WebGIS – 1., 2. ve 3. grubun katmanlarını tek haritada birleştirir. */
(function () {
  'use strict';
  var A = window.GRUP4_AYAR, V = window.VERI;
  var $ = function (s) { return document.querySelector(s); };
  var fmt = function (x, n) { return (x === null || x === undefined || x === '') ? '–' : Number(x).toFixed(n === undefined ? 1 : n).replace('.', ','); };
  var kisa = function (s) { return s.replace(' Camii', '').replace('Sokollu Mehmed Paşa', 'Sokollu').replace('Hadım İbrahim Paşa', 'Hadım İbrahim').replace('Kara Ahmed Paşa', 'Kara Ahmed').replace('Mihrimah Sultan', 'Mihrimah').replace('Haseki Sultan', 'Haseki'); };

  // ---------------- harita
  var map = L.map('harita', { zoomControl: true, preferCanvas: true }).setView([41.0135, 28.948], 14);
  L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);
  var osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap katkıcıları (ODbL)' });
  var pos = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, opacity: 0.55, className: 'gri-altlik', attribution: '© OpenStreetMap katkıcıları (ODbL)' });
  var bos = L.layerGroup();
  var altlikHata = 0;
  [osm, pos].forEach(function (t) {
    t.on('tileerror', function () {
      altlikHata++;
      if (altlikHata === 4 && map.hasLayer(t)) { map.removeLayer(t); bos.addTo(map); agCiz(); if (!map.hasLayer(agGrup)) { agGrup.addTo(map); agGrup.bringToBack && 0; lejantGuncelle(); } notEkle('Altlık haritaya ulaşılamadı; altlık yerine 2. grubun eğimli yaya ağı gösteriliyor.'); }
    });
  });
  pos.addTo(map);
  map.createPane('altPane').style.zIndex = 300; map.createPane('agPane').style.zIndex = 350;
  var renderer = L.canvas({ padding: 0.3, pane: 'agPane' });

  // ---------------- 2. grup: Fatih sınırı
  var fatih = L.geoJSON(V.fatih, { style: { color: '#13294b', weight: 2.2, dashArray: '6 4', fill: false }, interactive: false });

  // ---------------- 2. grup: eğim haritası (raster)
  var egim = L.imageOverlay('data/egim_3857.png', window.EGIM_SINIR, { opacity: 0.55, interactive: false, pane: 'altPane' });

  // ---------------- 2. grup: eğimli yaya ağı (ileri kayıtları, |eğim| sınıfı)
  var SINIF = { 1: ['#1a9641', '< %5'], 2: ['#a6d96a', '%5–10'], 3: ['#e6c200', '%10–15'], 4: ['#fdae61', '%15–20'], 5: ['#d7191c', '> %20'] };
  var agGrup = L.layerGroup();
  var agCizildi = false;
  function agCiz() {
    if (agCizildi) return; agCizildi = true;
    var kume = { 1: [], 2: [], 3: [], 4: [], 5: [] }, mer = [];
    window.AG.forEach(function (a) {
      var s = Math.floor(a[0] / 10), m = a[0] % 10, x = 0, y = 0, pts = [];
      for (var i = 1; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; pts.push([y / 1e5, x / 1e5]); }
      (m ? mer : kume[s]).push(pts);
    });
    [1, 2, 3, 4, 5].forEach(function (s) {
      L.polyline(kume[s], { renderer: renderer, color: SINIF[s][0], weight: s >= 4 ? 1.6 : 1.0, opacity: 0.75, interactive: false }).addTo(agGrup);
    });
    L.polyline(mer, { renderer: renderer, color: '#3b0f70', weight: 2, dashArray: '2 3', interactive: false }).addTo(agGrup);
  }
  map.on('overlayadd', function (e) { if (e.layer === agGrup) agCiz(); });

  // ---------------- 2. grup: izokronlar
  var IZR = { 5: '#1a9850', 10: '#fdd835', 15: '#e65100' };
  function izokron(sen) {
    var f = V.izokron.features.filter(function (x) { return x.properties.senaryo === sen; }).sort(function (a, b) { return b.properties.sure_dk - a.properties.sure_dk; });
    return L.geoJSON({ type: 'FeatureCollection', features: f }, {
      style: function (x) { return { color: IZR[x.properties.sure_dk], weight: 1, fillColor: IZR[x.properties.sure_dk], fillOpacity: 0.32 }; },
      onEachFeature: function (x, l) {
        var p = x.properties;
        l.bindPopup('<h4>' + p.bant + ' bandı – ' + (sen === 'egimli' ? 'eğimli' : 'eğimsiz') + ' ağ</h4><table><tr><td>Alan (1 km tampon dahil)</td><td>' + fmt(p.alan_ha, 0) + ' ha</td></tr><tr><td>Fatih kapsaması</td><td>%' + fmt(p.fatih_kapsama_yuzde, 1) + '</td></tr></table><div class="not">2. grup, 493 duraktan çoklu kaynaklı Dijkstra.</div>');
      }
    });
  }
  var izoE = izokron('egimli'), izoD = izokron('egimsiz');

  // ---------------- 2. grup: duraklar
  var TUR = { otobus: ['#2e7d32', 'Otobüs'], tramvay: ['#0072bc', 'Tramvay'], vapur: ['#00838f', 'Vapur iskelesi'], metro_giris: ['#e2001a', 'Metro girişi'], rayli_istasyon: ['#6d2077', 'Raylı istasyon'] };
  function turRenk(t) { return (TUR[t] || ['#616161'])[0]; }
  function turAd(t) { return (TUR[t] || [0, t])[1]; }
  var turlar = {};
  var duraklar = L.geoJSON(V.duraklar, {
    pointToLayer: function (f, ll) { turlar[turAd(f.properties.tur)] = turRenk(f.properties.tur); return L.circleMarker(ll, { radius: 3.2, color: '#fff', weight: 0.8, fillColor: turRenk(f.properties.tur), fillOpacity: 0.95 }); },
    onEachFeature: function (f, l) { l.bindTooltip(f.properties.name + ' · ' + turAd(f.properties.tur)); }
  });

  // ---------------- 1.–3. grup: camiler
  var camiKatman = {}, camiVeri = {};
  var camiler = L.geoJSON(V.camiler, {
    pointToLayer: function (f, ll) {
      var p = f.properties;
      return L.marker(ll, { icon: L.divIcon({ className: '', html: '<div class="no">' + p.No + '</div>', iconSize: [22, 22], iconAnchor: [11, 11] }), zIndexOffset: 1000 });
    },
    onEachFeature: function (f, l) {
      var p = f.properties; camiKatman[p.No] = l; camiVeri[p.No] = p;
      l.bindPopup(camiPopup(p), { maxWidth: 300 });
      l.bindTooltip(p.cami, { direction: 'top', offset: [0, -10] });
    }
  });
  function camiPopup(p) {
    return '<h4>' + p.No + '. ' + p.cami + '</h4><div class="not">' + (p.Semt || '') + ' · ' + (p.yapim_yili || '') + ' · ' + (p.bani || '') + '</div><table>' +
      '<tr><td>En yakın durak (eğimli ağ)</td><td>' + (p.en_yakin_durak_egimli || '–') + '</td></tr>' +
      '<tr><td>Süre eğimli / eğimsiz</td><td>' + fmt(p.t_egimli_dk, 2) + ' / ' + fmt(p.t_egimsiz_dk, 2) + ' dk</td></tr>' +
      '<tr><td>Eğimin süreye etkisi</td><td>+%' + fmt(p.fark_yuzde, 1) + '</td></tr>' +
      '<tr><td>15 dk içindeki durak (eğimli/eğimsiz)</td><td>' + p.Durak_15dk_egimli + ' / ' + p.Durak_15dk_duz + '</td></tr>' +
      '<tr><td>Skor eğimli / eğimsiz</td><td>' + fmt(p.Skor_egimli, 1) + ' / ' + fmt(p.Skor_duz, 1) + '</td></tr>' +
      '<tr><td>Eğim kaybı</td><td>%' + fmt(p.Egim_kaybi_yuzde, 1) + '</td></tr>' +
      '<tr><td>Sıra eğimli (eğimsiz)</td><td>' + p.Sira_egimli + ' (' + p.Sira_duz + ')</td></tr>' +
      '<tr><td>Çevre ortalama eğimi</td><td>%' + fmt(p.cevre_ort_egim_yuzde, 1) + '</td></tr>' +
      '<tr><td>Kot (1. grup)</td><td>' + fmt(p.kot_m, 1) + ' m</td></tr></table>' +
      '<div class="not">Süre: 2. grup · Skor/sıra: 3. grup · Öznitelik: 1. grup</div>';
  }

  // ---------------- 3. grup: ziyaret rotaları
  var ROTA_RENK = { rota_egimli_acik: '#6a3d9a', rota_egimli_kapali: '#b15928', rota_duz_acik: '#1f78b4', rota_duz_kapali: '#33a02c' };
  var rotaKatman = {};
  Object.keys(V.rotalar).forEach(function (k) {
    var g = L.layerGroup();
    L.geoJSON(V.rotalar[k], {
      style: { color: ROTA_RENK[k], weight: 4.5, opacity: 0.9 },
      onEachFeature: function (f, l) {
        var p = f.properties;
        l.bindPopup('<h4>' + p.sira + '. bacak: ' + p.baslangic + ' → ' + p.bitis + '</h4><table><tr><td>Süre</td><td>' + fmt(p.sure_dk, 2) + ' dk</td></tr><tr><td>Kümülatif</td><td>' + fmt(p.kumulatif_dk, 1) + ' dk</td></tr><tr><td>Uzunluk</td><td>' + fmt(p.uzunluk_m, 0) + ' m</td></tr></table><div class="not">3. grup, ' + (p.senaryo === 'egimli' ? 'eğimli' : 'eğimsiz') + ' ağ, ' + (p.rota_tipi === 'acik' ? 'açık uçlu' : 'kapalı tur') + '</div>');
      }
    }).addTo(g);
    var tip = k.split('_').slice(1).join('_'), sen = k.split('_')[1];
    V.rota_duraklari.features.forEach(function (f) {
      var p = f.properties; if (p.senaryo + '_' + p.rota_tipi !== tip) return;
      var c = f.geometry.coordinates;
      L.marker([c[1], c[0]], { icon: L.divIcon({ className: '', html: '<div class="no r">' + (p.rol === 'baslangic' ? 'B' : 'S') + '</div>', iconSize: [22, 22], iconAnchor: [11, 11] }) })
        .bindTooltip((p.rol === 'baslangic' ? 'Başlangıç' : 'Bitiş') + ' durağı: ' + p.durak).addTo(g);
    });
    rotaKatman[k] = g;
  });

  // ---------------- 4. grup: doğrulama rotaları
  var dogKatman = {};
  var dogrulama = L.geoJSON(V.dogrulama, {
    style: function (f) { return { color: f.properties.uyum === 'Uyumlu' ? '#c8102e' : '#9e9e9e', weight: 3, opacity: 0.85, dashArray: f.properties.uyum === 'Uyumlu' ? null : '5 5' }; },
    onEachFeature: function (f, l) {
      var p = f.properties; dogKatman[p.rota_id] = l;
      l.bindPopup('<h4>' + p.rota_id + ': ' + p.durak + ' → ' + kisa(p.cami) + '</h4><div class="not">' + p.tur + ' · ' + p.yon + '</div><table>' +
        '<tr><td>Google (yaya, tahmin)</td><td>' + p.google_dk + ' dk · ' + p.google_m + ' m</td></tr>' +
        '<tr><td>2. grup ağı eğimli</td><td>' + fmt(p.egimli_dk, 2) + ' dk</td></tr>' +
        '<tr><td>2. grup ağı eğimsiz</td><td>' + fmt(p.egimsiz_dk, 2) + ' dk</td></tr>' +
        '<tr><td>Model güzergâhı</td><td>' + fmt(p.uzunluk_m, 0) + ' m</td></tr>' +
        '<tr><td>Tırmanış / iniş</td><td>' + fmt(p.cikis_m, 1) + ' / ' + fmt(p.inis_m, 1) + ' m</td></tr>' +
        '<tr><td>Merdiven</td><td>' + fmt(p.merdiven_m, 0) + ' m</td></tr>' +
        '<tr><td>4. grup ön modeli (OSRM+DEM)</td><td>' + fmt(p.onmodel_egimli_dk, 2) + ' dk</td></tr>' +
        '<tr><td>Saha</td><td><span class="bek">bekleniyor</span></td></tr>' +
        '<tr><td>Rota uyumu</td><td>' + p.uyum + '</td></tr></table>');
    }
  });

  // ---------------- katman denetimi
  pos.addTo(map); fatih.addTo(map); izoE.addTo(map); rotaKatman.rota_egimli_acik.addTo(map); camiler.addTo(map);
  var ust = {
    'Fatih ilçe sınırı (2. grup)': fatih,
    'Eğim haritası, % (2. grup)': egim,
    'Eğimli yaya ağı (2. grup)': agGrup,
    'İzokron 5/10/15 dk – eğimli (2. grup)': izoE,
    'İzokron 5/10/15 dk – eğimsiz (2. grup)': izoD,
    'Toplu taşıma durakları, 493 (2. grup)': duraklar,
    'Ziyaret rotası – eğimli, açık uçlu (3. grup)': rotaKatman.rota_egimli_acik,
    'Ziyaret rotası – eğimli, kapalı tur (3. grup)': rotaKatman.rota_egimli_kapali,
    'Ziyaret rotası – eğimsiz, açık uçlu (3. grup)': rotaKatman.rota_duz_acik,
    'Doğrulama rotaları, 24 (4. grup)': dogrulama,
    'Mimar Sinan camileri (1.–3. grup)': camiler
  };
  var kontrol = L.control.layers({ 'Soluk altlık (OpenStreetMap)': pos, 'OpenStreetMap': osm, 'Altlık yok': bos }, ust, { collapsed: true }).addTo(map);

  // ---------------- lejant
  var lej = L.control({ position: 'bottomright' });
  lej.onAdd = function () { this._d = L.DomUtil.create('div', 'lejant'); L.DomEvent.disableClickPropagation(this._d); return this._d; };
  lej.addTo(map);
  function lejantGuncelle() {
    var h = '';
    if (map.hasLayer(camiler)) h += '<div><i class="c" style="background:#13294b"></i>Cami (Tablo 1 sırası)</div>';
    if (map.hasLayer(izoE) || map.hasLayer(izoD)) h += '<b>İzokron (' + (map.hasLayer(izoE) ? 'eğimli' : 'eğimsiz') + ')</b>' + [5, 10, 15].map(function (s) { return '<div><i style="background:' + IZR[s] + ';opacity:.6"></i>' + {5: '≤ 5 dk', 10: '5–10 dk', 15: '10–15 dk'}[s] + '</div>'; }).join('');
    if (map.hasLayer(agGrup) || map.hasLayer(egim)) h += '<b>Eğim</b>' + [1, 2, 3, 4, 5].map(function (s) { return '<div><i class="l" style="background:' + SINIF[s][0] + '"></i>' + SINIF[s][1] + '</div>'; }).join('') + (map.hasLayer(agGrup) ? '<div><i class="l" style="background:#3b0f70"></i>merdiven</div>' : '');
    if (typeof planKatman !== 'undefined' && map.hasLayer(planKatman)) h += '<div><i class="l" style="background:#c8102e"></i>Planlanan rota</div>';
    Object.keys(rotaKatman).forEach(function (k) { if (map.hasLayer(rotaKatman[k])) h += '<div><i class="l" style="background:' + ROTA_RENK[k] + '"></i>' + { rota_egimli_acik: 'Rota eğimli, açık', rota_egimli_kapali: 'Rota eğimli, kapalı', rota_duz_acik: 'Rota eğimsiz, açık', rota_duz_kapali: 'Rota eğimsiz, kapalı' }[k] + '</div>'; });
    if (map.hasLayer(dogrulama)) h += '<b>Doğrulama rotası</b><div><i class="l" style="background:#c8102e"></i>uyumlu</div><div><i class="l" style="background:#9e9e9e"></i>uyumsuz</div>';
    if (map.hasLayer(duraklar)) h += '<b>Durak türü</b>' + Object.keys(turlar).map(function (t) { return '<div><i class="c" style="background:' + turlar[t] + '"></i>' + t + '</div>'; }).join('');
    if (map.hasLayer(fatih)) h += '<div style="margin-top:4px"><i class="l" style="background:#13294b"></i>Fatih ilçe sınırı</div>';
    lej._d.innerHTML = h || '<span class="not">Katman seçilmedi</span>';
  }
  map.on('overlayadd overlayremove', lejantGuncelle);
  lejantGuncelle();
  function notEkle(t) { var p = document.createElement('div'); p.className = 'gs-uyari'; p.textContent = t; lej._d.appendChild(p); }

  // ---------------- sekmeler
  document.querySelectorAll('#sekmeler button').forEach(function (b) {
    b.onclick = function () {
      document.querySelectorAll('#sekmeler button').forEach(function (x) { x.classList.toggle('aktif', x === b); });
      document.querySelectorAll('.sekme').forEach(function (s) { s.classList.toggle('aktif', s.id === 's-' + b.dataset.s); });
      if (b.dataset.s === 'dogruluk' && !map.hasLayer(dogrulama)) { dogrulama.addTo(map); lejantGuncelle(); }
      if (b.dataset.s === 'rota' && !map.hasLayer(planKatman)) { rotaGoster(aktifRota); }
    };
  });

  // ---------------- Camiler sekmesi
  var sec = $('#camiSec');
  V.camiler.features.forEach(function (f) { var o = document.createElement('option'); o.value = f.properties.No; o.textContent = f.properties.No + '. ' + f.properties.cami; sec.appendChild(o); });
  sec.onchange = function () { camiGit(+sec.value); };
  function camiGit(no) {
    if (!no) { $('#camiKart').classList.add('gizli'); return; }
    var p = camiVeri[no], l = camiKatman[no];
    map.setView(l.getLatLng(), 16); l.openPopup();
    sec.value = no;
    $('#camiKart').classList.remove('gizli');
    $('#camiKart').innerHTML = '<h4>' + p.cami + '</h4><div class="alt">' + (p.Semt || '') + ' · ' + (p.yapim_yili || '') + ' · bildiri eğim sınıfı: ' + (p.Egim_sinifi_bildiri || '–') + '</div><dl>' +
      '<dt>En yakın durak (eğimli ağ)</dt><dd>' + p.en_yakin_durak_egimli + '</dd>' +
      '<dt>Yürüme süresi eğimli / eğimsiz</dt><dd>' + fmt(p.t_egimli_dk, 2) + ' / ' + fmt(p.t_egimsiz_dk, 2) + ' dk</dd>' +
      '<dt>Eğimin etkisi</dt><dd>+%' + fmt(p.fark_yuzde, 1) + '</dd>' +
      '<dt>5 / 10 / 15 dk içindeki durak (eğimli)</dt><dd>' + p.Durak_5dk_egimli + ' / ' + p.Durak_10dk_egimli + ' / ' + p.Durak_15dk_egimli + '</dd>' +
      '<dt>5 / 10 / 15 dk içindeki durak (eğimsiz)</dt><dd>' + p.Durak_5dk_duz + ' / ' + p.Durak_10dk_duz + ' / ' + p.Durak_15dk_duz + '</dd>' +
      '<dt>Skor eğimli / eğimsiz</dt><dd>' + fmt(p.Skor_egimli, 1) + ' / ' + fmt(p.Skor_duz, 1) + '</dd>' +
      '<dt>Eğim kaybı</dt><dd>%' + fmt(p.Egim_kaybi_yuzde, 1) + '</dd>' +
      '<dt>Sıra eğimli (eğimsiz)</dt><dd>' + p.Sira_egimli + ' (' + p.Sira_duz + ')</dd></dl>';
    document.querySelectorAll('#skorTablo tbody tr').forEach(function (tr) { tr.classList.toggle('sec', +tr.dataset.no === no); });
  }
  var tb = $('#skorTablo tbody');
  V.camiler.features.slice().sort(function (a, b) { return a.properties.Sira_egimli - b.properties.Sira_egimli; }).forEach(function (f) {
    var p = f.properties, tr = document.createElement('tr'); tr.dataset.no = p.No;
    tr.innerHTML = '<td>' + kisa(p.cami) + '</td><td class="s">' + fmt(p.t_egimli_dk, 2) + '</td><td class="s">' + fmt(p.Skor_egimli, 1) + '</td><td class="s">' + fmt(p.Skor_duz, 1) + '</td><td class="s">%' + fmt(p.Egim_kaybi_yuzde, 1) + '</td><td class="s">' + p.Sira_egimli + (p.Sira_egimli !== p.Sira_duz ? ' <span class="rozet">' + p.Sira_duz + '→' + p.Sira_egimli + '</span>' : '') + '</td>';
    tr.onclick = function () { camiGit(p.No); };
    tb.appendChild(tr);
  });

  // ---------------- Rota sekmesi
  var aktifRota = 'rota_egimli_acik';
  var RK = {}; V.rota_karsilastirma.forEach(function (r) { RK[r.Rota_tipi] = r; });
  function rotaGoster(k) {
    aktifRota = k;
    Object.keys(rotaKatman).forEach(function (x) { if (map.hasLayer(rotaKatman[x])) map.removeLayer(rotaKatman[x]); });
    rotaKatman[k].addTo(map);
    document.querySelectorAll('#rotaSec button').forEach(function (b) { b.classList.toggle('aktif', b.dataset.r === k); });
    var fs = V.rotalar[k].features.slice().sort(function (a, b) { return a.properties.sira - b.properties.sira; });
    var top = fs[fs.length - 1].properties.kumulatif_dk, uz = fs.reduce(function (s, f) { return s + f.properties.uzunluk_m; }, 0);
    var tip = k.indexOf('acik') > 0 ? 'Açık uçlu' : 'Kapalı (aynı durak)', r = RK[tip];
    $('#rotaKpi').innerHTML = '<div><b>' + fmt(top, 1) + '</b><span>toplam süre (dk)</span></div><div><b>' + fmt(uz / 1000, 1) + '</b><span>toplam uzunluk (km)</span></div><div><b>' + (r ? '%' + r.Egimsiz_model_eksik_tahmini_yuzde : '–') + '</b><span>eğimsiz modelin eksik tahmini</span></div>';
    var t = $('#rotaTablo tbody'); t.innerHTML = '';
    fs.forEach(function (f) {
      var p = f.properties, tr = document.createElement('tr');
      tr.innerHTML = '<td>' + p.sira + '</td><td>' + p.baslangic + ' → ' + p.bitis + '</td><td class="s">' + fmt(p.sure_dk, 2) + '</td><td class="s">' + fmt(p.kumulatif_dk, 1) + '</td><td class="s">' + fmt(p.uzunluk_m, 0) + '</td>';
      tr.onclick = function () { var b = L.geoJSON(f).getBounds(); map.fitBounds(b, { maxZoom: 17, padding: [30, 30] }); };
      t.appendChild(tr);
    });
    $('#rotaNot').innerHTML = r ? ('Eğimli optimum ' + r.Egimli_optimum_sure_dk + ' dk; eğimsiz modelle planlanan rota gerçekte (eğimli ağda) ' + r.Duz_rotanin_egimli_gercek_suresi_dk + ' dk sürer. Sıralar: ' + r.Ayni_sira_mi + '. Kaynak: 3. grup, rota_karsilastirma.csv.') : '';
    lejantGuncelle();
    map.fitBounds(L.geoJSON(V.rotalar[k]).getBounds(), { padding: [20, 20] });
  }
  document.querySelectorAll('#rotaSec button').forEach(function (b) { b.onclick = function () { if (map.hasLayer(planKatman)) map.removeLayer(planKatman); rotaGoster(b.dataset.r); }; });

  // ---------------- Kendi rotanı planla (2. grubun ağında 56 yönlü cami–cami güzergâhı; en kısa sıra tam taramayla)
  var CY = window.CAMI_YOL, planKatman = L.layerGroup(), planSen = 'egimli';
  var planBas = $('#planBas'), planKutu = $('#planCamiler');
  CY.ad.forEach(function (ad, i) {
    var o = document.createElement('option'); o.value = i; o.textContent = (i + 1) + '. ' + ad; planBas.appendChild(o);
    var l = document.createElement('label'); l.innerHTML = '<input type="checkbox" value="' + i + '" checked> ' + (i + 1) + '. ' + ad; planKutu.appendChild(l);
  });
  planBas.onchange = function () { var c = planKutu.querySelector('input[value="' + planBas.value + '"]'); c.checked = true; };
  document.querySelectorAll('#planSen button').forEach(function (b) {
    b.onclick = function () { planSen = b.dataset.p; document.querySelectorAll('#planSen button').forEach(function (x) { x.classList.toggle('aktif', x === b); }); };
  });
  function siralar(dizi) {
    if (dizi.length <= 1) return [dizi.slice()];
    var out = [];
    dizi.forEach(function (x, i) { siralar(dizi.slice(0, i).concat(dizi.slice(i + 1))).forEach(function (r) { out.push([x].concat(r)); }); });
    return out;
  }
  function sure(sira, M, don) {
    var t = 0; for (var i = 0; i < sira.length - 1; i++) t += M[sira[i]][sira[i + 1]];
    if (don && sira.length > 1) t += M[sira[sira.length - 1]][sira[0]];
    return t;
  }
  function coz(yol) {
    var a = yol.g, x = 0, y = 0, p = [];
    for (var i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; p.push([x / 1e5, y / 1e5]); }
    return p;
  }
  $('#planHesapla').onclick = function () {
    var bas = +planBas.value;
    var secili = Array.prototype.map.call(planKutu.querySelectorAll('input:checked'), function (c) { return +c.value; }).filter(function (i) { return i !== bas; });
    var don = $('#planDon').checked;
    if (!secili.length) { $('#planSonuc').classList.remove('gizli'); $('#planKpi').innerHTML = ''; $('#planTablo tbody').innerHTML = ''; $('#planNot').textContent = 'Başlangıç dışında en az bir cami seçin.'; return; }
    var M = CY[planSen + '_matris'], Mo = CY[(planSen === 'egimli' ? 'duz' : 'egimli') + '_matris'];
    var en = null, enT = Infinity;
    siralar(secili).forEach(function (r) { var s_ = [bas].concat(r), t = sure(s_, M, don); if (t < enT) { enT = t; en = s_; } });
    var tam = don ? en.concat([bas]) : en;
    // haritaya çiz
    planKatman.clearLayers();
    Object.keys(rotaKatman).forEach(function (x) { if (map.hasLayer(rotaKatman[x])) map.removeLayer(rotaKatman[x]); });
    var t = $('#planTablo tbody'); t.innerHTML = ''; var kum = 0, uz = 0, sinir = [];
    for (var i = 0; i < tam.length - 1; i++) {
      var yol = CY[planSen][tam[i] + '-' + tam[i + 1]], pts = coz(yol); kum += yol.t; uz += yol.m; sinir = sinir.concat(pts);
      var ln = L.polyline(pts, { color: '#c8102e', weight: 5, opacity: 0.9 }).bindTooltip((i + 1) + '. bacak: ' + CY.ad[tam[i]] + ' → ' + CY.ad[tam[i + 1]] + ' · ' + fmt(yol.t, 1) + ' dk').addTo(planKatman);
      var tr = document.createElement('tr');
      tr.innerHTML = '<td>' + (i + 1) + '</td><td>' + CY.ad[tam[i]] + ' → ' + CY.ad[tam[i + 1]] + '</td><td class="s">' + fmt(yol.t, 2) + '</td><td class="s">' + fmt(kum, 1) + '</td><td class="s">' + fmt(yol.m, 0) + '</td>';
      (function (p_) { tr.onclick = function () { map.fitBounds(L.latLngBounds(p_), { maxZoom: 17, padding: [30, 30] }); }; })(pts);
      t.appendChild(tr);
    }
    en.forEach(function (c, k) {
      var ll = camiKatman[c + 1].getLatLng();
      L.marker(ll, { icon: L.divIcon({ className: '', html: '<div class="no p">' + (k + 1) + '</div>', iconSize: [20, 20], iconAnchor: [-6, 24] }), zIndexOffset: 2000 })
        .bindTooltip((k + 1) + '. durak: ' + CY.ad[c]).addTo(planKatman);
    });
    planKatman.addTo(map); map.fitBounds(L.latLngBounds(sinir), { padding: [30, 30] });
    var ot = sure(en, Mo, don);
    $('#planSonuc').classList.remove('gizli');
    $('#planKpi').innerHTML = '<div><b>' + fmt(enT, 1) + '</b><span>toplam yürüme (dk)</span></div><div><b>' + fmt(uz / 1000, 2) + '</b><span>toplam uzunluk (km)</span></div><div><b>' + en.length + '</b><span>cami</span></div>';
    $('#planNot').innerHTML = 'Sıra: ' + tam.map(function (c) { return CY.ad[c]; }).join(' → ') + '. Aynı sıra ' + (planSen === 'egimli' ? 'eğimsiz' : 'eğimli') + ' ağda ' + fmt(ot, 1) + ' dk sürer. ' +
      'En kısa sıra, seçilen camilerin bütün sıralamaları denenerek bulunur. Süreler 2. grubun ağında, 3. grubun yöntemiyle (cami noktaları ağa 5,04 km/sa ile bağlanır); duraktan camiye ilk yürüyüş dahil değildir.';
    lejantGuncelle();
  };

  // ---------------- Matris sekmesi
  function matris(k) {
    var M = V.matris[k], mx = 0;
    M.m.forEach(function (r) { r.forEach(function (v) { mx = Math.max(mx, v); }); });
    var h = '<thead><tr><th>Nereden \\ nereye</th>' + M.ad.map(function (a, j) { return '<th title="' + a + '">' + (j + 1) + '</th>'; }).join('') + '</tr></thead><tbody>';
    M.m.forEach(function (r, i) {
      h += '<tr><td class="k">' + (i + 1) + '. ' + M.ad[i] + '</td>' + r.map(function (v, j) {
        var a = i === j ? 0 : v / mx; return '<td style="background:rgba(19,41,75,' + (a * 0.75).toFixed(2) + ');color:' + (a > 0.5 ? '#fff' : '#1b2433') + '">' + (i === j ? '–' : fmt(v, 1)) + '</td>';
      }).join('') + '</tr>';
    });
    $('#matris').innerHTML = h + '</tbody>';
    document.querySelectorAll('#matrisSec button').forEach(function (b) { b.classList.toggle('aktif', b.dataset.m === k); });
  }
  document.querySelectorAll('#matrisSec button').forEach(function (b) { b.onclick = function () { matris(b.dataset.m); }; });
  matris('egimli');

  // ---------------- Doğruluk sekmesi
  var O = V.ozet;
  $('#dogKpi').innerHTML = '<div><b>' + fmt(O.egimli.RMSE, 2) + ' / ' + fmt(O.egimsiz.RMSE, 2) + '</b><span>RMSE eğimli / eğimsiz (dk), 24 rota</span></div>' +
    '<div><b>' + fmt(O.egimli_uyumlu.RMSE, 2) + ' / ' + fmt(O.egimsiz_uyumlu.RMSE, 2) + '</b><span>RMSE, ' + O.egimli_uyumlu.n + ' uyumlu rota</span></div>' +
    '<div><b>' + O.egimli_yakin + '/' + O.egimli.n + '</b><span>rotada eğimli model Google\'a daha yakın</span></div>' +
    '<div><b>' + fmt(O.egimli.ME, 2) + '</b><span>ortalama hata eğimli (dk)</span></div>' +
    '<div><b>+%' + fmt(O.etki_ort, 1) + '</b><span>ortalama eğim etkisi</span></div>' +
    '<div><b>' + fmt(O.bacak.RMSE, 2) + '</b><span>RMSE, 3. grup rota bacakları (dk)</span></div>';
  var dt = $('#dogTablo tbody');
  V.dogrulama.features.forEach(function (f) {
    var p = f.properties, tr = document.createElement('tr'); if (p.uyum !== 'Uyumlu') tr.className = 'uyumsuz';
    tr.innerHTML = '<td>' + p.rota_id + (p.uyum !== 'Uyumlu' ? '<span class="rozet">uyumsuz</span>' : '') + '</td><td>' + p.durak.split(' (')[0] + ' → ' + kisa(p.cami) + '</td><td class="s">' + p.google_dk + '</td><td class="s">' + fmt(p.egimli_dk, 1) + '</td><td class="s">' + fmt(p.egimsiz_dk, 1) + '</td><td class="bek">bekl.</td>';
    tr.onclick = function () {
      if (!map.hasLayer(dogrulama)) dogrulama.addTo(map);
      var l = dogKatman[p.rota_id]; map.fitBounds(l.getBounds(), { maxZoom: 17, padding: [40, 40] }); l.openPopup(l.getCenter());
      dogrulama.setStyle(function (x) { return { weight: x.properties.rota_id === p.rota_id ? 6 : 3 }; });
      document.querySelectorAll('#dogTablo tbody tr').forEach(function (x) { x.classList.toggle('sec', x === tr); });
      lejantGuncelle();
    };
    dt.appendChild(tr);
  });
  var bt = $('#bacakTablo tbody');
  V.bacak.forEach(function (b) {
    var tr = document.createElement('tr'); if (b.uyum !== 'Uyumlu') tr.className = 'uyumsuz';
    tr.innerHTML = '<td>' + b.sira + '</td><td>' + b.bas + ' → ' + b.bit + (b.uyum !== 'Uyumlu' ? '<span class="rozet">uyumsuz</span>' : '') + '</td><td class="s">' + fmt(b.g3_egimli_dk, 1) + '</td><td class="s">' + b.google_dk + '</td><td class="s">' + fmt(b.g3_egimli_dk - b.google_dk, 1) + '</td>';
    tr.onclick = function () {
      var f = V.rotalar.rota_egimli_acik.features.filter(function (x) { return x.properties.sira === b.sira; })[0];
      if (!map.hasLayer(rotaKatman.rota_egimli_acik)) { rotaKatman.rota_egimli_acik.addTo(map); lejantGuncelle(); }
      map.fitBounds(L.geoJSON(f).getBounds(), { maxZoom: 17, padding: [30, 30] });
    };
    bt.appendChild(tr);
  });
  var trT = document.createElement('tr');
  trT.innerHTML = '<td></td><td><b>Toplam</b></td><td class="s"><b>' + fmt(O.bacak.g3_toplam, 1) + '</b></td><td class="s"><b>' + O.bacak.google_toplam + '</b></td><td class="s"><b>' + fmt(O.bacak.g3_toplam - O.bacak.google_toplam, 1) + '</b></td>';
  bt.appendChild(trT);

  // ---------------- GeoServer bağlantısı (WMS + WFS)
  var mod = $('#mod');
  function yerelMod(neden) { mod.className = 'mod yerel'; mod.textContent = A.modEtiketi || 'Yerel veri modu'; mod.title = neden; }
  if (A.zorlaYerel) { yerelMod('Yapılandırmada yerel mod seçildi'); }
  else {
    var gs = A.geoserver, ws = A.workspace;
    var img = new Image(), bitti = false;
    var zam = setTimeout(function () { if (!bitti) { bitti = true; yerelMod('GeoServer yanıt vermedi: ' + gs); } }, 3500);
    img.onload = function () {
      if (bitti) return; bitti = true; clearTimeout(zam);
      mod.className = 'mod gs'; mod.textContent = 'GeoServer bağlı (WMS)'; mod.title = gs + '/' + ws;
      A.wmsKatmanlari.forEach(function (k) {
        var l = L.tileLayer.wms(gs + '/' + ws + '/wms', { layers: ws + ':' + k.ad, format: 'image/png', transparent: true, version: '1.1.1', opacity: k.opaklik || 1, attribution: 'GeoServer · ' + ws });
        kontrol.addOverlay(l, '<span class="leaflet-control-layers-group-name">WMS</span> ' + k.baslik);
        if (k.acik) l.addTo(map);
      });
      // WFS ile cami sayısını denetle (aynı köken: www klasöründen açıldığında)
      if (location.pathname.indexOf('/geoserver/') >= 0) {
        fetch(gs + '/' + ws + '/ows?service=WFS&version=2.0.0&request=GetFeature&typeNames=' + ws + ':camiler&outputFormat=application/json&srsName=EPSG:4326')
          .then(function (r) { return r.json(); }).then(function (j) { mod.textContent = 'GeoServer bağlı (WMS + WFS: ' + j.features.length + ' cami)'; }).catch(function () {});
      }
    };
    img.onerror = function () { if (!bitti) { bitti = true; clearTimeout(zam); yerelMod('GeoServer WMS yanıtı alınamadı: ' + gs); } };
    img.src = gs + '/' + ws + '/wms?service=WMS&version=1.1.1&request=GetMap&layers=' + ws + ':camiler&styles=&bbox=28.92,41.0,28.98,41.03&width=8&height=8&srs=EPSG:4326&format=image/png&transparent=true&_=' + Date.now();
  }
  map.fitBounds(fatih.getBounds(), { padding: [10, 10] });
})();
