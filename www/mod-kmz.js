// =========================================================================
// MOD-KMZ.JS - MÓDULO 3: DESPLIEGUE, PLANTA EXTERNA (OSP) Y EXPORTACIÓN KMZ
// =========================================================================
var kmzMap = null, isSatMode = true, layerStreets = null, layerSat = null;
var kmzActiveTia = 0, kmzActiveTool = 'NAP', kmzTracing = false;
var kmzRoutePts = [], kmzTempLine = null;
var kmzNodes = [], kmzRoutes = [], kmzLayersGroup = null, kmzUserMarker = null;

function renderKmzTiaPalette() {
  var pal = document.getElementById('kmzTiaPalette');
  if (!pal) return;
  pal.innerHTML = TIA_COLORS.map(function(c, idx) {
    var sel = idx === kmzActiveTia ? ' style="background:' + c.hex + '; color:' + c.text + '; border:2px solid #fff; transform:scale(1.06);"' : ' style="background:' + c.hex + '; color:' + c.text + '; border:2px solid transparent;"';
    return '<button type="button" class="tia-btn"' + sel + ' onclick="selectKmzTia(' + idx + ')">' + (idx + 1) + '-' + c.name.slice(0, 3) + '</button>';
  }).join('');
}

function selectKmzTia(idx) {
  kmzActiveTia = idx;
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
    container.innerHTML = "<div style='padding:25px; text-align:center; color:#f59e0b;'>Librería Leaflet no cargada.</div>";
    return;
  }

  if (kmzMap) {
    setTimeout(function() { kmzMap.invalidateSize(true); }, 250);
    return;
  }

  // Coordenadas iniciales: Santa Teresa del Tuy, Miranda
  kmzMap = L.map('kmzMap', { zoomControl: true, attributionControl: false }).setView(new Array(10.2345, -66.6590), 17);

  // Capa 1: Mapa Callejero Ultra-Rápido CartoDB Voyager (Sin bloqueo CORS ni Referer en Android)
  layerStreets = L.tileLayer('https://{s}about:sanitized{z}/{x}/{y}.png', {
    subdomains: 'abcd',
    maxZoom: 20,
    referrerPolicy: 'no-referrer'
  });

  // Capa 2: Satélite Esri World Imagery
  layerSat = L.tileLayer('https://arcgisonline.com{z}/{y}/{x}', {
    maxZoom: 19,
    referrerPolicy: 'no-referrer'
  });

  // Iniciar con Mapa Callejero rápido para carga instantánea y permitir alternar a Satélite
  layerStreets.addTo(kmzMap);
  isSatMode = false;

  kmzLayersGroup = L.layerGroup().addTo(kmzMap);
  kmzMap.on('click', onKmzMapClick);

  setTimeout(function() {
    kmzMap.invalidateSize(true);
    centerMapGps(true);
  }, 400);

  updateKmzSummary();
}

function toggleMapLayer() {
  if (!kmzMap) return;
  if (isSatMode) {
    kmzMap.removeLayer(layerSat);
    layerStreets.addTo(kmzMap);
  } else {
    kmzMap.removeLayer(layerStreets);
    layerSat.addTo(kmzMap);
  }
  isSatMode = !isSatMode;
}

