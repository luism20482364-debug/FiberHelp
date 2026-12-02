var TIA_COLORS = [
  { name: "Azul", hex: "#0057B8", kml: "ffb85700", text: "#fff" },
  { name: "Naranja", hex: "#FF6A13", kml: "ff136aff", text: "#fff" },
  { name: "Verde", hex: "#009A44", kml: "ff449a00", text: "#fff" },
  { name: "Marrón", hex: "#6E473B", kml: "ff3b476e", text: "#fff" },
  { name: "Gris", hex: "#7C878E", kml: "ff8e877c", text: "#fff" },
  { name: "Blanco", hex: "#FFFFFF", kml: "ffffffff", text: "#000" },
  { name: "Rojo", hex: "#D50032", kml: "ff3200d5", text: "#fff" },
  { name: "Negro", hex: "#111111", kml: "ff111111", text: "#fff" },
  { name: "Amarillo", hex: "#FFD100", kml: "ff00d1ff", text: "#000" },
  { name: "Violeta", hex: "#753BBD", kml: "ffbd3b75", text: "#fff" },
  { name: "Rosa", hex: "#F57EB6", kml: "ffb67ef5", text: "#000" },
  { name: "Aqua", hex: "#00B5E2", kml: "ffe2b500", text: "#000" }
];

var appLogs = [];
try { appLogs = JSON.parse(localStorage.getItem('fiberhelp_logs_v2') || '[]'); } catch (e) { appLogs = []; }

function openView(viewName) {
  document.querySelectorAll('.view-screen').forEach(function(v) { v.classList.remove('active'); });
  var target = document.getElementById('view-' + viewName);
  if (target) target.classList.add('active');
  window.scrollTo(0, 0);
  if (viewName === 'kmz') initKmzMap();
  if (viewName === 'logs') renderGlobalLogs();
}

function updateLogBadge() {
  var el = document.getElementById('globalLogCount');
  if (el) el.innerText = appLogs.length;
}

