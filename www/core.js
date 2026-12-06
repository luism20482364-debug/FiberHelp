// =========================================================================
// CORE.JS - NÚCLEO VISUAL, NAVEGACIÓN, GPS, FOTOS, FIRMA, INDEXEDDB Y PDF
// =========================================================================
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
var fiberDb = null;
var editingLogId = null;
var navStack = ['home'];
var lastBackPressTime = 0;

// 1. NAVEGACIÓN Y BOTÓN ATRÁS DE ANDROID
function openView(viewName) {
  var screens = document.querySelectorAll('.view-screen');
  for (var i = 0; i < screens.length; i++) screens.item(i).classList.remove('active');
  var target = document.getElementById('view-' + viewName);
  if (target) target.classList.add('active');
  window.scrollTo(0, 0);

  if (viewName === 'home') navStack = ['home'];
  else if (navStack.at(navStack.length - 1) !== viewName) navStack.push(viewName);

  if (viewName === 'kmz' && typeof initKmzMap === 'function') initKmzMap();
  if (viewName === 'logs' && typeof renderGlobalLogs === 'function') renderGlobalLogs();
}

function handleHardwareBack() {
  var scanner = document.getElementById('scannerModal');
  if (scanner && scanner.style.display !== 'none') {
    if (typeof stopOntScanner === 'function') stopOntScanner();
    return;
  }
  var photoModal = document.getElementById('photoSourceModal');
  if (photoModal && photoModal.style.display === 'block') {
    photoModal.style.display = 'none';
    return;
  }
  var preview = document.getElementById('previewModal');
  if (preview && preview.style.display === 'block') {
    preview.style.display = 'none';
    return;
  }

  var activeEl = document.querySelector('.view-screen.active');
  var activeId = activeEl ? activeEl.id.replace('view-', '') : 'home';

  if (activeId !== 'home') {
    if (navStack.length > 1) {
      navStack.pop();
      openView(navStack.at(navStack.length - 1) || 'home');
    } else {
      openView('home');
    }
    return;
  }

  var now = Date.now();
  if (now - lastBackPressTime < 2000) {
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
      window.Capacitor.Plugins.App.exitApp();
    }
  } else {
    lastBackPressTime = now;
    var toast = document.createElement('div');
    toast.innerText = "Presiona Atrás de nuevo para salir de FiberHelp";
    toast.style.cssText = "position:fixed; bottom:24px; left:50%; transform:translateX(-50%); background:#0f172a; color:#38bdf8; border:1px solid #06b6d4; padding:10px 18px; border-radius:20px; font-size:0.82rem; z-index:9999;";
    document.body.appendChild(toast);
    setTimeout(function() { toast.remove(); }, 1800);
  }
}

if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
  window.Capacitor.Plugins.App.addListener('backButton', handleHardwareBack);
}