function centerMapGps(silent) {
  if (!navigator.geolocation || !kmzMap) return;
  navigator.geolocation.getCurrentPosition(
    function(pos) {
      var lat = pos.coords.latitude, lng = pos.coords.longitude;
      kmzMap.setView(new Array(lat, lng), 18);
      if (kmzUserMarker) kmzMap.removeLayer(kmzUserMarker);
      kmzUserMarker = L.circleMarker(new Array(lat, lng), {
        radius: 8, fillColor: "#06b6d4", color: "#ffffff", weight: 3, opacity: 1, fillOpacity: 0.95
      }).addTo(kmzMap).bindPopup("<strong>Tu GPS Actual</strong><br>" + lat.toFixed(6) + ", " + lng.toFixed(6));
    },
    function() { if (!silent) alert("Activa el GPS para centrar tu ubicación."); },
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

function openCurrentCenterInGoogleMaps() {
  if (!kmzMap) return;
  var c = kmzMap.getCenter();
  window.open("https://google.com" + c.lat + "," + c.lng + "&zoom=19&basemap=satellite", "_blank");
}
function setKmzTool(tool) {
  if (kmzTracing) toggleRouteDrawing();
  kmzActiveTool = tool;
  document.getElementById('kmzSummaryBox').innerHTML = 'Modo activo: <strong>Colocar ' + tool + '</strong> (Hilo: <strong>' + TIA_COLORS.at(kmzActiveTia).name + '</strong>). Toca el mapa.';
}

function toggleRouteDrawing() {
  var btn = document.getElementById('btnTraceRoute');
  if (!kmzTracing) {
    kmzTracing = true;
    kmzRoutePts = [];
    btn.innerText = "✅ Finalizar Ruta";
    btn.style.background = "#f43f5e"; btn.style.color = "#fff";
    document.getElementById('kmzSummaryBox').innerHTML = "Toca varios puntos en el mapa para trazar la fibra y presiona <strong>Finalizar Ruta</strong>.";
  } else {
    kmzTracing = false;
    btn.innerText = "〰️ Iniciar Trazado Ruta";
    btn.style.background = "#10b981"; btn.style.color = "#020617";
    if (kmzRoutePts.length >= 2 && kmzMap) {
      var totalM = 0;
      for (var i = 1; i < kmzRoutePts.length; i++) {
        totalM += kmzMap.distance(kmzRoutePts.at(i - 1), kmzRoutePts.at(i));
      }
      kmzRoutes.push({
        id: Date.now(),
        name: "Tramo_" + (kmzRoutes.length + 1) + "_" + TIA_COLORS.at(kmzActiveTia).name,
        points: kmzRoutePts.slice(),
        colorIdx: kmzActiveTia,
        cableType: getSelectedCableName(),
        fiberCap: document.getElementById('kmzFiberCap').value,
        meters: totalM
      });
    }
    if (kmzTempLine && kmzMap) { kmzMap.removeLayer(kmzTempLine); kmzTempLine = null; }
    kmzRoutePts = [];
    redrawKmzMap();
  }
}

function onKmzMapClick(e) {
  var lat = e.latlng.lat, lng = e.latlng.lng;
  var tia = TIA_COLORS.at(kmzActiveTia);

  if (kmzTracing) {
    kmzRoutePts.push(new Array(lat, lng));
    if (kmzTempLine) kmzMap.removeLayer(kmzTempLine);
    kmzTempLine = L.polyline(kmzRoutePts, { color: tia.hex, weight: 4, dashArray: '6,6' }).addTo(kmzMap);
    return;
  }

  var countSame = kmzNodes.filter(function(n) { return n.type === kmzActiveTool; }).length + 1;
  var defaultName = kmzActiveTool + "-" + (countSame < 10 ? "0" + countSame : countSame);
  var name = prompt("Nombre para " + kmzActiveTool + " (Color " + tia.name + "):", defaultName);
  if (!name) return;

  kmzNodes.push({
    id: Date.now(),
    type: kmzActiveTool,
    name: name,
    lat: lat,
    lng: lng,
    colorIdx: kmzActiveTia,
    cableType: getSelectedCableName(),
    fiberCap: document.getElementById('kmzFiberCap').value,
    poleType: document.getElementById('kmzPoleType').value,
    hardware: document.getElementById('kmzHardware').value,
    reserveM: parseFloat(document.getElementById('kmzReserveM').value) || 0,
    cert: null
  });

  document.getElementById('kmzReserveM').value = "0";
  redrawKmzMap();
  refreshCertSelector();
}

function redrawKmzMap() {
  if (!kmzLayersGroup) return;
  kmzLayersGroup.clearLayers();

  kmzRoutes.forEach(function(r) {
    var tia = TIA_COLORS.at(r.colorIdx);
    L.polyline(r.points, { color: tia.hex, weight: 5 })
      .bindPopup('<strong>' + r.name + '</strong><br>Cable: ' + r.cableType + '<br>Tramo: <strong>' + r.meters.toFixed(1) + ' m</strong>')
      .addTo(kmzLayersGroup);
  });

  var sz = new Array(26, 26), anc = new Array(13, 13);
  kmzNodes.forEach(function(n) {
    var tia = TIA_COLORS.at(n.colorIdx);
    var badge = (n.reserveM > 0) ? 'R' : n.type.charAt(0);
    var iconHtml = '<div style="background:' + tia.hex + '; color:' + tia.text + '; border:2px solid #fff; border-radius:50%; width:26px; height:26px; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:11px;">' + badge + '</div>';
    var customIcon = L.divIcon({ html: iconHtml, className: '', iconSize: sz, iconAnchor: anc });
    L.marker(new Array(n.lat, n.lng), { icon: customIcon })
      .bindPopup('<strong>' + n.name + '</strong> (' + n.type + ')<br>Poste: ' + n.poleType + '<br>Herraje: ' + n.hardware + '<br>Reserva: ' + n.reserveM + ' m')
      .addTo(kmzLayersGroup);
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
  var sel = document.getElementById('certElementSelect'); if (!sel) return;
  var items = kmzNodes.filter(function(n) { return n.type === 'NAP' || n.type === 'MUFA'; });
  if (items.length === 0) {
    sel.innerHTML = '<option value="">(Ubica una NAP o Mufa en el mapa)</option>';
    document.getElementById('certPortsGrid').innerHTML = '';
    return;
  }
  sel.innerHTML = items.map(function(n) { return '<option value="' + n.id + '">' + n.name + ' (' + n.type + ')</option>'; }).join('');
  loadCertPorts();
}

function renderCertPortInputs() {
  var count = parseInt(document.getElementById('certPortCount').value) || 8, html = '';
  for (var i = 1; i <= count; i++) html += '<div><label>Puerto #' + i + ' (dBm)</label><input type="number" step="0.01" class="cert-port-val" data-port="' + i + '" placeholder="-20.50" /></div>';
  document.getElementById('certPortsGrid').innerHTML = html;
}

function loadCertPorts() {
  renderCertPortInputs();
  var id = parseInt(document.getElementById('certElementSelect').value);
  var node = kmzNodes.find(function(n) { return n.id === id; });
  if (!node || !node.cert) return;
  document.getElementById('certInputPower').value = node.cert.inputPower;
  var inputs = document.querySelectorAll('.cert-port-val');
  node.cert.ports.forEach(function(p, idx) { if (inputs.item(idx)) inputs.item(idx).value = p.val; });
}

function savePortCertification() {
  var id = parseInt(document.getElementById('certElementSelect').value);
  var node = kmzNodes.find(function(n) { return n.id === id; });
  if (!node) { alert("Selecciona una NAP o Mufa primero."); return; }
  var ports = [];
  document.querySelectorAll('.cert-port-val').forEach(function(inp) { ports.push({ port: inp.dataset.port, val: inp.value || '-' }); });
  node.cert = { inputPower: parseFloat(document.getElementById('certInputPower').value) || 0, ports: ports };
  redrawKmzMap();
  alert("✓ Certificación guardada en " + node.name);
}

function saveKmzProjectToLog() {
  if (kmzNodes.length === 0 && kmzRoutes.length === 0) { alert("Agrega puntos o rutas primero."); return; }
  var naps = kmzNodes.filter(function(n) { return n.type === 'NAP'; }).length;
  var mufas = kmzNodes.filter(function(n) { return n.type === 'MUFA'; }).length;
  var postes = kmzNodes.filter(function(n) { return n.type === 'POSTE'; }).length;
  var routeM = kmzRoutes.reduce(function(a, r) { return a + r.meters; }, 0);
  var resM = kmzNodes.reduce(function(a, n) { return a + (n.reserveM || 0); }, 0);
  var susp = kmzNodes.filter(function(n) { return (n.hardware || "").indexOf("Suspensión") !== -1; }).length;
  var ret = kmzNodes.filter(function(n) { return n.hardware === "Retención Simple"; }).length + (kmzNodes.filter(function(n) { return n.hardware === "Retención Doble"; }).length * 2);
  var title = prompt("Nombre del proyecto construido:", "Obra FTTH (" + naps + " NAPs)");
  if (!title) return;
  var entry = {
    id: Date.now(), type: "CONSTRUCCIÓN KMZ", date: new Date().toLocaleString(), title: title,
    details: "Obra: " + naps + " NAPs, " + mufas + " Mufas, " + postes + " Postes | Cable: " + routeM.toFixed(1) + " m + " + resM + " m cocas = " + (routeM + resM).toFixed(1) + " m total | Herrajes: " + susp + " Susp, " + ret + " Reten",
    photos: []
  };
  appLogs.unshift(entry);
  try { localStorage.setItem('fiberhelp_logs_v2', JSON.stringify(appLogs)); } catch (e) {}
  document.getElementById('globalLogCount').innerText = appLogs.length;
  alert("✓ Obra guardada en Bitácora Global.");
}

async function exportAndShareKmz() {
  if (kmzNodes.length === 0 && kmzRoutes.length === 0) { alert("Agrega puntos o rutas primero."); return; }
  var stylesKml = TIA_COLORS.map(function(c, idx) {
    return '<Style id="tia_' + idx + '"><IconStyle><color>' + c.kml + '</color><scale>1.2</scale><Icon><href>http://google.com</href></Icon></IconStyle><LineStyle><color>' + c.kml + '</color><width>4</width></LineStyle></Style>';
  }).join('');
  var placemarksKml = '';
  kmzNodes.forEach(function(n) {
    var tia = TIA_COLORS.at(n.colorIdx);
    placemarksKml += '<Placemark><name>' + n.name + '</name><styleUrl>#tia_' + n.colorIdx + '</styleUrl><description><![CDATA[<b>Elemento:</b> ' + n.type + '<br/><b>Hilo:</b> ' + tia.name + '<br/><b>Poste:</b> ' + n.poleType + '<br/><b>Herraje:</b> ' + n.hardware + '<br/><b>Reserva:</b> ' + n.reserveM + ' m]]></description><Point><coordinates>' + n.lng + ',' + n.lat + ',0</coordinates></Point></Placemark>';
  });
  kmzRoutes.forEach(function(r) {
    var coords = r.points.map(function(pt) { return pt.at(1) + ',' + pt.at(0) + ',0'; }).join(' ');
    placemarksKml += '<Placemark><name>' + r.name + ' (' + r.meters.toFixed(1) + ' m)</name><styleUrl>#tia_' + r.colorIdx + '</styleUrl><LineString><tessellate>1</tessellate><coordinates>' + coords + '</coordinates></LineString></Placemark>';
  });
  var kmlString = '<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://opengis.net"><Document><name>FiberHelp_AsBuilt</name>' + stylesKml + placemarksKml + '</Document></kml>';
  if (typeof JSZip !== 'undefined' && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Filesystem && window.Capacitor.Plugins.Share) {
    var zip = new JSZip(); zip.file("doc.kml", kmlString);
    var b64 = await zip.generateAsync({ type: "base64" });
    var s = await window.Capacitor.Plugins.Filesystem.writeFile({ path: "FiberHelp_Obra_" + Date.now() + ".kmz", data: b64, directory: 'CACHE' });
    await window.Capacitor.Plugins.Share.share({ title: "Archivo KMZ FiberHelp", url: s.uri });
  }
}

var origOpenViewKmz = openView;
openView = function(viewName) {
  origOpenViewKmz(viewName);
  if (viewName === 'kmz') initKmzMap();
};

renderKmzTiaPalette();
refreshCertSelector();
// =========================================================================
// AUTO-INYECCIÓN DE ESTILOS Y TARJETA DEL MÓDULO 3 EN EL INICIO
// =========================================================================
(function mountModule3CardAndStyles() {
  var st = document.createElement('style');
  st.innerHTML =
    ".tia-palette { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; margin-bottom: 10px; }" +
    ".tia-btn { border-radius: 8px; padding: 6px 2px; font-size: 0.68rem; font-weight: 800; text-align: center; cursor: pointer; }" +
    "#kmzMap { height: 330px; width: 100%; border-radius: 10px; border: 1px solid #334155; margin-bottom: 10px; z-index: 1; background: #0b1324; }";
  document.head.appendChild(st);

  var homeContainer = document.querySelector('#view-home .container');
  var logsBtn = homeContainer ? homeContainer.querySelector('button') : null;
  if (homeContainer && !document.getElementById('cardMod3')) {
    var card = document.createElement('div');
    card.id = 'cardMod3';
    card.className = 'mission-card';
    card.style.cssText = "border-color:#10b981; background:linear-gradient(145deg, rgba(15,23,42,0.92), rgba(6,78,59,0.88));";
    card.setAttribute('onclick', "openView('kmz')");
    card.innerHTML =
      '<div style="font-size:1.8rem;">🗺️</div>' +
      '<div>' +
        '<h3 style="margin:0 0 4px; color:#fff;">Módulo 3: Despliegue y KMZ</h3>' +
        '<p style="margin:0; font-size:0.78rem; color:#94a3b8;">Mapa, colores TIA, herrajes, reservas cocas, certificación y archivo .KMZ.</p>' +
      '</div>';
    if (logsBtn) homeContainer.insertBefore(card, logsBtn);
    else homeContainer.appendChild(card);
  }
})();
// =========================================================================
// MOTOR CARTOGRÁFICO GEORREFERENCIADO HD + ENLACE NATIVO GOOGLE MAPS (geo:)
// =========================================================================
var radarCenter = { lat: 10.2345, lng: -66.6590 };
var radarZoomMetersPerPx = 0.6; // Escala inicial: ~100m en pantalla
var radarUserPos = null;

openCurrentCenterInGoogleMaps = function() {
  var lat = radarUserPos ? radarUserPos.lat : radarCenter.lat;
  var lng = radarUserPos ? radarUserPos.lng : radarCenter.lng;
  // Esquema nativo geo: de Android que abre directo la app Google Maps del teléfono
  window.location.href = "geo:" + lat + "," + lng + "?q=" + lat + "," + lng + "(FiberHelp+OSP)";
};

initKmzMap = function() {
  var container = document.getElementById('kmzMap');
  if (!container) return;

  container.innerHTML =
    '<div style="position:relative; width:100%; height:330px; background:#07101f; border-radius:10px; overflow:hidden;">' +
      '<canvas id="ospRadarCanvas" width="360" height="330" style="width:100%; height:330px; display:block; touch-action:manipulation;"></canvas>' +
      '<div style="position:absolute; top:8px; right:8px; display:flex; flex-direction:column; gap:6px;">' +
        '<button type="button" onclick="zoomOspRadar(0.65)" style="width:34px; height:34px; border-radius:8px; border:1px solid #06b6d4; background:#0f172a; color:#fff; font-weight:bold; font-size:1.1rem;">+</button>' +
        '<button type="button" onclick="zoomOspRadar(1.45)" style="width:34px; height:34px; border-radius:8px; border:1px solid #06b6d4; background:#0f172a; color:#fff; font-weight:bold; font-size:1.1rem;">−</button>' +
      '</div>' +
      '<div id="radarCoordsHud" style="position:absolute; bottom:6px; left:8px; background:rgba(2,6,23,0.82); color:#38bdf8; padding:3px 8px; border-radius:6px; font-size:0.7rem; font-family:monospace;">Lat: 10.234500, Lon: -66.659000</div>' +
    '</div>';

  var canvas = document.getElementById('ospRadarCanvas');
  canvas.addEventListener('click', function(ev) {
    var rect = canvas.getBoundingClientRect();
    var px = (ev.clientX - rect.left) * (canvas.width / rect.width);
    var py = (ev.clientY - rect.top) * (canvas.height / rect.height);
    var latLng = pixelToLatLng(px, py, canvas.width, canvas.height);
    handleRadarTap(latLng.lat, latLng.lng);
  });

  drawOspRadar();
  centerMapGps(true);
};

function zoomOspRadar(factor) {
  radarZoomMetersPerPx = Math.max(0.15, Math.min(8.0, radarZoomMetersPerPx * factor));
  drawOspRadar();
}

function latLngToPixel(lat, lng, w, h) {
  var mPerDegLat = 111320;
  var mPerDegLng = 111320 * Math.cos(radarCenter.lat * Math.PI / 180);
  var dxMeters = (lng - radarCenter.lng) * mPerDegLng;
  var dyMeters = (radarCenter.lat - lat) * mPerDegLat;
  return {
    x: (w / 2) + (dxMeters / radarZoomMetersPerPx),
    y: (h / 2) + (dyMeters / radarZoomMetersPerPx)
  };
}

function pixelToLatLng(px, py, w, h) {
  var mPerDegLat = 111320;
  var mPerDegLng = 111320 * Math.cos(radarCenter.lat * Math.PI / 180);
  var dxMeters = (px - (w / 2)) * radarZoomMetersPerPx;
  var dyMeters = (py - (h / 2)) * radarZoomMetersPerPx;
  return {
    lat: radarCenter.lat - (dyMeters / mPerDegLat),
    lng: radarCenter.lng + (dxMeters / mPerDegLng)
  };
}

function calcGeoMeters(p1, p2) {
  var R = 6371000;
  var dLat = (p2.at(0) - p1.at(0)) * Math.PI / 180;
  var dLon = (p2.at(1) - p1.at(1)) * Math.PI / 180;
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(p1.at(0) * Math.PI / 180) * Math.cos(p2.at(0) * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function drawOspRadar() {
  var canvas = document.getElementById('ospRadarCanvas');
  if (!canvas) return;
  var ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;

  // Fondo cartográfico nocturno de alta visibilidad
  ctx.fillStyle = "#07101f";
  ctx.fillRect(0, 0, w, h);

  // Cuadrícula métrica cada 25 metros reales
  var stepPx = 25 / radarZoomMetersPerPx;
  ctx.strokeStyle = "#13233d";
  ctx.lineWidth = 1;
  for (var gx = (w / 2) % stepPx; gx < w; gx += stepPx) {
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
  }
  for (var gy = (h / 2) % stepPx; gy < h; gy += stepPx) {
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
  }

  // Brújula Norte
  ctx.fillStyle = "#38bdf8"; ctx.font = "bold 11px Arial";
  ctx.fillText("N ↑", 12, 18);
  ctx.fillStyle = "#94a3b8"; ctx.font = "10px monospace";
  ctx.fillText("Cuadrícula: 25m", 42, 18);

  // Rutas guardadas
  kmzRoutes.forEach(function(r) {
    var tia = TIA_COLORS.at(r.colorIdx);
    ctx.strokeStyle = tia.hex; ctx.lineWidth = 4;
    ctx.beginPath();
    r.points.forEach(function(pt, i) {
      var p = latLngToPixel(pt.at(0), pt.at(1), w, h);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  });

  // Ruta en trazado activo
  if (kmzTracing && kmzRoutePts.length > 0) {
    ctx.strokeStyle = TIA_COLORS.at(kmzActiveTia).hex; ctx.lineWidth = 3; ctx.setLineDash([6, 4]);
    ctx.beginPath();
    kmzRoutePts.forEach(function(pt, i) {
      var p = latLngToPixel(pt.at(0), pt.at(1), w, h);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Nodos (NAPs, Mufas, Postes)
  kmzNodes.forEach(function(n) {
    var p = latLngToPixel(n.lat, n.lng, w, h);
    var tia = TIA_COLORS.at(n.colorIdx);
    ctx.fillStyle = tia.hex;
    ctx.beginPath(); ctx.arc(p.x, p.y, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.stroke();

    ctx.fillStyle = tia.text; ctx.font = "bold 10px Arial"; ctx.textAlign = "center";
    ctx.fillText(n.reserveM > 0 ? "R" : n.type.charAt(0), p.x, p.y + 3.5);
    ctx.fillStyle = "#f8fafc"; ctx.font = "bold 9px Arial";
    ctx.fillText(n.name, p.x, p.y + 21);
    ctx.textAlign = "left";
  });

  // Marcador GPS del Técnico en vivo
  if (radarUserPos) {
    var up = latLngToPixel(radarUserPos.lat, radarUserPos.lng, w, h);
    ctx.fillStyle = "rgba(6, 182, 212, 0.25)";
    ctx.beginPath(); ctx.arc(up.x, up.y, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#06b6d4";
    ctx.beginPath(); ctx.arc(up.x, up.y, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.stroke();
  }

  var hud = document.getElementById('radarCoordsHud');
  if (hud) hud.innerText = "Lat: " + radarCenter.lat.toFixed(6) + ", Lon: " + radarCenter.lng.toFixed(6);
}

function handleRadarTap(lat, lng) {
  var tia = TIA_COLORS.at(kmzActiveTia);
  if (kmzTracing) {
    kmzRoutePts.push(new Array(lat, lng));
    drawOspRadar();
    return;
  }
  var countSame = kmzNodes.filter(function(n) { return n.type === kmzActiveTool; }).length + 1;
  var defaultName = kmzActiveTool + "-" + (countSame < 10 ? "0" + countSame : countSame);
  var name = prompt("Nombre para " + kmzActiveTool + " (" + tia.name + "):", defaultName);
  if (!name) return;

  kmzNodes.push({
    id: Date.now(), type: kmzActiveTool, name: name, lat: lat, lng: lng, colorIdx: kmzActiveTia,
    cableType: getSelectedCableName(), fiberCap: document.getElementById('kmzFiberCap').value,
    poleType: document.getElementById('kmzPoleType').value, hardware: document.getElementById('kmzHardware').value,
    reserveM: parseFloat(document.getElementById('kmzReserveM').value) || 0, cert: null
  });
  document.getElementById('kmzReserveM').value = "0";
  drawOspRadar(); updateKmzSummary(); refreshCertSelector();
}

toggleRouteDrawing = function() {
  var btn = document.getElementById('btnTraceRoute');
  if (!kmzTracing) {
    kmzTracing = true; kmzRoutePts = [];
    btn.innerText = "✅ Finalizar Ruta"; btn.style.background = "#f43f5e"; btn.style.color = "#fff";
  } else {
    kmzTracing = false;
    btn.innerText = "〰️ Iniciar Trazado Ruta"; btn.style.background = "#10b981"; btn.style.color = "#020617";
    if (kmzRoutePts.length >= 2) {
      var totalM = 0;
      for (var i = 1; i < kmzRoutePts.length; i++) totalM += calcGeoMeters(kmzRoutePts.at(i - 1), kmzRoutePts.at(i));
      kmzRoutes.push({
        id: Date.now(), name: "Tramo_" + (kmzRoutes.length + 1) + "_" + TIA_COLORS.at(kmzActiveTia).name,
        points: kmzRoutePts.slice(), colorIdx: kmzActiveTia, cableType: getSelectedCableName(),
        fiberCap: document.getElementById('kmzFiberCap').value, meters: totalM
      });
    }
    kmzRoutePts = [];
    drawOspRadar(); updateKmzSummary();
  }
};

redrawKmzMap = drawOspRadar;

centerMapGps = function(silent) {
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(function(pos) {
    radarUserPos = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    radarCenter = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    drawOspRadar();
  }, function() {
    if (!silent) alert("Activa el GPS para centrar tu posición.");
  }, { enableHighAccuracy: true, timeout: 8000 });
};
// =========================================================================
// MAPA OFFLINE INTERNO CON PROYECCIÓN EXACTA WEB MERCATOR (CERO DESFASE GPS)
// =========================================================================
var offlineMapDb = null;
var tileMemCache = {};
var offlineMapStyle = "streets";
var radarZoom = 17; // Zoom Web Mercator exacto (15, 16, 17, 18)

(function initOfflineMapDB() {
  if (!window.indexedDB) return;
  var req = indexedDB.open("FiberHelpOfflineMapsDB", 1);
  req.onupgradeneeded = function(e) {
    if (!e.target.result.objectStoreNames.contains("tiles")) {
      e.target.result.createObjectStore("tiles", { keyPath: "key" });
    }
  };
  req.onsuccess = function(e) {
    offlineMapDb = e.target.result;
    drawOspRadar();
  };
})();

// Conversión exacta Coordenada GPS -> Píxel Global Web Mercator (256px * 2^z)
function gpsToWorldPx(lat, lng, z) {
  var scale = 256 * Math.pow(2, z);
  var x = (lng + 180) / 360 * scale;
  var sinLat = Math.sin(lat * Math.PI / 180);
  var y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x: x, y: y };
}

// Conversión exacta Píxel Global Web Mercator -> Coordenada GPS
function worldPxToGps(wx, wy, z) {
  var scale = 256 * Math.pow(2, z);
  var lng = wx / scale * 360 - 180;
  var n = Math.PI - 2 * Math.PI * wy / scale;
  var lat = 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat: lat, lng: lng };
}

latLngToPixel = function(lat, lng, w, h) {
  var cWorld = gpsToWorldPx(radarCenter.lat, radarCenter.lng, radarZoom);
  var pWorld = gpsToWorldPx(lat, lng, radarZoom);
  return {
    x: (w / 2) + (pWorld.x - cWorld.x),
    y: (h / 2) + (pWorld.y - cWorld.y)
  };
};

pixelToLatLng = function(px, py, w, h) {
  var cWorld = gpsToWorldPx(radarCenter.lat, radarCenter.lng, radarZoom);
  var wx = cWorld.x + (px - (w / 2));
  var wy = cWorld.y + (py - (h / 2));
  return worldPxToGps(wx, wy, radarZoom);
};

zoomOspRadar = function(factor) {
  radarZoom = factor < 1 ? Math.min(18, radarZoom + 1) : Math.max(15, radarZoom - 1);
  drawOspRadar();
};

async function downloadZoneMapPackage() {
  var center = radarUserPos || radarCenter;
  var box = document.getElementById('kmzSummaryBox');
  var levels = new Array(15, 16, 17, 18);
  var queue = [];

  levels.forEach(function(z) {
    var wPx = gpsToWorldPx(center.lat, center.lng, z);
    var cx = Math.floor(wPx.x / 256);
    var cy = Math.floor(wPx.y / 256);
    var radius = (z >= 17) ? 3 : 2;
    for (var dx = -radius; dx <= radius; dx++) {
      for (var dy = -radius; dy <= radius; dy++) {
        queue.push({ z: z, x: cx + dx, y: cy + dy });
      }
    }
  });

  var okCount = 0;
  for (var i = 0; i < queue.length; i++) {
    var t = queue.at(i);
    if (box) box.innerHTML = "📥 Descargando mapa calibrado: <strong>" + (i + 1) + " / " + queue.length + "</strong> cuadros...";
    var url = (offlineMapStyle === "sat")
      ? "https://arcgisonline.com" + t.z + "/" + t.y + "/" + t.x
      : "https://cartocdn.com" + t.z + "/" + t.y + "/" + t.x + ".png";

    try {
      var res = await fetch(url);
      if (res.ok) {
        var blob = await res.blob();
        var key = offlineMapStyle + "_" + t.z + "_" + t.x + "_" + t.y;
        if (offlineMapDb) {
          offlineMapDb.transaction("tiles", "readwrite").objectStore("tiles").put({ key: key, blob: blob });
        }
        var img = new Image();
        img.src = URL.createObjectURL(blob);
        tileMemCache[key] = img;
        okCount++;
      }
    } catch (e) {}
  }

  if (box) {
    box.innerHTML = okCount > 0
      ? "✅ <strong>Paquete de Mapa Calibrado Guardado (" + okCount + " cuadros).</strong> Precisión GPS exacta sin internet."
      : "⚠️ Sin conexión para descargar cuadros. Verifica tu internet.";
  }
  drawOspRadar();
}

function getTileImageFromLocal(z, x, y) {
  var key = offlineMapStyle + "_" + z + "_" + x + "_" + y;
  if (tileMemCache[key]) return tileMemCache[key];
  if (offlineMapDb) {
    tileMemCache[key] = "loading";
    var req = offlineMapDb.transaction("tiles", "readonly").objectStore("tiles").get(key);
    req.onsuccess = function() {
      if (req.result && req.result.blob) {
        var img = new Image();
        img.onload = function() { drawOspRadar(); };
        img.src = URL.createObjectURL(req.result.blob);
        tileMemCache[key] = img;
      } else {
        delete tileMemCache[key];
      }
    };
  }
  return null;
}

toggleMapLayer = function() {
  offlineMapStyle = (offlineMapStyle === "streets") ? "sat" : "streets";
  alert("Capa activa: " + (offlineMapStyle === "sat" ? "Satélite" : "Calles") + ". Presiona '📥 Descargar Paquete de Mapa' si aún no la has descargado.");
  drawOspRadar();
};

(function addOfflineDownloadBtn() {
  var sumBox = document.getElementById('kmzSummaryBox');
  if (sumBox && !document.getElementById('btnDownloadZoneMap')) {
    var btn = document.createElement('button');
    btn.id = 'btnDownloadZoneMap';
    btn.type = 'button';
    btn.className = 'btn btn-cyan';
    btn.style.cssText = "margin-bottom:8px; padding:10px; font-size:0.84rem;";
    btn.innerHTML = "📥 Descargar Paquete de Mapa Local (Uso Offline)";
    btn.setAttribute('onclick', 'downloadZoneMapPackage()');
    sumBox.parentNode.insertBefore(btn, sumBox);
  }
})();

drawOspRadar = function() {
  var canvas = document.getElementById('ospRadarCanvas');
  if (!canvas) return;
  var ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;

  ctx.fillStyle = "#07101f";
  ctx.fillRect(0, 0, w, h);

  var cWorld = gpsToWorldPx(radarCenter.lat, radarCenter.lng, radarZoom);
  var topLeftWorldX = cWorld.x - (w / 2);
  var topLeftWorldY = cWorld.y - (h / 2);

  var minTileX = Math.floor(topLeftWorldX / 256);
  var maxTileX = Math.floor((topLeftWorldX + w) / 256);
  var minTileY = Math.floor(topLeftWorldY / 256);
  var maxTileY = Math.floor((topLeftWorldY + h) / 256);

  // Dibujar cuadros descargados en su coordenada exacta de 256x256 píxeles Web Mercator
  for (var tx = minTileX; tx <= maxTileX; tx++) {
    for (var ty = minTileY; ty <= maxTileY; ty++) {
      var drawX = Math.round((tx * 256) - topLeftWorldX);
      var drawY = Math.round((ty * 256) - topLeftWorldY);
      var img = getTileImageFromLocal(radarZoom, tx, ty);
      if (img && img !== "loading" && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, drawX, drawY, 256, 256);
      } else {
        ctx.strokeStyle = "#13233d";
        ctx.strokeRect(drawX, drawY, 256, 256);
      }
    }
  }

  // Rutas guardadas
  kmzRoutes.forEach(function(r) {
    var tia = TIA_COLORS.at(r.colorIdx);
    ctx.strokeStyle = tia.hex; ctx.lineWidth = 4;
    ctx.beginPath();
    r.points.forEach(function(pt, i) {
      var p = latLngToPixel(pt.at(0), pt.at(1), w, h);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  });

  // Ruta en trazado activo
  if (kmzTracing && kmzRoutePts.length > 0) {
    ctx.strokeStyle = TIA_COLORS.at(kmzActiveTia).hex; ctx.lineWidth = 3; ctx.setLineDash([6, 4]);
    ctx.beginPath();
    kmzRoutePts.forEach(function(pt, i) {
      var p = latLngToPixel(pt.at(0), pt.at(1), w, h);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Nodos (NAPs, Mufas, Postes)
  kmzNodes.forEach(function(n) {
    var p = latLngToPixel(n.lat, n.lng, w, h);
    var tia = TIA_COLORS.at(n.colorIdx);
    ctx.fillStyle = tia.hex;
    ctx.beginPath(); ctx.arc(p.x, p.y, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = tia.text; ctx.font = "bold 10px Arial"; ctx.textAlign = "center";
    ctx.fillText(n.reserveM > 0 ? "R" : n.type.charAt(0), p.x, p.y + 3.5);
    ctx.fillStyle = "#ffffff"; ctx.font = "bold 9px Arial";
    ctx.fillText(n.name, p.x, p.y + 21);
    ctx.textAlign = "left";
  });

  // Marcador GPS del Técnico en vivo
  if (radarUserPos) {
    var up = latLngToPixel(radarUserPos.lat, radarUserPos.lng, w, h);
    ctx.fillStyle = "rgba(6, 182, 212, 0.28)";
    ctx.beginPath(); ctx.arc(up.x, up.y, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#06b6d4";
    ctx.beginPath(); ctx.arc(up.x, up.y, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.stroke();
  }

  var hud = document.getElementById('radarCoordsHud');
  if (hud) hud.innerText = "Z" + radarZoom + " | Lat: " + radarCenter.lat.toFixed(6) + ", Lon: " + radarCenter.lng.toFixed(6);
};
// =========================================================================
// DESCARGADOR DE MAPAS CON ROTACIÓN DE SERVIDORES Y ANTI-BLOQUEO
// =========================================================================
downloadZoneMapPackage = async function() {
  var center = radarUserPos || radarCenter;
  var box = document.getElementById('kmzSummaryBox');
  var levels = new Array(15, 16, 17, 18);
  var queue = [];

  levels.forEach(function(z) {
    var wPx = gpsToWorldPx(center.lat, center.lng, z);
    var cx = Math.floor(wPx.x / 256);
    var cy = Math.floor(wPx.y / 256);
    var radius = (z >= 17) ? 2 : 1; // 68 cuadros clave (~1.5 km alrededor)
    for (var dx = -radius; dx <= radius; dx++) {
      for (var dy = -radius; dy <= radius; dy++) {
        queue.push({ z: z, x: cx + dx, y: cy + dy });
      }
    }
  });

  var subs = new Array("a", "b", "c", "d");
  var okCount = 0;

  for (var i = 0; i < queue.length; i++) {
    var t = queue.at(i);
    var sub = subs.at(i % 4);
    if (box) box.innerHTML = "📥 Descargando mapa local: <strong>" + (i + 1) + " / " + queue.length + "</strong> cuadros (" + okCount + " listos)...";

    var url = (offlineMapStyle === "sat")
      ? "https://arcgisonline.com" + t.z + "/" + t.y + "/" + t.x
      : "https://" + sub + "about:sanitized" + t.z + "/" + t.y + "/" + t.x + ".png";

    try {
      var res = await fetch(url, { referrerPolicy: "no-referrer" });
      if (res.ok) {
        var blob = await res.blob();
        var key = offlineMapStyle + "_" + t.z + "_" + t.x + "_" + t.y;
        if (offlineMapDb) {
          offlineMapDb.transaction("tiles", "readwrite").objectStore("tiles").put({ key: key, blob: blob });
        }
        var img = new Image();
        img.src = URL.createObjectURL(blob);
        tileMemCache[key] = img;
        okCount++;
      }
    } catch (e) {}

    // Pequeña pausa de 45ms para evitar bloqueo por exceso de velocidad del servidor
    await new Promise(function(r) { setTimeout(r, 45); });
  }

  if (box) {
    box.innerHTML = okCount > 0
      ? "✅ <strong>Mapa Local Guardado (" + okCount + " / " + queue.length + " cuadros).</strong> Listo para trabajar offline."
      : "⚠️ El servidor de mapas bloqueó la descarga. Prueba cambiar de capa (🛰️ Capas) o verifica tu red.";
  }
  drawOspRadar();
};
// =========================================================================
// DESCARGA NATIVA DE MAPAS EN ANDROID (SALTA BLOQUEO CORS DE WEBVIEW)
// =========================================================================
downloadZoneMapPackage = async function() {
  var center = radarUserPos || radarCenter;
  var box = document.getElementById('kmzSummaryBox');
  var levels = new Array(15, 16, 17, 18);
  var queue = [];

  levels.forEach(function(z) {
    var wPx = gpsToWorldPx(center.lat, center.lng, z);
    var cx = Math.floor(wPx.x / 256);
    var cy = Math.floor(wPx.y / 256);
    var radius = (z >= 17) ? 2 : 1;
    for (var dx = -radius; dx <= radius; dx++) {
      for (var dy = -radius; dy <= radius; dy++) {
        queue.push({ z: z, x: cx + dx, y: cy + dy });
      }
    }
  });

  var fs = (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Filesystem) ? window.Capacitor.Plugins.Filesystem : null;
  var subs = new Array("a", "b", "c", "d");
  var okCount = 0;

  for (var i = 0; i < queue.length; i++) {
    var t = queue.at(i);
    var sub = subs.at(i % 4);
    if (box) box.innerHTML = "📥 Descargando mapa nativo: <strong>" + (i + 1) + " / " + queue.length + "</strong> (" + okCount + " listos)...";

    var url = (offlineMapStyle === "sat")
      ? "https://arcgisonline.com" + t.z + "/" + t.y + "/" + t.x
      : "https://" + sub + "about:sanitized" + t.z + "/" + t.y + "/" + t.x + ".png";

    var fileName = "map_" + offlineMapStyle + "_" + t.z + "_" + t.x + "_" + t.y + ".png";
    var key = offlineMapStyle + "_" + t.z + "_" + t.x + "_" + t.y;

    try {
      if (fs && fs.downloadFile) {
        // Descarga nativa en Android (sin bloqueo CORS)
        var dl = await fs.downloadFile({ url: url, path: fileName, directory: 'DATA' });
        if (dl && dl.path) {
          var webSrc = window.Capacitor.convertFileSrc(dl.path);
          var img = new Image();
          img.src = webSrc;
          tileMemCache[key] = img;
          localStorage.setItem("tile_path_" + key, dl.path);
          okCount++;
        }
      } else {
        // Respaldo en navegador
        var imgDirect = new Image();
        imgDirect.src = url;
        tileMemCache[key] = imgDirect;
        okCount++;
      }
    } catch (e) {}
  }

  if (box) {
    box.innerHTML = okCount > 0
      ? "✅ <strong>Mapa Offline Guardado en Memoria (" + okCount + " / " + queue.length + " cuadros).</strong> Ya puedes ver calles y trabajar sin internet."
      : "⚠️ No se pudo descargar. Prueba tocar '🛰️ Capas' para cambiar entre Calles y Satélite.";
  }
  drawOspRadar();
};

// Cargar automáticamente desde memoria interna los cuadros guardados anteriormente
getTileImageFromLocal = function(z, x, y) {
  var key = offlineMapStyle + "_" + z + "_" + x + "_" + y;
  if (tileMemCache[key]) return tileMemCache[key];

  var savedPath = localStorage.getItem("tile_path_" + key);
  if (savedPath && window.Capacitor && window.Capacitor.convertFileSrc) {
    var img = new Image();
    img.onload = function() { drawOspRadar(); };
    img.src = window.Capacitor.convertFileSrc(savedPath);
    tileMemCache[key] = img;
    return img;
  }
  return null;
};
// =========================================================================
// IMPORTADOR DE ARCHIVOS .KML Y .KMZ DESDE GOOGLE EARTH / APPS DE MAPAS
// =========================================================================
(function injectKmlImporterUi() {
  var sumBox = document.getElementById('kmzSummaryBox');
  if (!sumBox || document.getElementById('kmlFileInput')) return;

  var fileInp = document.createElement('input');
  fileInp.type = 'file';
  fileInp.id = 'kmlFileInput';
  fileInp.accept = '.kml,.kmz,application/vnd.google-earth.kml+xml,application/vnd.google-earth.kmz';
  fileInp.style.display = 'none';
  fileInp.onchange = function(e) { handleKmlKmzImport(e); };
  document.body.appendChild(fileInp);

  var btnImport = document.createElement('button');
  btnImport.type = 'button';
  btnImport.className = 'btn btn-violet';
  btnImport.style.cssText = "margin-bottom:8px; padding:11px; font-size:0.85rem;";
  btnImport.innerHTML = "📂 Importar .KML / .KMZ (Desde Google Earth / Mapas)";
  btnImport.setAttribute('onclick', "document.getElementById('kmlFileInput').click()");
  sumBox.parentNode.insertBefore(btnImport, sumBox);
})();

async function handleKmlKmzImport(e) {
  var file = e.target.files.item(0);
  if (!file) return;

  try {
    var kmlText = "";
    if (file.name.toLowerCase().endsWith(".kmz") && typeof JSZip !== 'undefined') {
      var zip = await JSZip.loadAsync(file);
      var kmlFile = null;
      zip.forEach(function(relPath, zipEntry) {
        if (relPath.toLowerCase().endsWith(".kml") && !kmlFile) kmlFile = zipEntry;
      });
      if (!kmlFile) { alert("El archivo .KMZ no contiene ningún mapa .KML válido."); return; }
      kmlText = await kmlFile.async("string");
    } else {
      kmlText = await file.text();
    }

    var parser = new DOMParser();
    var xmlDoc = parser.parseFromString(kmlText, "text/xml");
    var placemarks = xmlDoc.getElementsByTagName("Placemark");

    var addedNodes = 0, addedRoutes = 0;

    for (var i = 0; i < placemarks.length; i++) {
      var pm = placemarks.item(i);
      var nameEl = pm.getElementsByTagName("name").item(0);
      var rawName = nameEl ? nameEl.textContent.trim() : ("Punto_" + (i + 1));

      // Verificar si es una Ruta (LineString)
      var lineEl = pm.getElementsByTagName("LineString").item(0);
      if (lineEl) {
        var coordsEl = lineEl.getElementsByTagName("coordinates").item(0);
        if (coordsEl) {
          var pts = coordsEl.textContent.trim().split(/\s+/).map(function(pair) {
            var parts = pair.split(",");
            return new Array(parseFloat(parts.at(1)), parseFloat(parts.at(0)));
          }).filter(function(p) { return !isNaN(p.at(0)) && !isNaN(p.at(1)); });

          if (pts.length >= 2) {
            var totalM = 0;
            for (var k = 1; k < pts.length; k++) totalM += calcGeoMeters(pts.at(k - 1), pts.at(k));
            kmzRoutes.push({
              id: Date.now() + i,
              name: rawName,
              points: pts,
              colorIdx: kmzActiveTia,
              cableType: getSelectedCableName(),
              fiberCap: document.getElementById('kmzFiberCap').value,
              meters: totalM
            });
            addedRoutes++;
          }
        }
        continue;
      }

      // Verificar si es un Punto (Point: NAP, Mufa o Poste)
      var pointEl = pm.getElementsByTagName("Point").item(0);
      if (pointEl) {
        var pCoords = pointEl.getElementsByTagName("coordinates").item(0);
        if (pCoords) {
          var cParts = pCoords.textContent.trim().split(",");
          var lng = parseFloat(cParts.at(0)), lat = parseFloat(cParts.at(1));
          if (!isNaN(lat) && !isNaN(lng)) {
            var detectedType = "POSTE";
            if (/nap|caja|cto/i.test(rawName)) detectedType = "NAP";
            else if (/mufa|empalme|manga/i.test(rawName)) detectedType = "MUFA";

            kmzNodes.push({
              id: Date.now() + i,
              type: detectedType,
              name: rawName,
              lat: lat,
              lng: lng,
              colorIdx: kmzActiveTia,
              cableType: getSelectedCableName(),
              fiberCap: document.getElementById('kmzFiberCap').value,
              poleType: document.getElementById('kmzPoleType').value,
              hardware: document.getElementById('kmzHardware').value,
              reserveM: 0,
              cert: null
            });
            addedNodes++;
          }
        }
      }
    }

    if (kmzNodes.length > 0) {
      radarCenter = { lat: kmzNodes.at(0).lat, lng: kmzNodes.at(0).lng };
    } else if (kmzRoutes.length > 0) {
      radarCenter = { lat: kmzRoutes.at(0).points.at(0).at(0), lng: kmzRoutes.at(0).points.at(0).at(1) };
    }

    drawOspRadar();
    updateKmzSummary();
    refreshCertSelector();
    alert("✅ Importación exitosa:\n• " + addedNodes + " puntos (NAPs/Mufas/Postes)\n• " + addedRoutes + " rutas de fibra calculadas en metros.");
  } catch (err) {
    alert("Error al leer el archivo KML/KMZ: " + err.message);
  }
  e.target.value = "";
}
