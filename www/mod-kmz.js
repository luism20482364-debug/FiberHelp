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