// 2. GPS Y UTILIDADES TIA
function fillGps(inputId) {
  var el = document.getElementById(inputId);
  if (!el || !navigator.geolocation) { alert("GPS no disponible."); return; }
  el.value = "Buscando satélites...";
  navigator.geolocation.getCurrentPosition(
    function(pos) {
      el.value = pos.coords.latitude.toFixed(6) + ", " + pos.coords.longitude.toFixed(6);
      if (typeof saveFormDrafts === 'function') saveFormDrafts();
    },
    function() { el.value = ""; alert("Activa el GPS y concede permisos."); },
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

function getTiaInfo(n) {
  var fiberIdx = (n - 1) % 12;
  var tubeNum = Math.floor((n - 1) / 12) + 1;
  var tubeColorIdx = (tubeNum - 1) % 12;
  return {
    fiberNumInTube: fiberIdx + 1,
    fiber: TIA_COLORS.at(fiberIdx),
    tubeNum: tubeNum,
    tube: TIA_COLORS.at(tubeColorIdx)
  };
}

// 3. CÁMARA / GALERÍA CON MARCA DE AGUA GPS Y FECHA
var currentPhotoContext = { module: null, index: null };

function capturePhoto(module, index) {
  currentPhotoContext = { module: module, index: index };
  var modal = document.getElementById('photoSourceModal');
  if (modal) modal.style.display = 'block';
}

function choosePhotoMethod(method) {
  var modal = document.getElementById('photoSourceModal');
  if (modal) modal.style.display = 'none';
  if (method === 'camera') document.getElementById('globalCameraInput').click();
  else document.getElementById('globalGalleryInput').click();
}

function onPhotoCaptured(e) {
  var file = e.target.files.item(0);
  if (!file || !currentPhotoContext.module) return;
  var mod = currentPhotoContext.module, idx = currentPhotoContext.index;
  var gpsText = (mod === 'install')
    ? (document.getElementById('instClientGps').value || document.getElementById('instNapGps').value || "GPS no fijado")
    : (document.getElementById('fltGps').value || "GPS no fijado");
  var stampText = "FIBERHELP • " + new Date().toLocaleString() + " • " + gpsText;

  var reader = new FileReader();
  reader.onload = function(ev) {
    var img = new Image();
    img.onload = function() {
      var scale = img.width > 1024 ? (1024 / img.width) : 1;
      var w = Math.round(img.width * scale), h = Math.round(img.height * scale);
      var canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      var ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      var barH = Math.max(28, Math.round(h * 0.065));
      ctx.fillStyle = "rgba(2, 6, 23, 0.80)";
      ctx.fillRect(0, h - barH, w, barH);
      ctx.fillStyle = "#38bdf8";
      ctx.font = "bold " + Math.max(12, Math.round(barH * 0.48)) + "px Arial";
      ctx.fillText(stampText, 12, h - Math.round(barH * 0.32));

      var dataUrl = canvas.toDataURL('image/jpeg', 0.82);
      if (mod === 'install' && typeof installPhotos !== 'undefined') {
        installPhotos.at(idx).img = dataUrl;
        renderPhotoSlots('install');
      } else if (mod === 'fault' && typeof faultPhotos !== 'undefined') {
        faultPhotos.at(idx).img = dataUrl;
        renderPhotoSlots('fault');
      }
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
  e.target.value = "";
}

// 4. FIRMA TÁCTIL
var sigState = { sigCanvasInstall: false, sigCanvasFault: false };
function initSignaturePad(canvasId) {
  var canvas = document.getElementById(canvasId);
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 2.5; ctx.lineCap = "round";
  var drawing = false;
  function getPos(e) {
    var r = canvas.getBoundingClientRect(), t = e.touches ? e.touches.item(0) : e;
    return { x: (t.clientX - r.left) * (canvas.width / r.width), y: (t.clientY - r.top) * (canvas.height / r.height) };
  }
  function startDraw(e) { drawing = true; sigState[canvasId] = true; var p = getPos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); if (e.cancelable) e.preventDefault(); }
  function moveDraw(e) { if (!drawing) return; var p = getPos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); if (e.cancelable) e.preventDefault(); }
  function endDraw() { drawing = false; }
  canvas.addEventListener('touchstart', startDraw, { passive: false });
  canvas.addEventListener('touchmove', moveDraw, { passive: false });
  canvas.addEventListener('touchend', endDraw);
  canvas.addEventListener('mousedown', startDraw);
  canvas.addEventListener('mousemove', moveDraw);
  canvas.addEventListener('mouseup', endDraw);
}
function clearSignature(id) { var c = document.getElementById(id); if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height); sigState[id] = false; }
function getSignatureData(id) { if (!sigState[id]) return null; var c = document.getElementById(id); return c ? c.toDataURL('image/png') : null; }

// 5. INDEXEDDB Y COMPARTIR ARCHIVOS
function updateLogBadge() {
  var el = document.getElementById('globalLogCount');
  if (el) el.innerText = appLogs.length;
}

function initFiberIndexedDB() {
  try { appLogs = JSON.parse(localStorage.getItem('fiberhelp_logs_v2') || '[]'); } catch (e) { appLogs = []; }
  updateLogBadge();
  if (!window.indexedDB) return;
  var req = indexedDB.open("FiberHelpEnterpriseDB", 1);
  req.onupgradeneeded = function(e) { if (!e.target.result.objectStoreNames.contains("logs")) e.target.result.createObjectStore("logs", { keyPath: "id" }); };
  req.onsuccess = function(e) {
    fiberDb = e.target.result;
    var r = fiberDb.transaction("logs", "readonly").objectStore("logs").getAll();
    r.onsuccess = function() {
      if (r.result && r.result.length > 0) {
        appLogs = r.result.sort(function(a, b) { return b.id - a.id; });
        updateLogBadge();
      }
    };
  };
}

function persistNewEntry(entry, shareNow) {
  if (editingLogId) {
    entry.id = editingLogId;
    appLogs = appLogs.filter(function(x) { return x.id !== editingLogId; });
    editingLogId = null;
  }
  appLogs.unshift(entry);
  if (fiberDb) { try { fiberDb.transaction("logs", "readwrite").objectStore("logs").put(entry); } catch (e) {} }
  try { localStorage.setItem('fiberhelp_logs_v2', JSON.stringify(appLogs.slice(0, 15).map(function(x) { return { id: x.id, type: x.type, date: x.date, title: x.title, details: x.details }; }))); } catch (e) {}
  updateLogBadge();
  if (shareNow) generateSinglePdfAndShare(entry);
  else alert("✓ Guardado en Bitácora Global.");
}
async function shareBinaryFile(fileName, base64Data, mimeType) {
  if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Filesystem && window.Capacitor.Plugins.Share) {
    try {
      var saved = await window.Capacitor.Plugins.Filesystem.writeFile({ path: fileName, data: base64Data, directory: 'CACHE' });
      await window.Capacitor.Plugins.Share.share({ title: fileName, text: 'Documento FiberHelp', url: saved.uri });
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