function fillGps(inputId) {
  var el = document.getElementById(inputId);
  if (!navigator.geolocation) { alert("GPS no soportado."); return; }
  el.value = "Buscando satélites...";
  navigator.geolocation.getCurrentPosition(
    function(pos) { el.value = pos.coords.latitude.toFixed(6) + ", " + pos.coords.longitude.toFixed(6); },
    function() { el.value = ""; alert("Activa el GPS y concede permisos de ubicación."); },
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

function getTiaInfo(n) {
  var fiberIdx = (n - 1) % 12;
  var tubeNum = Math.floor((n - 1) / 12) + 1;
  var tubeColorIdx = (tubeNum - 1) % 12;
  var binderGroup = Math.floor((tubeNum - 1) / 12) + 1;
  return {
    fiberNumInTube: fiberIdx + 1,
    fiber: TIA_COLORS.at(fiberIdx),
    tubeNum: tubeNum,
    tube: TIA_COLORS.at(tubeColorIdx),
    binderGroup: binderGroup,
    binder: TIA_COLORS.at((binderGroup - 1) % 12)
  };
}

var installPhotos = [
  { title: "1. Puerto NAP y Precinto", req: true, img: null },
  { title: "2. Lectura OPM Roseta", req: true, img: null },
  { title: "3. ONT Encendida (PON)", req: true, img: null },
  { title: "4. Fachada / Tendido Drop", req: true, img: null }
];
var faultPhotos = [
  { title: "1. Evidencia Avería (Antes)", req: true, img: null },
  { title: "2. Reparación / Nivel Final", req: true, img: null }
];
var currentPhotoContext = { module: null, index: null };

function renderPhotoSlots(module) {
  var arr = module === 'install' ? installPhotos : faultPhotos;
  var grid = document.getElementById(module === 'install' ? 'instPhotoGrid' : 'fltPhotoGrid');
  if (!grid) return;
  grid.innerHTML = arr.map(function(p, i) {
    var delBtn = !p.req ? '<button type="button" class="del-photo" onclick="removePhoto(\'' + module + '\',' + i + ')">✕</button>' : '';
    var imgHtml = p.img
      ? '<img src="' + p.img + '" onclick="capturePhoto(\'' + module + '\',' + i + ')" />'
      : '<div class="photo-empty" onclick="capturePhoto(\'' + module + '\',' + i + ')"><span style="font-size:1.3rem;">📷</span><span>Tocar para foto</span></div>';
    return '<div class="photo-slot">' + delBtn + imgHtml + '<div style="font-size:0.74rem; font-weight:700;">' + p.title + '</div></div>';
  }).join('');
}

function capturePhoto(module, index) {
  currentPhotoContext = { module: module, index: index };
  document.getElementById('globalCameraInput').click();
}

function onPhotoCaptured(e) {
  var file = e.target.files.item(0);
  if (!file || !currentPhotoContext.module) return;
  var reader = new FileReader();
  reader.onload = function(ev) {
    var arr = currentPhotoContext.module === 'install' ? installPhotos : faultPhotos;
    arr.at(currentPhotoContext.index).img = ev.target.result;
    renderPhotoSlots(currentPhotoContext.module);
  };
  reader.readAsDataURL(file);
  e.target.value = "";
}

function addExtraPhoto(module) {
  var arr = module === 'install' ? installPhotos : faultPhotos;
  var title = prompt("Descripción de la foto adicional:", "Foto Extra #" + (arr.length + 1));
  if (!title) return;
  arr.push({ title: title, req: false, img: null });
  renderPhotoSlots(module);
}

function removePhoto(module, idx) {
  var arr = module === 'install' ? installPhotos : faultPhotos;
  arr.splice(idx, 1);
  renderPhotoSlots(module);
}

function renderInstallWanFields() {
  var p = document.getElementById('instWanProfile').value;
  var box = document.getElementById('instWanExtra');
  if (p === "PPPoE") {
    box.innerHTML = '<div class="grid-2"><div><label>Usuario PPPoE</label><input type="text" id="instWan1" placeholder="usuario@isp.net" /></div><div><label>VLAN ID</label><input type="text" id="instWan2" value="VLAN 100" /></div></div>';
  } else if (p === "IP Estática") {
    box.innerHTML = '<div class="grid-2"><div><label>IP / Máscara</label><input type="text" id="instWan1" placeholder="190.120.10.2/30" /></div><div><label>Gateway / VLAN</label><input type="text" id="instWan2" placeholder="190.120.10.1" /></div></div>';
  } else {
    box.innerHTML = '<div class="grid-2"><div><label>Configuración Puerto</label><input type="text" id="instWan1" value="' + p + '" /></div><div><label>VLAN Servicio</label><input type="text" id="instWan2" value="VLAN 150" /></div></div>';
  }
}

function calcInstallOptical() {
  var pNap = parseFloat(document.getElementById('instNapPower').value) || 0;
  var pOnt = parseFloat(document.getElementById('instOntPower').value) || 0;
  var loss = Math.abs(pNap - pOnt);
  var color = "#10b981";
  var msg = "✓ ÓPTIMO: Instalación aprobada para activar";
  if (pOnt < -27 || loss > 2.0) { color = "#f43f5e"; msg = "✕ CRÍTICO: Revisar conector o curvatura"; }
  else if (pOnt < -24.5 || loss > 1.2) { color = "#f59e0b"; msg = "⚠ PRECAUCIÓN: Atenuación elevada"; }
  var res = document.getElementById('instOpticalResult');
  res.style.borderLeftColor = color;
  res.innerHTML = '<div>Pérdida Drop: <strong>' + loss.toFixed(2) + ' dB</strong> (Llegada: <strong>' + pOnt.toFixed(2) + ' dBm</strong>)</div><span class="pill-status" style="background:' + color + ';">' + msg + '</span>';
}

function saveInstallationActa(shareNow) {
  var client = document.getElementById('instClient').value.trim() || "Cliente";
  var addr = document.getElementById('instAddress').value.trim() || "Sin dirección";
  var nap = document.getElementById('instNapCode').value.trim() || "NAP-01";
  var port = document.getElementById('instNapPort').value;
  var entry = {
    id: Date.now(),
    type: "INSTALACIÓN FTTH",
    date: new Date().toLocaleString(),
    title: client + " (" + nap + " - " + port + ")",
    details: "Dirección: " + addr + " | Perfil: " + document.getElementById('instWanProfile').value + " | SN: " + (document.getElementById('instOntSn').value || '-') + " | NAP Out: " + document.getElementById('instNapPower').value + " dBm | Roseta In: " + document.getElementById('instOntPower').value + " dBm | GPS Casa: " + (document.getElementById('instClientGps').value || '-'),
    photos: installPhotos.filter(function(p) { return p.img; }).map(function(p) { return { title: p.title, img: p.img }; })
  };
  appLogs.unshift(entry);
  localStorage.setItem('fiberhelp_logs_v2', JSON.stringify(appLogs));
  updateLogBadge();
  if (shareNow) generateSinglePdfAndShare(entry);
  else alert("Acta guardada en la Bitácora Global.");
}

  var client = document.getElementById('instClient').value.trim() || "Cliente";
  var nap = document.getElementById('instNapCode').value.trim() || "NAP-01";
  var port = document.getElementById('instNapPort').value;
  var entry = {
    id: Date.now(),
    type: "INSTALACIÓN FTTH",
    date: new Date().toLocaleString(),
    title: client + " (" + nap + " - " + port + ")",
    details: "Perfil: " + document.getElementById('instWanProfile').value + " | SN: " + (document.getElementById('instOntSn').value || '-') + " | NAP Out: " + document.getElementById('instNapPower').value + " dBm | Roseta In: " + document.getElementById('instOntPower').value + " dBm | GPS Casa: " + (document.getElementById('instClientGps').value || '-'),
    photos: installPhotos.filter(function(p) { return p.img; }).map(function(p) { return { title: p.title, img: p.img }; })
  };
  appLogs.unshift(entry);
  localStorage.setItem('fiberhelp_logs_v2', JSON.stringify(appLogs));
  updateLogBadge();
  if (shareNow) generateSinglePdfAndShare(entry);
  else alert("Acta guardada en la Bitácora Global.");
}

function toggleCustomFault() {
  var v = document.getElementById('fltType').value;
  document.getElementById('fltCustomBox').style.display = (v === 'Personalizada') ? 'block' : 'none';
}

function calcFaultOpm() {
  var ref = parseFloat(document.getElementById('fltRefPower').value) || 0;
  var meas = parseFloat(document.getElementById('fltMeasPower').value) || 0;
  var diff = Math.abs(ref - meas);
  var color = "#10b981";
  var diag = "Nivel normal. Verificar configuración lógica.";
  if (diff > 5.0 || meas < -28) { color = "#f43f5e"; diag = "Atenuación severa o corte físico (LOS)."; }
  else if (diff > 1.5) { color = "#f59e0b"; diag = "Atenuación excedente. Revisar conector o curvatura."; }
  var box = document.getElementById('fltOpmResult');
  box.style.borderLeftColor = color;
  box.innerHTML = '<div>Pérdida Excedente: <strong>+' + diff.toFixed(2) + ' dB</strong></div><div style="margin-top:4px;">' + diag + '</div>';
}

function calcFaultOtdr() {
  var d = parseFloat(document.getElementById('fltOtdrDist').value) || 0;
  var h = parseFloat(document.getElementById('fltHelix').value) || 0;
  var loops = parseFloat(document.getElementById('fltLoopsM').value) || 0;
  var realCable = d / (1 + h / 100);
  var geoDist = Math.max(0, realCable - loops);
  document.getElementById('fltOtdrResult').innerHTML = '<div>Longitud real cable: <strong>' + realCable.toFixed(1) + ' m</strong></div><div>Distancia física en ruta: <strong style="color:#06b6d4;">' + geoDist.toFixed(1) + ' m</strong></div>';
}

function calcFaultTia() {
  var n = parseInt(document.getElementById('fltFiberNum').value);
  var out = document.getElementById('fltTiaResult');
  if (isNaN(n) || n < 1 || n > 288) { out.innerHTML = "Ingresa un hilo entre 1 y 288."; return; }
  var info = getTiaInfo(n);
  out.innerHTML = '<div>Tubo #' + info.tubeNum + ': <strong>' + info.tube.name + '</strong> | Hilo #' + info.fiberNumInTube + ': <strong>' + info.fiber.name + '</strong></div>';
}

function renderFaultChecklist() {
  var prof = document.getElementById('fltProfile').value;
  var extra = prof === "PPPoE" ? "Verificar usuario/contraseña PPPoE y VLAN" : "Verificar IP Estática / Gateway / DNS";
  var items = ["Limpieza de férulas SC/APC", "Inspección de curvaturas y roseta", "Prueba con láser VFL", extra];
  document.getElementById('fltChecklistBox').innerHTML = items.map(function(t) {
    return '<label class="check-item"><input type="checkbox" /> <span>' + t + '</span></label>';
  }).join('');
}

function saveFaultReport(shareNow) {
  var ticket = document.getElementById('fltTicket').value.trim() || ("TCK-" + Math.floor(1000 + Math.random() * 9000));
  var client = document.getElementById('fltClient').value.trim() || "Cliente";
  var fType = document.getElementById('fltType').value === 'Personalizada'
    ? (document.getElementById('fltCustomDesc').value.trim() || "Falla personalizada")
    : document.getElementById('fltType').value;
  var entry = {
    id: Date.now(),
    type: "REPORTE DE FALLA",
    date: new Date().toLocaleString(),
    title: "Ticket #" + ticket + " — " + client,
    details: "Falla: " + fType + " | Tel: " + (document.getElementById('fltPhone').value || '-') + " | Dir: " + (document.getElementById('fltAddress').value || '-') + " | Perfil: " + document.getElementById('fltProfile').value + " | OPM: " + document.getElementById('fltMeasPower').value + " dBm",
    photos: faultPhotos.filter(function(p) { return p.img; }).map(function(p) { return { title: p.title, img: p.img }; })
  };
  appLogs.unshift(entry);
  localStorage.setItem('fiberhelp_logs_v2', JSON.stringify(appLogs));
  updateLogBadge();
  if (shareNow) generateSinglePdfAndShare(entry);
  else alert("Ticket guardado en la Bitácora Global.");
}

var map = null, isSatellite = true, osmLayer = null, satLayer = null;
var activeTiaIdx = 0, activeTool = 'NAP', isTracingRoute = false;
var currentRoutePoints = [], currentRoutePolyline = null;
var kmzNodes = [], kmzRoutes = [], mapLayersGroup = null;

function renderKmzTiaPalette() {
  var pal = document.getElementById('kmzTiaPalette');
  if (!pal) return;
  pal.innerHTML = TIA_COLORS.map(function(c, idx) {
    var sel = idx === activeTiaIdx ? ' selected' : '';
    return '<button type="button" class="tia-btn' + sel + '" style="background:' + c.hex + '; color:' + c.text + ';" onclick="selectKmzTia(' + idx + ')">' + (idx + 1) + '-' + c.name.slice(0, 3) + '</button>';
  }).join('');
}

function selectKmzTia(idx) { activeTiaIdx = idx; renderKmzTiaPalette(); }

function toggleCustomCable() {
  var v = document.getElementById('kmzCableType').value;
  document.getElementById('kmzCustomCableBox').style.display = (v === 'Personalizado') ? 'block' : 'none';
}

function getSelectedCableName() {
  var sel = document.getElementById('kmzCableType').value;
  return sel === 'Personalizado' ? (document.getElementById('kmzCustomCableText').value.trim() || "Fibra Personalizada") : sel;
}

function initKmzMap() {
  if (typeof L === 'undefined') {
    document.getElementById('kmzMap').innerHTML = "<div style='padding:25px; text-align:center; color:#94a3b8;'>Requiere internet para cargar imágenes satelitales.</div>";
    return;
  }
  if (map) { setTimeout(function() { map.invalidateSize(); }, 200); return; }
  map = L.map('kmzMap').setView(new Array(10.2345, -66.6590), 16);
  satLayer = L.tileLayer('https://arcgisonline.com{z}/{y}/{x}', { attribution: 'Satélite' });
  osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: 'OSM' });
  satLayer.addTo(map);
  mapLayersGroup = L.layerGroup().addTo(map);
  map.on('click', onMapClick);
  centerMapGps(true);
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
    function(pos) { map.setView(new Array(pos.coords.latitude, pos.coords.longitude), 18); },
    function() { if (!silent) alert("No se pudo obtener GPS."); },
    { enableHighAccuracy: true }
  );
}

