// =========================================================================
// MOD-KMZ.JS - MÓDULO 3: DESPLIEGUE, PLANTA EXTERNA (OSP) Y EXPORTACIÓN KMZ
// =========================================================================
var map = null, isSatellite = true, osmLayer = null, satLayer = null;
var activeTiaIdx = 0, activeTool = 'NAP', isTracingRoute = false;
var currentRoutePoints = [], currentRoutePolyline = null;
var kmzNodes = [], kmzRoutes = [], mapLayersGroup = null, userGpsMarker = null;

function renderKmzTiaPalette() {
  var pal = document.getElementById('kmzTiaPalette');
  if (!pal) return;
  pal.innerHTML = TIA_COLORS.map(function(c, idx) {
    var sel = idx === activeTiaIdx ? ' selected' : '';
    return '<button type="button" class="tia-btn' + sel + '" style="background:' + c.hex + '; color:' + c.text + ';" onclick="selectKmzTia(' + idx + ')">' + (idx + 1) + '-' + c.name.slice(0, 3) + '</button>';
  }).join('');
}

function selectKmzTia(idx) {
  activeTiaIdx = idx;
  renderKmzTiaPalette();
}

function toggleCustomCable() {
  var v = document.getElementById('kmzCableType').value;
  var box = document.getElementById('kmzCustomCableBox');
  if (box) box.style.display = (v === 'Personalizado') ? 'block' : 'none';
}

function getSelectedCableName() {
  var sel = document.getElementById('kmzCableType').value;
  return sel === 'Personalizado'
    ? (document.getElementById('kmzCustomCableText').value.trim() || "Fibra Personalizada")
    : sel;
}

function initKmzMap() {
  var container = document.getElementById('kmzMap');
  if (!container) return;
  container.style.height = "330px";
  container.style.width = "100%";

  if (typeof L === 'undefined') {
    container.innerHTML = "<div style='padding:20px; text-align:center; color:#f59e0b;'>Motor de mapa no disponible.</div>";
    return;
  }

  if (map) {
    setTimeout(function() { map.invalidateSize(true); }, 200);
    return;
  }

  // Coordenadas iniciales: Santa Teresa del Tuy, Miranda
  map = L.map('kmzMap', { zoomControl: true, attributionControl: false }).setView(new Array(10.2345, -66.6590), 17);

  // Malla cartográfica base (garantiza visibilidad incluso sin cobertura celular)
  var GridCanvas = L.GridLayer.extend({
    createTile: function(coords) {
      var tile = document.createElement('canvas');
      var size = this.getTileSize();
      tile.width = size.x; tile.height = size.y;
      var ctx = tile.getContext('2d');
      ctx.fillStyle = "#0b1324"; ctx.fillRect(0, 0, size.x, size.y);
      ctx.strokeStyle = "#1e293b"; ctx.lineWidth = 1; ctx.strokeRect(0, 0, size.x, size.y);
      return tile;
    }
  });
  new GridCanvas({ zIndex: 1 }).addTo(map);

  // Descarga de mosaicos vía fetch() para evitar bloqueos de WebView Android
  var FetchTileLayer = L.TileLayer.extend({
    createTile: function(coords, done) {
      var tile = document.createElement('img');
      tile.style.width = "256px"; tile.style.height = "256px";
      var url = this.getTileUrl(coords);
      fetch(url)
        .then(function(res) { return res.blob(); })
        .then(function(blob) { tile.src = URL.createObjectURL(blob); done(null, tile); })
        .catch(function(err) { done(err, tile); });
      return tile;
    }
  });

  satLayer = new FetchTileLayer('https://arcgisonline.com{z}/{y}/{x}', { maxZoom: 19, zIndex: 2 });
  osmLayer = new FetchTileLayer('https://openstreetmap.org{z}/{x}/{y}.png', { maxZoom: 19, zIndex: 2 });

  satLayer.addTo(map);
  isSatellite = true;

  mapLayersGroup = L.layerGroup().addTo(map);
  map.on('click', onMapClick);

  setTimeout(function() {
    map.invalidateSize(true);
    centerMapGps(true);
  }, 350);

  updateKmzSummary();
}

