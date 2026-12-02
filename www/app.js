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