function setKmzTool(tool) {
  if (isTracingRoute) toggleRouteDrawing();
  activeTool = tool;
  document.getElementById('kmzSummaryBox').innerHTML = 'Modo activo: <strong>Colocar ' + tool + '</strong> (Color: <strong>' + TIA_COLORS.at(activeTiaIdx).name + '</strong>). Toca el mapa.';
}

function toggleRouteDrawing() {
  var btn = document.getElementById('btnTraceRoute');
  if (!isTracingRoute) {
    isTracingRoute = true;
    currentRoutePoints = [];
    btn.innerText = "✅ Finalizar Ruta";
    btn.style.background = "#f43f5e";
    btn.style.color = "#fff";
    document.getElementById('kmzSummaryBox').innerHTML = "Toca varios puntos en el mapa para trazar el cable y luego presiona <strong>Finalizar Ruta</strong>.";
  } else {
    isTracingRoute = false;
    btn.innerText = "〰️ Iniciar Trazado Ruta";
    btn.style.background = "#10b981";
    btn.style.color = "#020617";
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
    id: Date.now(), type: activeTool, name: name, lat: lat, lng: lng,
    colorIdx: activeTiaIdx, cableType: getSelectedCableName(),
    fiberCap: document.getElementById('kmzFiberCap').value, cert: null
  });
  redrawKmzMap();
  refreshCertSelector();
}

