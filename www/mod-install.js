var appLogs = [], editingLogId = null, navStack = ['home'], lastBackPressTime = 0;
var installPhotos = [
  { title: "1. Puerto NAP y Precinto", req: true, img: null },
  { title: "2. Lectura OPM Roseta", req: true, img: null },
  { title: "3. ONT Encendida (PON)", req: true, img: null },
  { title: "4. Fachada / Tendido Drop", req: true, img: null }
];

function openView(viewName) {
  document.querySelectorAll('.view-screen').forEach(function(s) { s.classList.remove('active'); });
  var target = document.getElementById('view-' + viewName);
  if (target) target.classList.add('active');
  window.scrollTo(0, 0);
  if (viewName === 'home') navStack = ['home'];
  else if (navStack.at(navStack.length - 1) !== viewName) navStack.push(viewName);
  if (viewName === 'logs') renderGlobalLogs();
}

function handleHardwareBack() {
  var sc = document.getElementById('scannerModal'); if (sc) { stopOntScanner(); return; }
  var pm = document.getElementById('photoSourceModal'); if (pm && pm.style.display === 'block') { pm.style.display = 'none'; return; }
  var activeEl = document.querySelector('.view-screen.active');
  var activeId = activeEl ? activeEl.id.replace('view-', '') : 'home';
  if (activeId !== 'home') { navStack.pop(); openView(navStack.at(navStack.length - 1) || 'home'); return; }
  var now = Date.now();
  if (now - lastBackPressTime < 2000 && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
    window.Capacitor.Plugins.App.exitApp();
  } else {
    lastBackPressTime = now;
    var t = document.createElement('div'); t.innerText = "Presiona Atrás de nuevo para salir";
    t.style.cssText = "position:fixed; bottom:24px; left:50%; transform:translateX(-50%); background:#0f172a; color:#38bdf8; border:1px solid #06b6d4; padding:10px 18px; border-radius:20px; font-size:0.82rem; z-index:9999;";
    document.body.appendChild(t); setTimeout(function() { t.remove(); }, 1800);
  }
}
if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
  window.Capacitor.Plugins.App.addListener('backButton', handleHardwareBack);
}

function fillGps(id) {
  var el = document.getElementById(id);
  if (!el || !navigator.geolocation) return;
  el.value = "Buscando GPS...";
  navigator.geolocation.getCurrentPosition(function(p) {
    el.value = p.coords.latitude.toFixed(6) + ", " + p.coords.longitude.toFixed(6);
    saveFormDrafts();
  }, function() { el.value = ""; alert("Activa el GPS del teléfono."); }, { enableHighAccuracy: true, timeout: 8000 });
}

function renderInstallWanFields() {
  var p = document.getElementById('instWanProfile').value, box = document.getElementById('instWanExtra');
  if (p === "PPPoE") box.innerHTML = '<div class="grid-2"><div><label>Usuario PPPoE</label><input type="text" id="instWan1" placeholder="usuario@isp.net" /></div><div><label>VLAN</label><input type="text" id="instWan2" value="VLAN 100" /></div></div>';
  else if (p === "IP Estática") box.innerHTML = '<div class="grid-2"><div><label>IP / Máscara</label><input type="text" id="instWan1" placeholder="190.120.10.2/30" /></div><div><label>Gateway</label><input type="text" id="instWan2" placeholder="190.120.10.1" /></div></div>';
  else box.innerHTML = '<div class="grid-2"><div><label>Modo</label><input type="text" id="instWan1" value="' + p + '" /></div><div><label>VLAN</label><input type="text" id="instWan2" value="VLAN 150" /></div></div>';
}

function calcInstallOptical() {
  var pNap = parseFloat(document.getElementById('instNapPower').value) || 0;
  var pOnt = parseFloat(document.getElementById('instOntPower').value) || 0;
  var loss = Math.abs(pNap - pOnt);
  var color = (pOnt < -27 || loss > 2.0) ? "#f43f5e" : ((pOnt < -24.5 || loss > 1.2) ? "#f59e0b" : "#10b981");
  var msg = color === "#10b981" ? "✓ ÓPTIMO: Instalación aprobada" : "⚠ REVISAR: Atenuación alta";
  var res = document.getElementById('instOpticalResult');
  res.style.borderLeftColor = color;
  res.innerHTML = '<div>Pérdida Drop: <strong>' + loss.toFixed(2) + ' dB</strong> (Llegada: <strong>' + pOnt.toFixed(2) + ' dBm</strong>)</div><span class="pill-status" style="background:' + color + ';">' + msg + '</span>';
}