function toggleMapLayer() {
  if (!map) return;
  if (isSatellite) { map.removeLayer(satLayer); osmLayer.addTo(map); }
  else { map.removeLayer(osmLayer); satLayer.addTo(map); }
  isSatellite = !isSatellite;
}

function centerMapGps(silent) {
  if (!navigator.geolocation || !map) return;
  navigator.geolocation.getCurrentPosition(
    function(pos) {
      var lat = pos.coords.latitude, lng = pos.coords.longitude;
      map.setView(new Array(lat, lng), 18);
      if (userGpsMarker) map.removeLayer(userGpsMarker);
      userGpsMarker = L.circleMarker(new Array(lat, lng), {
        radius: 8, fillColor: "#06b6d4", color: "#ffffff", weight: 3, opacity: 1, fillOpacity: 0.95
      }).addTo(map).bindPopup("<strong>Tu Ubicación GPS</strong><br>" + lat.toFixed(6) + ", " + lng.toFixed(6));
    },
    function() { if (!silent) alert("Activa el GPS para centrar tu ubicación."); },
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

function setKmzTool(tool) {
  if (isTracingRoute) toggleRouteDrawing();
  activeTool = tool;
  document.getElementById('kmzSummaryBox').innerHTML = 'Modo activo: <strong>Colocar ' + tool + '</strong> (Hilo: <strong>' + TIA_COLORS.at(activeTiaIdx).name + '</strong>). Toca el mapa.';
}

function toggleRouteDrawing() {
  var btn = document.getElementById('btnTraceRoute');
  if (!isTracingRoute) {
    isTracingRoute = true;
    currentRoutePoints = [];
    btn.innerText = "✅ Finalizar Ruta";
    btn.style.background = "#f43f5e"; btn.style.color = "#fff";
    document.getElementById('kmzSummaryBox').innerHTML = "Toca varios puntos sobre el mapa para trazar la fibra y luego presiona <strong>Finalizar Ruta</strong>.";
  } else {
    isTracingRoute = false;
    btn.innerText = "〰️ Iniciar Trazado Ruta";
    btn.style.background = "#10b981"; btn.style.color = "#020617";
    if (currentRoutePoints.length >= 2 && map) {
      var totalM = 0;
      for (var i = 1; i < currentRoutePoints.length; i++) {
        totalM += map.distance(currentRoutePoints.at(i - 1), currentRoutePoints.at(i));
      }
      kmzRoutes.push({
        id: Date.now(),
        name: "Tramo_" + (kmzRoutes.length + 1) + "_" + TIA_COLORS.at(activeTiaIdx).name,
        points: currentRoutePoints.slice(),
        colorIdx: activeTiaIdx,
        cableType: getSelectedCableName(),
        fiberCap: document.getElementById('kmzFiberCap').value,
        meters: totalM
      });
    }
    if (currentRoutePolyline && map) { map.removeLayer(currentRoutePolyline); currentRoutePolyline = null; }
    currentRoutePoints = [];
    redrawKmzMap();
  }
}
function onMapClick(e) {
  var lat = e.latlng.lat, lng = e.latlng.lng;
  var tia = TIA_COLORS.at(activeTiaIdx);

  if (isTracingRoute) {
    currentRoutePoints.push(new Array(lat, lng));
    if (currentRoutePolyline) map.removeLayer(currentRoutePolyline);
    currentRoutePolyline = L.polyline(currentRoutePoints, { color: tia.hex, weight: 4, dashArray: '6,6' }).addTo(map);
    return;
  }

  var countSame = kmzNodes.filter(function(n) { return n.type === activeTool; }).length + 1;
  var defaultName = activeTool + "-" + (countSame < 10 ? "0" + countSame : countSame);
  var name = prompt("Nombre para " + activeTool + " (Color " + tia.name + "):", defaultName);
  if (!name) return;

  kmzNodes.push({
    id: Date.now(),
    type: activeTool,
    name: name,
    lat: lat,
    lng: lng,
    colorIdx: activeTiaIdx,
    cableType: getSelectedCableName(),
    fiberCap: document.getElementById('kmzFiberCap').value,
    poleType: document.getElementById('kmzPoleType') ? document.getElementById('kmzPoleType').value : "Concreto 12m",
    hardware: document.getElementById('kmzHardware') ? document.getElementById('kmzHardware').value : "Suspensión (Paso)",
    reserveM: document.getElementById('kmzReserveM') ? (parseFloat(document.getElementById('kmzReserveM').value) || 0) : 0,
    cert: null
  });

  if (document.getElementById('kmzReserveM')) document.getElementById('kmzReserveM').value = "0";
  redrawKmzMap();
  refreshCertSelector();
}

function redrawKmzMap() {
  if (!mapLayersGroup) return;
  mapLayersGroup.clearLayers();

  kmzRoutes.forEach(function(r) {
    var tia = TIA_COLORS.at(r.colorIdx);
    L.polyline(r.points, { color: tia.hex, weight: 5 })
      .bindPopup('<strong>' + r.name + '</strong><br>Cable: ' + r.cableType + ' (' + r.fiberCap + ')<br>Tramo: <strong>' + r.meters.toFixed(1) + ' m</strong>')
      .addTo(mapLayersGroup);
  });

  var sz = new Array(26, 26), anc = new Array(13, 13);
  kmzNodes.forEach(function(n) {
    var tia = TIA_COLORS.at(n.colorIdx);
    var badge = (n.reserveM && n.reserveM > 0) ? 'R' : n.type.charAt(0);
    var iconHtml = '<div style="background:' + tia.hex + '; color:' + tia.text + '; border:2px solid #fff; border-radius:50%; width:26px; height:26px; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:11px;">' + badge + '</div>';
    var customIcon = L.divIcon({ html: iconHtml, className: '', iconSize: sz, iconAnchor: anc });
    var certText = n.cert ? '<br><strong>Certificado:</strong> Entrada ' + n.cert.inputPower + ' dBm' : '';
    L.marker(new Array(n.lat, n.lng), { icon: customIcon })
      .bindPopup('<strong>' + n.name + '</strong> (' + n.type + ')<br>Poste: ' + n.poleType + '<br>Herraje: ' + n.hardware + '<br>Reserva: ' + n.reserveM + ' m' + certText)
      .addTo(mapLayersGroup);
  });

  updateKmzSummary();
}

function updateKmzSummary() {
  var naps = kmzNodes.filter(function(n) { return n.type === 'NAP'; }).length;
  var mufas = kmzNodes.filter(function(n) { return n.type === 'MUFA'; }).length;
  var postes = kmzNodes.filter(function(n) { return n.type === 'POSTE'; }).length;
  var routeM = kmzRoutes.reduce(function(acc, r) { return acc + r.meters; }, 0);
  var resM = kmzNodes.reduce(function(acc, n) { return acc + (n.reserveM || 0); }, 0);
  var susp = kmzNodes.filter(function(n) { return (n.hardware || "").indexOf("Suspensión") !== -1; }).length;
  var ret = kmzNodes.filter(function(n) { return n.hardware === "Retención Simple"; }).length + (kmzNodes.filter(function(n) { return n.hardware === "Retención Doble"; }).length * 2);

  var box = document.getElementById('kmzSummaryBox');
  if (box) {
    box.innerHTML =
      '<div><strong>Infraestructura:</strong> ' + naps + ' NAPs • ' + mufas + ' Mufas • ' + postes + ' Postes</div>' +
      '<div><strong>Cable Real:</strong> ' + routeM.toFixed(1) + ' m + <strong>' + resM + ' m</strong> cocas = <strong style="color:#10b981;">' + (routeM + resM).toFixed(1) + ' m</strong></div>' +
      '<div style="color:#38bdf8;"><strong>Herrajes BOM:</strong> ' + susp + ' Suspensión • ' + ret + ' Retenciones</div>';
  }
}

function clearKmzElements() {
  if (!confirm("¿Borrar todos los puntos y rutas del mapa?")) return;
  kmzNodes = []; kmzRoutes = []; redrawKmzMap(); refreshCertSelector();
}

function refreshCertSelector() {
  var sel = document.getElementById('certElementSelect');
  if (!sel) return;
  var items = kmzNodes.filter(function(n) { return n.type === 'NAP' || n.type === 'MUFA'; });
  if (items.length === 0) {
    sel.innerHTML = '<option value="">(Primero ubica una NAP o Mufa en el mapa)</option>';
    document.getElementById('certPortsGrid').innerHTML = '';
    return;
  }
  sel.innerHTML = items.map(function(n) {
    return '<option value="' + n.id + '">' + n.name + ' (' + n.type + ' - ' + TIA_COLORS.at(n.colorIdx).name + ')</option>';
  }).join('');
  loadCertPorts();
}

function renderCertPortInputs() {
  var count = parseInt(document.getElementById('certPortCount').value) || 8;
  var html = '';
  for (var i = 1; i <= count; i++) {
    html += '<div><label>Puerto/Salida #' + i + ' (dBm)</label><input type="number" step="0.01" class="cert-port-val" data-port="' + i + '" placeholder="-20.50" /></div>';
  }
  document.getElementById('certPortsGrid').innerHTML = html;
}

function loadCertPorts() {
  renderCertPortInputs();
  var id = parseInt(document.getElementById('certElementSelect').value);
  var node = kmzNodes.find(function(n) { return n.id === id; });
  if (!node || !node.cert) return;
  document.getElementById('certInputPower').value = node.cert.inputPower;
  document.getElementById('certPortCount').value = node.cert.ports.length;
  renderCertPortInputs();
  var inputs = document.querySelectorAll('.cert-port-val');
  node.cert.ports.forEach(function(p, idx) { if (inputs.item(idx)) inputs.item(idx).value = p.val; });
}

function savePortCertification() {
  var id = parseInt(document.getElementById('certElementSelect').value);
  var node = kmzNodes.find(function(n) { return n.id === id; });
  if (!node) { alert("Selecciona una NAP o Mufa primero."); return; }
  var inputPower = parseFloat(document.getElementById('certInputPower').value) || 0;
  var ports = [];
  document.querySelectorAll('.cert-port-val').forEach(function(inp) { ports.push({ port: inp.dataset.port, val: inp.value || '-' }); });
  node.cert = { inputPower: inputPower, ports: ports };
  redrawKmzMap();
  alert("✓ Certificación óptica guardada en " + node.name + ".");
}

function saveKmzProjectToLog() {
  if (kmzNodes.length === 0 && kmzRoutes.length === 0) { alert("Agrega puntos o rutas antes de guardar."); return; }
  var naps = kmzNodes.filter(function(n) { return n.type === 'NAP'; }).length;
  var mufas = kmzNodes.filter(function(n) { return n.type === 'MUFA'; }).length;
  var postes = kmzNodes.filter(function(n) { return n.type === 'POSTE'; }).length;
  var routeM = kmzRoutes.reduce(function(a, r) { return a + r.meters; }, 0);
  var resM = kmzNodes.reduce(function(a, n) { return a + (n.reserveM || 0); }, 0);
  var susp = kmzNodes.filter(function(n) { return (n.hardware || "").indexOf("Suspensión") !== -1; }).length;
  var ret = kmzNodes.filter(function(n) { return n.hardware === "Retención Simple"; }).length + (kmzNodes.filter(function(n) { return n.hardware === "Retención Doble"; }).length * 2);

  var projTitle = prompt("Nombre del proyecto o tramo construido:", "Obra FTTH (" + naps + " NAPs)");
  if (!projTitle) return;

  var entry = {
    id: Date.now(),
    type: "CONSTRUCCIÓN KMZ",
    date: new Date().toLocaleString(),
    title: projTitle,
    details: "Infraestructura: " + naps + " NAPs, " + mufas + " Mufas, " + postes + " Postes | Cable Tendido: " + routeM.toFixed(1) + " m + " + resM + " m cocas = " + (routeM + resM).toFixed(1) + " m total | Herrajes: " + susp + " Suspensión, " + ret + " Retención",
    photos: []
  };
  persistNewEntry(entry, false);
  if (typeof supabaseFetch === "function") {
    supabaseFetch("cloud_logs", "POST", { id: entry.id, type: entry.type, date_str: entry.date, title: entry.title, details: entry.details });
  }
}

async function exportAndShareKmz() {
  if (kmzNodes.length === 0 && kmzRoutes.length === 0) { alert("Agrega puntos o rutas primero."); return; }
  var stylesKml = TIA_COLORS.map(function(c, idx) {
    return '<Style id="tia_' + idx + '"><IconStyle><color>' + c.kml + '</color><scale>1.2</scale><Icon><href>http://google.com</href></Icon></IconStyle><LineStyle><color>' + c.kml + '</color><width>4</width></LineStyle></Style>';
  }).join('');
  var placemarksKml = '';
  kmzNodes.forEach(function(n) {
    var tia = TIA_COLORS.at(n.colorIdx);
    var certHtml = n.cert ? '<br/><b>Entrada:</b> ' + n.cert.inputPower + ' dBm<br/>' + n.cert.ports.map(function(p) { return 'P' + p.port + ': ' + p.val + ' dBm'; }).join(' | ') : '';
    placemarksKml += '<Placemark><name>' + n.name + '</name><styleUrl>#tia_' + n.colorIdx + '</styleUrl><description><![CDATA[<b>Elemento:</b> ' + n.type + '<br/><b>Hilo TIA:</b> ' + tia.name + '<br/><b>Cable:</b> ' + n.cableType + '<br/><b>Poste:</b> ' + n.poleType + '<br/><b>Herraje:</b> ' + n.hardware + '<br/><b>Reserva:</b> ' + n.reserveM + ' m' + certHtml + ']]></description><Point><coordinates>' + n.lng + ',' + n.lat + ',0</coordinates></Point></Placemark>';
  });
  kmzRoutes.forEach(function(r) {
    var tia = TIA_COLORS.at(r.colorIdx);
    var coords = r.points.map(function(pt) { return pt.at(1) + ',' + pt.at(0) + ',0'; }).join(' ');
    placemarksKml += '<Placemark><name>' + r.name + ' (' + r.meters.toFixed(1) + ' m)</name><styleUrl>#tia_' + r.colorIdx + '</styleUrl><description><![CDATA[<b>Cable:</b> ' + r.cableType + '<br/><b>Longitud:</b> ' + r.meters.toFixed(1) + ' m]]></description><LineString><tessellate>1</tessellate><coordinates>' + coords + '</coordinates></LineString></Placemark>';
  });
  var kmlString = '<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://opengis.net"><Document><name>FiberHelp_AsBuilt_FTTH</name>' + stylesKml + placemarksKml + '</Document></kml>';
  if (typeof JSZip !== 'undefined') {
    var zip = new JSZip(); zip.file("doc.kml", kmlString);
    var base64Kmz = await zip.generateAsync({ type: "base64" });
    shareBinaryFile("FiberHelp_AsBuilt_" + new Date().toISOString().slice(0, 10) + ".kmz", base64Kmz, "application/vnd.google-earth.kmz");
  } else {
    shareBinaryFile("FiberHelp_AsBuilt_" + new Date().toISOString().slice(0, 10) + ".kml", btoa(unescape(encodeURIComponent(kmlString))), "application/vnd.google-earth.kml+xml");
  }
}