function redrawKmzMap() {
  if (!mapLayersGroup) return;
  mapLayersGroup.clearLayers();
  kmzRoutes.forEach(function(r) {
    var tia = TIA_COLORS.at(r.colorIdx);
    L.polyline(r.points, { color: tia.hex, weight: 5 })
      .bindPopup('<strong>' + r.name + '</strong><br>Cable: ' + r.cableType + ' (' + r.fiberCap + ')<br>Longitud: <strong>' + r.meters.toFixed(1) + ' m</strong>')
      .addTo(mapLayersGroup);
  });
  var sz = new Array(26, 26), anc = new Array(13, 13);
  kmzNodes.forEach(function(n) {
    var tia = TIA_COLORS.at(n.colorIdx);
    var iconHtml = '<div style="background:' + tia.hex + '; color:' + tia.text + '; border:2px solid #fff; border-radius:50%; width:26px; height:26px; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:11px;">' + n.type.charAt(0) + '</div>';
    var customIcon = L.divIcon({ html: iconHtml, className: '', iconSize: sz, iconAnchor: anc });
    var certText = n.cert ? '<br><strong>Certificado:</strong> Entrada ' + n.cert.inputPower + ' dBm' : '';
    L.marker(new Array(n.lat, n.lng), { icon: customIcon })
      .bindPopup('<strong>' + n.name + '</strong> (' + n.type + ')<br>Hilo: <strong>' + tia.name + '</strong><br>Cable: ' + n.cableType + certText)
      .addTo(mapLayersGroup);
  });
  updateKmzSummary();
}