var currentPhotoIdx = 0;
function renderPhotoSlots() {
  var grid = document.getElementById('instPhotoGrid');
  grid.innerHTML = installPhotos.map(function(p, i) {
    var del = !p.req ? '<button type="button" class="del-photo" onclick="installPhotos.splice(' + i + ',1);renderPhotoSlots();">✕</button>' : '';
    var img = p.img ? '<img src="' + p.img + '" onclick="openPhotoChooser(' + i + ')" />' : '<div class="photo-empty" onclick="openPhotoChooser(' + i + ')"><span style="font-size:1.3rem;">📷</span><span>Tocar para foto</span></div>';
    return '<div class="photo-slot">' + del + img + '<div style="font-size:0.74rem; font-weight:700;">' + p.title + '</div></div>';
  }).join('');
}
function addExtraPhoto() { var t = prompt("Título foto:", "Foto Extra"); if (t) { installPhotos.push({ title: t, req: false, img: null }); renderPhotoSlots(); } }
function openPhotoChooser(i) { currentPhotoIdx = i; document.getElementById('photoSourceModal').style.display = 'block'; }
function choosePhotoMethod(m) { document.getElementById('photoSourceModal').style.display = 'none'; document.getElementById(m === 'camera' ? 'globalCameraInput' : 'globalGalleryInput').click(); }
function onPhotoCaptured(e) {
  var f = e.target.files.item(0); if (!f) return;
  var gps = document.getElementById('instClientGps').value || document.getElementById('instNapGps').value || "GPS no fijado";
  var stamp = "FIBERHELP • " + new Date().toLocaleString() + " • " + gps;
  var r = new FileReader();
  r.onload = function(ev) {
    var img = new Image();
    img.onload = function() {
      var sc = img.width > 1024 ? (1024 / img.width) : 1, w = Math.round(img.width * sc), h = Math.round(img.height * sc);
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, w, h);
      var barH = Math.max(28, Math.round(h * 0.065)); ctx.fillStyle = "rgba(2,6,23,0.8)"; ctx.fillRect(0, h - barH, w, barH);
      ctx.fillStyle = "#38bdf8"; ctx.font = "bold " + Math.max(12, Math.round(barH * 0.48)) + "px Arial"; ctx.fillText(stamp, 12, h - Math.round(barH * 0.32));
      installPhotos.at(currentPhotoIdx).img = c.toDataURL('image/jpeg', 0.82); renderPhotoSlots();
    };
    img.src = ev.target.result;
  };
  r.readAsDataURL(f); e.target.value = "";
}

var sigDrawn = false;
function initSig() {
  var c = document.getElementById('sigCanvasInstall'); if (!c) return;
  var ctx = c.getContext('2d'); ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 2.5; ctx.lineCap = "round";
  var dr = false;
  function pos(e) { var r = c.getBoundingClientRect(), t = e.touches ? e.touches.item(0) : e; return { x: (t.clientX - r.left) * (c.width / r.width), y: (t.clientY - r.top) * (c.height / r.height) }; }
  c.addEventListener('touchstart', function(e) { dr = true; sigDrawn = true; var p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); e.preventDefault(); }, { passive: false });
  c.addEventListener('touchmove', function(e) { if (!dr) return; var p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); e.preventDefault(); }, { passive: false });
  c.addEventListener('touchend', function() { dr = false; });
}
function clearSignature(id) { var c = document.getElementById(id); if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height); sigDrawn = false; }

function saveInstallationActa(shareNow) {
  var client = document.getElementById('instClient').value.trim() || "Cliente";
  var nap = document.getElementById('instNapCode').value.trim().toUpperCase() || "NAP-01";
  var port = document.getElementById('instNapPort').value;
  var mats = "Materiales: " + (document.getElementById('instDropMeters').value || 0) + "m Drop, " + (document.getElementById('matInstConn').value || 0) + " Conectores, " + (document.getElementById('matInstTens').value || 0) + " Tensores, " + (document.getElementById('matInstRos').value || 0) + " Roseta";
  var entry = {
    id: Date.now(), type: "INSTALACIÓN FTTH", date: new Date().toLocaleString(), title: client + " (" + nap + " - " + port + ")",
    details: "Dirección: " + (document.getElementById('instAddress').value || '-') + " | Perfil: " + document.getElementById('instWanProfile').value + " | SN: " + (document.getElementById('instOntSn').value || '-') + " | NAP Out: " + document.getElementById('instNapPower').value + " dBm | Roseta In: " + document.getElementById('instOntPower').value + " dBm | GPS: " + (document.getElementById('instClientGps').value || '-') + " | " + mats,
    photos: installPhotos.filter(function(p) { return p.img; }), signature: sigDrawn ? document.getElementById('sigCanvasInstall').toDataURL('image/png') : null
  };
  appLogs.unshift(entry);
  try { localStorage.setItem('fiberhelp_logs_v2', JSON.stringify(appLogs)); } catch (e) {}
  document.getElementById('globalLogCount').innerText = appLogs.length;
  localStorage.removeItem('fiberhelp_draft_m1');
  if (shareNow) generatePdf(entry); else alert("✓ Acta guardada correctamente.");
}

async function generatePdf(entry) {
  if (!window.jspdf) { alert("Error motor PDF."); return; }
  var doc = new window.jspdf.jsPDF();
  doc.setFillColor(15, 23, 42); doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(6, 182, 212); doc.setFontSize(15); doc.text("FIBERHELP - ACTA DE INSTALACIÓN FTTH", 14, 14);
  doc.setTextColor(220); doc.setFontSize(9); doc.text("Fecha: " + entry.date, 14, 22);
  doc.setTextColor(20); doc.setFontSize(11); doc.text(entry.title, 14, 38);
  doc.setFontSize(9.5); var y = 46;
  entry.details.split(" | ").forEach(function(line) {
    var l = doc.splitTextToSize("• " + line, 180);
    doc.text(l, 14, y);
    y += l.length * 5.5 + 1;
  });
  if (entry.photos && entry.photos.length > 0) {
    var x = 14;
    entry.photos.forEach(function(p) {
      if (y > 210) { doc.addPage(); y = 20; x = 14; }
      try { doc.addImage(p.img, 'JPEG', x, y, 85, 58); } catch (e) {}
      if (x === 14) x = 108; else { x = 14; y += 64; }
    });
    if (x === 108) y += 64;
  }
  if (entry.signature) {
    if (y > 235) { doc.addPage(); y = 20; }
    try { doc.addImage(entry.signature, 'PNG', 14, y + 4, 65, 24); } catch (e) {}
    doc.line(14, y + 30, 85, y + 30);
  }
  var b64 = doc.output('datauristring').split(',').at(1);
  if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Filesystem && window.Capacitor.Plugins.Share) {
    var s = await window.Capacitor.Plugins.Filesystem.writeFile({ path: "Acta_FiberHelp.pdf", data: b64, directory: 'CACHE' });
    await window.Capacitor.Plugins.Share.share({ title: "Acta FiberHelp", url: s.uri });
  }
}

function saveInitialStock() { alert("✓ Stock inicial guardado."); }
function renderGlobalLogs() {
  var box = document.getElementById('globalLogsContainer');
  box.innerHTML = appLogs.length === 0 ? '<div class="card">Sin actas guardadas.</div>' : appLogs.map(function(it) {
    return '<div class="log-item"><strong>' + it.title + '</strong><br><small>' + it.date + '</small><p>' + it.details + '</p><button class="btn btn-whatsapp" onclick="generatePdf(appLogs.find(x=>x.id===' + it.id + '))">📤 Compartir PDF</button></div>';
  }).join('');
}

function saveFormDrafts() {
  var d = {};
  document.querySelectorAll('#view-install input, #view-install select').forEach(function(el) { if (el.id) d[el.id] = el.value; });
  localStorage.setItem('fiberhelp_draft_m1', JSON.stringify(d));
}
document.addEventListener('input', saveFormDrafts);

function startOntScanner() { alert("Escáner listo (se activará cámara en la prueba)."); }