function updateKmzSummary() {
  var naps = kmzNodes.filter(function(n) { return n.type === 'NAP'; }).length;
  var mufas = kmzNodes.filter(function(n) { return n.type === 'MUFA'; }).length;
  var postes = kmzNodes.filter(function(n) { return n.type === 'POSTE'; }).length;
  var meters = kmzRoutes.reduce(function(acc, r) { return acc + r.meters; }, 0);
  document.getElementById('kmzSummaryBox').innerHTML = '<strong>Resumen Obra:</strong> ' + naps + ' NAPs • ' + mufas + ' Mufas • ' + postes + ' Postes • <strong>' + meters.toFixed(1) + ' m</strong> de fibra.';
}

function clearKmzElements() {
  if (!confirm("¿Borrar todos los puntos y rutas del mapa?")) return;
  kmzNodes = []; kmzRoutes = []; redrawKmzMap(); refreshCertSelector();
}

function refreshCertSelector() {
  var sel = document.getElementById('certElementSelect');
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
  alert("Certificación guardada en " + node.name + ".");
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
    placemarksKml += '<Placemark><name>' + n.name + '</name><styleUrl>#tia_' + n.colorIdx + '</styleUrl><description><![CDATA[<b>Tipo:</b> ' + n.type + '<br/><b>Hilo TIA:</b> ' + tia.name + '<br/><b>Cable:</b> ' + n.cableType + certHtml + ']]></description><Point><coordinates>' + n.lng + ',' + n.lat + ',0</coordinates></Point></Placemark>';
  });
  kmzRoutes.forEach(function(r) {
    var tia = TIA_COLORS.at(r.colorIdx);
    var coords = r.points.map(function(pt) { return pt.at(1) + ',' + pt.at(0) + ',0'; }).join(' ');
    placemarksKml += '<Placemark><name>' + r.name + ' (' + r.meters.toFixed(1) + ' m)</name><styleUrl>#tia_' + r.colorIdx + '</styleUrl><description><![CDATA[<b>Cable:</b> ' + r.cableType + ' (' + r.fiberCap + ')<br/><b>Hilo:</b> ' + tia.name + '<br/><b>Longitud:</b> ' + r.meters.toFixed(1) + ' m]]></description><LineString><tessellate>1</tessellate><coordinates>' + coords + '</coordinates></LineString></Placemark>';
  });
  var kmlString = '<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://opengis.net"><Document><name>FiberHelp_Red_FTTH</name>' + stylesKml + placemarksKml + '</Document></kml>';
  if (typeof JSZip !== 'undefined') {
    var zip = new JSZip();
    zip.file("doc.kml", kmlString);
    var base64Kmz = await zip.generateAsync({ type: "base64" });
    shareBinaryFile("FiberHelp_Proyecto_" + new Date().toISOString().slice(0, 10) + ".kmz", base64Kmz, "application/vnd.google-earth.kmz");
  } else {
    var base64Kml = btoa(unescape(encodeURIComponent(kmlString)));
    shareBinaryFile("FiberHelp_Proyecto_" + new Date().toISOString().slice(0, 10) + ".kml", base64Kml, "application/vnd.google-earth.kml+xml");
  }
}