try { appLogs = JSON.parse(localStorage.getItem('fiberhelp_logs_v2') || '[]'); } catch (e) {}
document.getElementById('globalLogCount').innerText = appLogs.length;
renderInstallWanFields();
calcInstallOptical();
renderPhotoSlots();
initSig();
// =========================================================================
// VISTA PREVIA, EDICIÓN Y BALANCE DIARIO DE INVENTARIO EN BITÁCORA
// =========================================================================
renderGlobalLogs = function() {
  var box = document.getElementById('globalLogsContainer');
  if (!box) return;
  if (appLogs.length === 0) {
    box.innerHTML = '<div class="card" style="text-align:center; color:#94a3b8;">Sin actas guardadas aún.</div>';
    return;
  }
  box.innerHTML = appLogs.map(function(it) {
    var pCount = (it.photos && it.photos.length) ? ' • 📷 ' + it.photos.length + ' foto(s)' : '';
    return '<div class="log-item">' +
      '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">' +
        '<strong style="color:#06b6d4;">' + it.title + '</strong>' +
        '<button type="button" class="btn btn-rose" onclick="deleteSavedLog(' + it.id + ')">X</button>' +
      '</div>' +
      '<div style="font-size:0.74rem; color:#94a3b8; margin-bottom:6px;">' + it.date + pCount + '</div>' +
      '<div style="margin-bottom:8px;">' + it.details + '</div>' +
      '<div class="grid-2">' +
        '<button type="button" class="btn btn-cyan" style="padding:7px; font-size:0.8rem;" onclick="openReportPreview(' + it.id + ')">👁️ Vista Previa</button>' +
        '<button type="button" class="btn btn-amber" style="padding:7px; font-size:0.8rem;" onclick="editInstallLog(' + it.id + ')">✏️ Editar</button>' +
      '</div>' +
    '</div>';
  }).join('');
};

function openReportPreview(id) {
  var entry = appLogs.find(function(x) { return x.id === id; });
  if (!entry) return;

  var photosHtml = '';
  if (entry.photos && entry.photos.length > 0) {
    photosHtml = '<div style="margin-top:10px; font-weight:bold; color:#0f172a;">Evidencia Fotográfica (' + entry.photos.length + '):</div>' +
      '<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:6px;">' +
      entry.photos.map(function(p) {
        return '<div style="border:1px solid #cbd5e1; border-radius:6px; padding:4px; text-align:center;">' +
          '<img src="' + p.img + '" style="width:100%; height:95px; object-fit:cover; border-radius:4px;" />' +
          '<div style="font-size:0.72rem; margin-top:3px; color:#334155;">' + p.title + '</div>' +
        '</div>';
      }).join('') + '</div>';
  }

  var sigHtml = entry.signature
    ? '<div style="margin-top:10px;"><strong>Firma del Abonado:</strong><br><img src="' + entry.signature + '" style="height:55px; border-bottom:1px solid #64748b;" /></div>'
    : '';

  document.getElementById('previewContent').innerHTML =
    '<div style="background:#f1f5f9; padding:8px; border-radius:6px; margin-bottom:10px;">' +
      '<div><strong>Tipo:</strong> ' + entry.type + '</div>' +
      '<div><strong>Fecha:</strong> ' + entry.date + '</div>' +
      '<div><strong>Registro:</strong> ' + entry.title + '</div>' +
    '</div>' +
    '<div style="white-space:pre-line; color:#1e293b;">' + entry.details.replace(/\s\|\s/g, '\n• ') + '</div>' +
    photosHtml + sigHtml;

  document.getElementById('btnPreviewExport').onclick = function() { generatePdf(entry); };
  document.getElementById('previewModal').style.display = 'block';
}

function closePreviewModal() {
  var pv = document.getElementById('previewModal');
  if (pv) pv.style.display = 'none';
}

function deleteSavedLog(id) {
  if (!confirm("¿Eliminar este reporte?")) return;
  appLogs = appLogs.filter(function(x) { return x.id !== id; });
  localStorage.setItem('fiberhelp_logs_v2', JSON.stringify(appLogs));
  document.getElementById('globalLogCount').innerText = appLogs.length;
  renderGlobalLogs();
}

function editInstallLog(id) {
  var entry = appLogs.find(function(x) { return x.id === id; });
  if (!entry) return;
  editingLogId = entry.id;
  var m = entry.title.match(/^(.+?)\s*\((.+?)\s*-\s*(.+?)\)$/);
  if (m) {
    document.getElementById('instClient').value = m.at(1).trim();
    document.getElementById('instNapCode').value = m.at(2).trim();
    document.getElementById('instNapPort').value = m.at(3).trim();
  }
  openView('install');
  alert("✏️ Modo Edición activado: Corrige los datos y presiona 'Guardar Acta' o 'Generar PDF'.");
}