function calcEngBudget() {
  var maxBudget = parseFloat(document.getElementById('engPonClass').value) || 32;
  var att = parseFloat(document.getElementById('engLambda').value) || 0.25;
  var dist = parseFloat(document.getElementById('engDist').value) || 0;
  var fus = parseInt(document.getElementById('engFusion').value) || 0;
  var mech = parseInt(document.getElementById('engMech').value) || 0;
  var conn = parseInt(document.getElementById('engConn').value) || 0;
  var sp1 = parseFloat(document.getElementById('engSp1').value) || 0;
  var sp2 = parseFloat(document.getElementById('engSp2').value) || 0;
  var totalLoss = (dist * att) + (fus * 0.05) + (mech * 0.25) + (conn * 0.35) + sp1 + sp2 + 3.0;
  var marginLeft = maxBudget - totalLoss;
  var color = marginLeft >= 0 ? "#10b981" : "#f43f5e";
  var status = marginLeft >= 0 ? "✓ DISEÑO APROBADO (Margen: +" + marginLeft.toFixed(2) + " dB)" : "✕ EXCEDE POR " + Math.abs(marginLeft).toFixed(2) + " dB";
  document.getElementById('engBudgetResult').style.borderLeftColor = color;
  document.getElementById('engBudgetResult').innerHTML = '<div>Atenuación Total: <strong>' + totalLoss.toFixed(2) + ' dB</strong></div><span class="pill-status" style="background:' + color + ';">' + status + '</span>';
}

function calcEngSag() {
  var L = parseFloat(document.getElementById('engSpan').value) || 0;
  var wKgKm = parseFloat(document.getElementById('engWeight').value) || 0;
  var poleH = parseFloat(document.getElementById('engPoleH').value) || 0;
  var sagPct = parseFloat(document.getElementById('engSagPct').value) || 1.2;
  var sagM = L * (sagPct / 100);
  var tensionKgf = sagM > 0 ? ((wKgKm / 1000) * L * L) / (8 * sagM) : 0;
  var clearanceM = poleH - sagM;
  var ok = clearanceM >= 5.5;
  var color = ok ? "#10b981" : "#f43f5e";
  document.getElementById('engSagResult').style.borderLeftColor = color;
  document.getElementById('engSagResult').innerHTML = '<div>Flecha: <strong>' + sagM.toFixed(2) + ' m</strong> | Tensión: <strong>' + tensionKgf.toFixed(1) + ' kgf</strong></div><div>Gálibo al suelo: <strong>' + clearanceM.toFixed(2) + ' m</strong></div><span class="pill-status" style="background:' + color + ';">' + (ok ? '✓ CUMPLE GÁLIBO (≥ 5.5 m)' : '⚠ GÁLIBO BAJO (< 5.5 m)') + '</span>';
}

function engFromDbm() {
  var dbm = parseFloat(document.getElementById('engDbm').value);
  if (isNaN(dbm)) return;
  var mw = Math.pow(10, dbm / 10);
  document.getElementById('engMw').value = mw.toFixed(6);
  document.getElementById('engUwResult').innerHTML = 'Equivalente: <strong>' + (mw * 1000).toFixed(3) + ' µW</strong>';
}

function engFromMw() {
  var mw = parseFloat(document.getElementById('engMw').value);
  if (isNaN(mw) || mw <= 0) return;
  var dbm = 10 * Math.log10(mw);
  document.getElementById('engDbm').value = dbm.toFixed(2);
  document.getElementById('engUwResult').innerHTML = 'Equivalente: <strong>' + (mw * 1000).toFixed(3) + ' µW</strong>';
}

function renderGlobalLogs() {
  var box = document.getElementById('globalLogsContainer');
  if (appLogs.length === 0) { box.innerHTML = '<div class="card" style="text-align:center; color:#94a3b8;">Sin registros guardados.</div>'; return; }
  box.innerHTML = appLogs.map(function(item) {
    return '<div class="log-item"><div style="display:flex; justify-content:space-between;"><strong style="color:#06b6d4;">[' + item.type + '] ' + item.title + '</strong><button type="button" class="btn btn-rose" onclick="deleteLog(' + item.id + ')">X</button></div><div style="font-size:0.74rem; color:#94a3b8;">' + item.date + '</div><div>' + item.details + '</div></div>';
  }).join('');
}

function deleteLog(id) {
  appLogs = appLogs.filter(function(x) { return x.id !== id; });
  localStorage.setItem('fiberhelp_logs_v2', JSON.stringify(appLogs));
  updateLogBadge(); renderGlobalLogs();
}

async function shareBinaryFile(fileName, base64Data, mimeType) {
  if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Filesystem && window.Capacitor.Plugins.Share) {
    try {
      var saved = await window.Capacitor.Plugins.Filesystem.writeFile({ path: fileName, data: base64Data, directory: 'CACHE' });
      await window.Capacitor.Plugins.Share.share({ title: fileName, text: 'Archivo FiberHelp', url: saved.uri });
      return;
    } catch (e) {}
  }
  var byteChars = atob(base64Data), byteNums = new Array(byteChars.length);
  for (var i = 0; i < byteChars.length; i++) byteNums[i] = byteChars.charCodeAt(i);
  var blob = new Blob(new Array(new Uint8Array(byteNums)), { type: mimeType });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a'); a.href = url; a.download = fileName; a.click();
  URL.revokeObjectURL(url);
}

function generateSinglePdfAndShare(entry) {
  if (!window.jspdf) { alert("Error cargando motor PDF. Recompila el APK."); return; }
  var doc = new window.jspdf.jsPDF();
  doc.setFontSize(15); doc.setTextColor(2, 132, 199); doc.text("FIBERHELP - " + entry.type, 14, 18);
  doc.setFontSize(9.5); doc.setTextColor(80); doc.text("Fecha: " + entry.date, 14, 24);
  doc.setFontSize(11); doc.setTextColor(20); doc.setFont(undefined, "bold"); doc.text(entry.title, 14, 33);
  doc.setFont(undefined, "normal"); doc.setFontSize(10);
  var lines = doc.splitTextToSize(entry.details, 180); doc.text(lines, 14, 41);
  var y = 44 + (lines.length * 5.5);
  if (entry.photos && entry.photos.length > 0) {
    doc.setFont(undefined, "bold"); doc.text("Evidencia Fotográfica:", 14, y); y += 6;
    var x = 14;
    entry.photos.forEach(function(p) {
      if (y > 220) { doc.addPage(); y = 20; x = 14; }
      try { doc.addImage(p.img, 'JPEG', x, y, 85, 58); doc.setFontSize(8); doc.text(p.title, x, y + 62); } catch (e) {}
      if (x === 14) { x = 108; } else { x = 14; y += 70; }
    });
  }
  var pdfBase64 = doc.output('datauristring').split(',').at(1);
  shareBinaryFile("FiberHelp_" + Date.now() + ".pdf", pdfBase64, "application/pdf");
}


function exportGlobalCsv() {
  if (appLogs.length === 0) { alert("No hay registros."); return; }
  var rows = appLogs.map(function(r) { return '"' + r.date + '","' + r.type + '","' + r.title + '","' + r.details + '"'; }).join("\n");
  var base64 = btoa(unescape(encodeURIComponent("\uFEFFFecha,Tipo,Titulo,Detalles\n" + rows)));
  shareBinaryFile("FiberHelp_Bitacora.csv", base64, "text/csv");
}

function exportGlobalPdf() {
  if (appLogs.length === 0) { alert("No hay registros."); return; }
  if (!window.jspdf) { alert("Requiere internet para cargar librería PDF."); return; }
  var doc = new window.jspdf.jsPDF();
  doc.setFontSize(15); doc.text("FIBERHELP - BITÁCORA GENERAL", 14, 18);
  var y = 28; doc.setFontSize(9.5);
  appLogs.forEach(function(r, i) {
    if (y > 265) { doc.addPage(); y = 20; }
    doc.text((i + 1) + ". [" + r.type + "] " + r.title + " (" + r.date + ")", 14, y); y += 6;
  });
  var pdfBase64 = doc.output('datauristring').split(',').at(1);
  shareBinaryFile("FiberHelp_Bitacora.pdf", pdfBase64, "application/pdf");
}

async function autoFillFaultFromWhatsApp() {
  var rawText = "";
  if (navigator.clipboard && navigator.clipboard.readText) {
    try { rawText = await navigator.clipboard.readText(); } catch (e) {}
  }
  if (!rawText || rawText.length < 10) {
    rawText = prompt("Pega aquí el mensaje copiado desde WhatsApp:");
  }
  if (!rawText) return;

  function extractField(regex) {
    var m = rawText.match(regex);
    return m && m.at(1) ? m.at(1).trim() : "";
  }

  var ticket = extractField(/(?:ticket|reporte|caso|orden|n[°º#])\s*[:#-]?\s*([A-Za-z0-9-]+)/i);
  var client = extractField(/(?:cliente|titular|abonado|nombre)\s*[:|-]\s*([^\n]+)/i);
  var phone = extractField(/(?:tel[eé]fono|telf|cel|contacto|tlf)\s*[:|-]\s*([0-9+\s()-]{7,20})/i);
  var address = extractField(/(?:direcci[oó]n|dir|ubicaci[oó]n|sector)\s*[:|-]\s*([^\n]+)/i);
  var ref = extractField(/(?:referencia|ref|punto de referencia)\s*[:|-]\s*([^\n]+)/i);
  var fault = extractField(/(?:falla|motivo|problema|aver[ií]a|reporta)\s*[:|-]\s*([^\n]+)/i);

  if (ticket) document.getElementById('fltTicket').value = ticket;
  if (client) document.getElementById('fltClient').value = client;
  if (phone) document.getElementById('fltPhone').value = phone;
  if (address) document.getElementById('fltAddress').value = address;
  if (ref) document.getElementById('fltRef').value = ref;

  if (/ip\s*est[aá]tica|static/i.test(rawText)) document.getElementById('fltProfile').value = "IP Estática";
  else if (/dhcp|ipoe/i.test(rawText)) document.getElementById('fltProfile').value = "DHCP";
  else if (/pppoe/i.test(rawText)) document.getElementById('fltProfile').value = "PPPoE";
  renderFaultChecklist();

  if (fault) {
    var sel = document.getElementById('fltType');
    if (/los|rojo|sin\s*servicio|ca[ií]do/i.test(fault)) { sel.value = "Sin servicio (LED LOS rojo)"; toggleCustomFault(); }
    else if (/intermiten|corte/i.test(fault)) { sel.value = "Intermitencia / Cortes"; toggleCustomFault(); }
    else if (/atenuaci[oó]n|lenta|lento/i.test(fault)) { sel.value = "Alta atenuación"; toggleCustomFault(); }
    else {
      sel.value = "Personalizada";
      toggleCustomFault();
      document.getElementById('fltCustomDesc').value = fault;
    }
  }
  alert("Datos extraídos y rellenados desde WhatsApp.");
}

renderInstallWanFields(); calcInstallOptical(); renderPhotoSlots('install'); renderPhotoSlots('fault');
calcFaultOpm(); calcFaultOtdr(); calcFaultTia(); renderFaultChecklist();
renderKmzTiaPalette(); refreshCertSelector(); calcEngBudget(); calcEngSag(); engFromDbm(); updateLogBadge();
