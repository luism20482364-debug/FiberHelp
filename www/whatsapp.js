async function autoFillFaultFromWhatsApp() {
  var rawText = "";
  if (navigator.clipboard && navigator.clipboard.readText) {
    try { rawText = await navigator.clipboard.readText(); } catch (e) {}
  }
  var userInput = prompt("Pega aquí el ticket de soporte de WhatsApp:", rawText || "");
  if (!userInput) return;

  var clean = userInput.replace(/\*/g, "").replace(/\r/g, "");
  var lines = clean.split("\n").map(function(l) {
    return l.replace(/^[\s\.\-\•\*\:]+/, "").trim();
  });

  function findValue(keywords) {
    for (var i = 0; i < lines.length; i++) {
      var line = lines.at(i);
      for (var k = 0; k < keywords.length; k++) {
        var kw = keywords.at(k);
        var regex = new RegExp("^" + kw + "\\s*[:=-]?\\s*(.+)", "i");
        var match = line.match(regex);
        if (match && match.at(1)) return match.at(1).trim();
      }
    }
    return "";
  }

  var ticket = findValue(["n° ticket", "nro ticket", "ticket", "reporte", "caso", "orden"]);
  var client = findValue(["nombre", "cliente", "titular", "abonado", "usuario"]);
  var phone = findValue(["teléfono", "telefono", "telf", "tlf", "cel", "celular", "contacto"]);
  var address = findValue(["ubicación", "ubicacion", "dirección", "direccion", "dir", "sector", "domicilio"]);
  var ref = findValue(["referencia", "ref", "punto de referencia", "cerca de"]);
  var fault = findValue(["tipo de falla", "falla", "motivo", "problema", "avería", "averia", "reporta"]);

  if (ticket) document.getElementById('fltTicket').value = ticket.replace(/^#/, "");
  if (client) document.getElementById('fltClient').value = client;
  if (phone) document.getElementById('fltPhone').value = phone;
  if (address) document.getElementById('fltAddress').value = address;
  if (ref) document.getElementById('fltRef').value = ref;

  if (/ip\s*est[aá]tica|static|fija/i.test(clean)) document.getElementById('fltProfile').value = "IP Estática";
  else if (/dhcp|ipoe/i.test(clean)) document.getElementById('fltProfile').value = "DHCP";
  else if (/pppoe/i.test(clean)) document.getElementById('fltProfile').value = "PPPoE";
  renderFaultChecklist();

  if (fault) {
    var sel = document.getElementById('fltType');
    if (/los|rojo|sin\s*servicio|ca[ií]do|no\s*navega/i.test(fault)) { sel.value = "Sin servicio (LED LOS rojo)"; toggleCustomFault(); }
    else if (/intermiten|corte|se\s*cae/i.test(fault)) { sel.value = "Intermitencia / Cortes"; toggleCustomFault(); }
    else if (/atenuaci[oó]n|lenta|lento|potencia/i.test(fault)) { sel.value = "Alta atenuación"; toggleCustomFault(); }
    else { sel.value = "Personalizada"; toggleCustomFault(); document.getElementById('fltCustomDesc').value = fault; }
  }
  alert("¡Ticket #" + (ticket || "") + " cargado correctamente!");
}

var lastDailySummaryText = "";
function calculateDailyMaterials() {
  var box = document.getElementById('dailyMaterialsBox');
  if (!box) return;
  var todayStr = new Date().toLocaleDateString();
  var totals = { dropM: 0, conn: 0, tens: 0, ros: 0, patch: 0, strap: 0, sleeve: 0, orders: 0 };
  function extractNum(text, regex) { var m = text.match(regex); return m && m.at(1) ? (parseFloat(m.at(1)) || 0) : 0; }
  appLogs.forEach(function(item) {
    if ((item.date || "").split(",").at(0).trim() === todayStr) {
      totals.orders += 1;
      var d = item.details || "";
      totals.dropM += extractNum(d, /(\d+(?:\.\d+)?)\s*m\s*Drop/i);
      totals.conn += extractNum(d, /(\d+)\s*Conect\.\s*SC\/APC/i);
      totals.tens += extractNum(d, /(\d+)\s*Tensores/i);
      totals.ros += extractNum(d, /(\d+)\s*Roseta/i);
      totals.patch += extractNum(d, /(\d+)\s*Patchcord/i);
      totals.strap += extractNum(d, /(\d+)\s*Grapas/i);
      totals.sleeve += extractNum(d, /(\d+)\s*Mangas\s*Fusi[oó]n/i);
    }
  });
  if (totals.orders === 0) { box.innerHTML = "<span style='color:#94a3b8;'>Sin registros hoy (" + todayStr + ").</span>"; lastDailySummaryText = ""; return; }
  box.innerHTML = "<div style='color:#38bdf8;'><strong>Órdenes hoy (" + todayStr + "): " + totals.orders + "</strong></div><div class='grid-2'><div>• Drop: <strong>" + totals.dropM + " m</strong></div><div>• Conectores: <strong>" + totals.conn + "</strong></div><div>• Tensores: <strong>" + totals.tens + "</strong></div><div>• Rosetas: <strong>" + totals.ros + "</strong></div><div>• Patchcords: <strong>" + totals.patch + "</strong></div><div>• Mangas: <strong>" + totals.sleeve + "</strong></div><div>• Grapas: <strong>" + totals.strap + "</strong></div></div>";
  lastDailySummaryText = "📦 *CIERRE MATERIALES (" + todayStr + ")*\n• Órdenes: *" + totals.orders + "*\n• Drop: *" + totals.dropM + " m*\n• Conectores: *" + totals.conn + "*\n• Tensores: *" + totals.tens + "*\n• Rosetas: *" + totals.ros + "*\n• Patchcords: *" + totals.patch + "*\n• Mangas: *" + totals.sleeve + "*\n• Grapas: *" + totals.strap + "*";
}

function shareDailyMaterialsWhatsApp() {
  if (!lastDailySummaryText) { alert("Sin materiales hoy."); return; }
  window.open("https://whatsapp.com" + encodeURIComponent(lastDailySummaryText), "_blank");
}

function renderGlobalLogs() {
  calculateDailyMaterials();
  var box = document.getElementById('globalLogsContainer');
  if (appLogs.length === 0) { box.innerHTML = '<div class="card" style="text-align:center; color:#94a3b8;">Sin registros guardados.</div>'; return; }
  box.innerHTML = appLogs.map(function(item) {
    var pCount = (item.photos && item.photos.length) ? ' • 📷 ' + item.photos.length + ' foto(s)' : '';
    return '<div class="log-item"><div style="display:flex; justify-content:space-between;"><strong style="color:#06b6d4;">[' + item.type + '] ' + item.title + '</strong><button type="button" class="btn btn-rose" onclick="deleteLog(' + item.id + ')">X</button></div><div style="font-size:0.74rem; color:#94a3b8; margin-bottom:6px;">' + item.date + pCount + '</div><div style="margin-bottom:8px;">' + item.details + '</div><button type="button" class="btn btn-cyan" style="padding:7px; font-size:0.8rem;" onclick="openReportPreview(' + item.id + ')">👁️ Vista Previa</button></div>';
  }).join('');
}

function openReportPreview(id) {
  var entry = appLogs.find(function(x) { return x.id === id; });
  if (!entry) return;
  var photosHtml = (entry.photos && entry.photos.length > 0) ? '<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:8px;">' + entry.photos.map(function(p) { return '<div><img src="' + p.img + '" style="width:100%; height:90px; object-fit:cover; border-radius:4px;" /><div style="font-size:0.7rem;">' + p.title + '</div></div>'; }).join('') + '</div>' : '';
  var sigHtml = entry.signature ? '<div style="margin-top:8px;"><strong>Firma:</strong><br><img src="' + entry.signature + '" style="height:50px;" /></div>' : '';
  document.getElementById('previewContent').innerHTML = '<div><strong>' + entry.type + '</strong> | ' + entry.date + '<br><strong>' + entry.title + '</strong></div><hr><div style="white-space:pre-line;">' + entry.details.replace(/\s\|\s/g, '\n• ') + '</div>' + photosHtml + sigHtml;
  document.getElementById('btnPreviewExport').onclick = function() { generateSinglePdfAndShare(entry); };
  document.getElementById('previewModal').style.display = 'block';
}
function closePreviewModal() { document.getElementById('previewModal').style.display = 'none'; }
var sigState = { sigCanvasInstall: false, sigCanvasFault: false };
function initSignaturePad(canvasId) {
  var canvas = document.getElementById(canvasId);
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 2.5; ctx.lineCap = "round";
  var drawing = false;
  function getPos(e) { var r = canvas.getBoundingClientRect(), t = e.touches ? e.touches.item(0) : e; return { x: (t.clientX - r.left) * (canvas.width / r.width), y: (t.clientY - r.top) * (canvas.height / r.height) }; }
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
initSignaturePad('sigCanvasInstall'); initSignaturePad('sigCanvasFault');

var fiberDb = null;
function initFiberIndexedDB() {
  if (!window.indexedDB) return;
  var req = indexedDB.open("FiberHelpEnterpriseDB", 1);
  req.onupgradeneeded = function(e) { if (!e.target.result.objectStoreNames.contains("logs")) e.target.result.createObjectStore("logs", { keyPath: "id" }); };
  req.onsuccess = function(e) {
    fiberDb = e.target.result;
    var r = fiberDb.transaction("logs", "readonly").objectStore("logs").getAll();
    r.onsuccess = function() { if (r.result && r.result.length > 0) { appLogs = r.result.sort(function(a, b) { return b.id - a.id; }); updateLogBadge(); } };
  };
}

function persistNewEntry(entry, shareNow) {
  appLogs.unshift(entry);
  if (fiberDb) { try { fiberDb.transaction("logs", "readwrite").objectStore("logs").put(entry); } catch (e) {} }
  try { localStorage.setItem('fiberhelp_logs_v2', JSON.stringify(appLogs.slice(0, 15).map(function(x) { return { id: x.id, type: x.type, date: x.date, title: x.title, details: x.details }; }))); } catch (e) {}
  updateLogBadge();
  if (shareNow) generateSinglePdfAndShare(entry); else alert("Guardado en Bitácora Global.");
}

deleteLog = function(id) {
  if (fiberDb) { try { fiberDb.transaction("logs", "readwrite").objectStore("logs").delete(id); } catch (e) {} }
  appLogs = appLogs.filter(function(x) { return x.id !== id; });
  localStorage.setItem('fiberhelp_logs_v2', JSON.stringify(appLogs.slice(0, 15)));
  updateLogBadge(); renderGlobalLogs();
};

saveInstallationActa = function(shareNow) {
  var client = document.getElementById('instClient').value.trim() || "Cliente";
  var addr = document.getElementById('instAddress') ? (document.getElementById('instAddress').value.trim() || "Sin dirección") : "Sin dirección";
  var nap = document.getElementById('instNapCode').value.trim().toUpperCase() || "NAP-01";
  var port = document.getElementById('instNapPort').value;
  var mats = "Materiales: " + (document.getElementById('instDropMeters').value || 0) + "m Drop, " + (document.getElementById('matInstConn') ? document.getElementById('matInstConn').value : 2) + " Conect. SC/APC, " + (document.getElementById('matInstTens') ? document.getElementById('matInstTens').value : 2) + " Tensores, " + (document.getElementById('matInstRos') ? document.getElementById('matInstRos').value : 1) + " Roseta, " + (document.getElementById('matInstPatch') ? document.getElementById('matInstPatch').value : 1) + " Patchcord, " + (document.getElementById('matInstStrap') ? document.getElementById('matInstStrap').value : 6) + " Grapas";
  var entry = { id: Date.now(), type: "INSTALACIÓN FTTH", date: new Date().toLocaleString(), title: client + " (" + nap + " - " + port + ")", details: "Dirección: " + addr + " | Perfil: " + document.getElementById('instWanProfile').value + " | SN: " + (document.getElementById('instOntSn').value || '-') + " | NAP Out: " + document.getElementById('instNapPower').value + " dBm | Roseta In: " + document.getElementById('instOntPower').value + " dBm | GPS: " + (document.getElementById('instClientGps').value || '-') + " | " + mats, photos: installPhotos.filter(function(p) { return p.img; }).map(function(p) { return { title: p.title, img: p.img }; }), signature: getSignatureData('sigCanvasInstall') };
  persistNewEntry(entry, shareNow);
  syncInstallationToCloud(nap, port, client, document.getElementById('instOntSn').value, document.getElementById('instOntPower').value, entry);
};

saveFaultReport = function(shareNow) {
  var ticket = document.getElementById('fltTicket').value.trim() || ("TCK-" + Math.floor(1000 + Math.random() * 9000));
  var client = document.getElementById('fltClient').value.trim() || "Cliente";
  var fType = document.getElementById('fltType').value === 'Personalizada' ? (document.getElementById('fltCustomDesc').value.trim() || "Falla personalizada") : document.getElementById('fltType').value;
  var mats = "Materiales: " + (document.getElementById('matFltConn') ? document.getElementById('matFltConn').value : 0) + " Conect. SC/APC, " + (document.getElementById('matFltSleeve') ? document.getElementById('matFltSleeve').value : 0) + " Mangas Fusión, " + (document.getElementById('matFltTens') ? document.getElementById('matFltTens').value : 0) + " Tensores, " + (document.getElementById('matFltDrop') ? document.getElementById('matFltDrop').value : 0) + "m Drop, " + (document.getElementById('matFltRos') ? document.getElementById('matFltRos').value : 0) + " Roseta/Acopl.";
  var entry = { id: Date.now(), type: "REPORTE DE FALLA", date: new Date().toLocaleString(), title: "Ticket #" + ticket + " — " + client, details: "Falla: " + fType + " | Tel: " + (document.getElementById('fltPhone').value || '-') + " | Dir: " + (document.getElementById('fltAddress').value || '-') + " | Perfil: " + document.getElementById('fltProfile').value + " | OPM: " + document.getElementById('fltMeasPower').value + " dBm | " + mats, photos: faultPhotos.filter(function(p) { return p.img; }).map(function(p) { return { title: p.title, img: p.img }; }), signature: getSignatureData('sigCanvasFault') };
  persistNewEntry(entry, shareNow);
  supabaseFetch("cloud_logs", "POST", { id: entry.id, type: entry.type, date_str: entry.date, title: entry.title, details: entry.details });
};

generateSinglePdfAndShare = function(entry) {
  if (!window.jspdf) { alert("Error motor PDF."); return; }
  var doc = new window.jspdf.jsPDF();
  doc.setFontSize(15); doc.setTextColor(2, 132, 199); doc.text("FIBERHELP - " + entry.type, 14, 18);
  doc.setFontSize(9.5); doc.setTextColor(80); doc.text("Fecha: " + entry.date, 14, 24);
  doc.setFontSize(11); doc.setTextColor(20); doc.text(entry.title, 14, 33);
  var lines = doc.splitTextToSize(entry.details, 180); doc.text(lines, 14, 41);
  var y = 44 + (lines.length * 5.5);
  if (entry.photos && entry.photos.length > 0) {
    var x = 14;
    entry.photos.forEach(function(p) { if (y > 220) { doc.addPage(); y = 20; x = 14; } try { doc.addImage(p.img, 'JPEG', x, y, 85, 58); } catch (e) {} if (x === 14) x = 108; else { x = 14; y += 68; } });
    if (x === 108) y += 68;
  }
  if (entry.signature) { if (y > 240) { doc.addPage(); y = 20; } try { doc.addImage(entry.signature, 'PNG', 14, y + 6, 65, 25); } catch (e) {} }
  shareBinaryFile("FiberHelp_" + Date.now() + ".pdf", doc.output('datauristring').split(',').at(1), "application/pdf");
};

onPhotoCaptured = function(e) {
  var file = e.target.files.item(0);
  if (!file || !currentPhotoContext.module) return;
  var mod = currentPhotoContext.module, idx = currentPhotoContext.index;
  var gpsText = (mod === 'install') ? (document.getElementById('instClientGps').value || document.getElementById('instNapGps').value || "GPS no fijado") : (document.getElementById('fltGps').value || "GPS no fijado");
  var stampText = "FIBERHELP • " + new Date().toLocaleString() + " • " + gpsText;
  var reader = new FileReader();
  reader.onload = function(ev) {
    var img = new Image();
    img.onload = function() {
      var scale = img.width > 1024 ? (1024 / img.width) : 1;
      var w = Math.round(img.width * scale), h = Math.round(img.height * scale);
      var canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
      var ctx = canvas.getContext('2d'); ctx.drawImage(img, 0, 0, w, h);
      var barH = Math.max(28, Math.round(h * 0.065));
      ctx.fillStyle = "rgba(2, 6, 23, 0.78)"; ctx.fillRect(0, h - barH, w, barH);
      ctx.fillStyle = "#38bdf8"; ctx.font = "bold " + Math.max(12, Math.round(barH * 0.48)) + "px Arial";
      ctx.fillText(stampText, 12, h - Math.round(barH * 0.32));
      var arr = (mod === 'install') ? installPhotos : faultPhotos;
      arr.at(idx).img = canvas.toDataURL('image/jpeg', 0.82); renderPhotoSlots(mod);
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file); e.target.value = "";
};
var html5QrScanner = null, scannerTorchOn = false, scannerZoomLevel = 1, availableRearCams = [], currentCamIdx = 0;
function startOntScanner() {
  var oldModal = document.getElementById('scannerModal'); if (oldModal) oldModal.remove();
  var modal = document.createElement('div'); modal.id = 'scannerModal';
  modal.style.cssText = "display:block; position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(2,6,23,0.96); z-index:3000; padding:10px; overflow-y:auto;";
  modal.innerHTML = '<div style="max-width:440px; margin:8px auto; background:#0f172a; border:2px solid #06b6d4; border-radius:14px; padding:12px; text-align:center;"><h3 style="color:#06b6d4; margin:0 0 6px; font-size:0.95rem;">Escanear Código de Barras / QR ONT</h3><div id="qrReaderBox" style="width:100%; height:200px; max-height:200px; background:#000; border-radius:8px; overflow:hidden;"></div><div id="scannerStatus" style="font-size:0.76rem; color:#94a3b8; margin:6px 0;">Iniciando cámara trasera...</div><div class="grid-3" style="margin-bottom:8px;"><button type="button" class="btn btn-amber" style="padding:8px 4px; font-size:0.78rem;" onclick="toggleScannerTorch()">🔦 Luz</button><button type="button" class="btn btn-violet" style="padding:8px 4px; font-size:0.78rem;" onclick="toggleScannerZoom()">🔍 2x</button><button type="button" class="btn btn-dark" style="padding:8px 4px; font-size:0.78rem;" onclick="switchScannerLens()">🔄 Lente</button></div><input type="file" id="qrFileInput" accept="image/*" capture="environment" style="display:none;" onchange="scanOntFromPhoto(event)" /><button type="button" class="btn btn-cyan" style="margin-bottom:8px; padding:9px; font-size:0.82rem;" onclick="document.getElementById(\'qrFileInput\').click()">📸 Tomar Foto Nítida a Etiqueta</button><button type="button" class="btn btn-rose" style="width:100%; padding:9px; font-size:0.82rem;" onclick="stopOntScanner()">Cancelar / Cerrar</button></div>';
  document.body.appendChild(modal);
  if (typeof Html5Qrcode === 'undefined') return;
  Html5Qrcode.getCameras().then(function(cams) {
    if (!cams || cams.length === 0) { launchSelectedCamera({ facingMode: "environment" }); return; }
    var rear = cams.filter(function(c) { return !/front|selfie|user|delantera/i.test(c.label); });
    availableRearCams = rear.length > 0 ? rear : cams;
    currentCamIdx = availableRearCams.length - 1;
    launchSelectedCamera(availableRearCams.at(currentCamIdx).id);
  }).catch(function() { launchSelectedCamera({ facingMode: "environment" }); });
}
function launchSelectedCamera(cfg) {
  function runStream(c) {
    html5QrScanner = new Html5Qrcode("qrReaderBox");
    html5QrScanner.start(c, { fps: 12, qrbox: { width: 240, height: 100 } }, function(txt) { processScannedOntCode(txt); }, function() {})
      .then(function() { var v = document.querySelector('#qrReaderBox video'); if (v) v.style.cssText = "width:100%; height:200px; object-fit:cover;"; document.getElementById('scannerStatus').innerText = "Lente " + (currentCamIdx + 1) + " activa."; })
      .catch(function() { document.getElementById('scannerStatus').innerText = "Toca '🔄 Lente' o usa el botón azul de foto."; });
  }
  if (html5QrScanner) { try { html5QrScanner.stop().then(function() { html5QrScanner.clear(); runStream(cfg); }).catch(function() { runStream(cfg); }); } catch (e) { runStream(cfg); } } else runStream(cfg);
}
function switchScannerLens() { if (availableRearCams.length > 1) { currentCamIdx = (currentCamIdx + 1) % availableRearCams.length; launchSelectedCamera(availableRearCams.at(currentCamIdx).id); } }
function toggleScannerTorch() { if (html5QrScanner) { scannerTorchOn = !scannerTorchOn; try { html5QrScanner.applyVideoConstraints({ advanced: [{ torch: scannerTorchOn }] }); } catch (e) {} } }
function toggleScannerZoom() { if (html5QrScanner) { scannerZoomLevel = (scannerZoomLevel === 1) ? 2 : 1; try { html5QrScanner.applyVideoConstraints({ advanced: [{ zoom: scannerZoomLevel }] }); } catch (e) {} } }
function scanOntFromPhoto(e) { var f = e.target.files.item(0); if (f && typeof Html5Qrcode !== 'undefined') { new Html5Qrcode("qrReaderBox").scanFile(f, true).then(function(t) { processScannedOntCode(t); }).catch(function() { alert("No se leyó el código."); }); } e.target.value = ""; }
function processScannedOntCode(raw) { var m = raw.trim().match(/(?:SN|GPON|S\/N)?[:=\s]?([A-Z0-9]{12,16})/i); var sn = m ? m.at(1).toUpperCase() : raw.trim().toUpperCase(); document.getElementById('instOntSn').value = sn; stopOntScanner(); alert("✓ Serial ONT: " + sn); }
function stopOntScanner() { if (html5QrScanner) { try { html5QrScanner.stop().then(function() { html5QrScanner.clear(); }).catch(function() {}); } catch (e) {} html5QrScanner = null; } var m = document.getElementById('scannerModal'); if (m) m.remove(); }

initKmzMap = function() {
  if (typeof L === 'undefined') return;
  if (map) { setTimeout(function() { map.invalidateSize(); if (satLayer) satLayer.redraw(); }, 300); return; }
  map = L.map('kmzMap', { zoomControl: true, preferCanvas: true }).setView(new Array(10.2345, -66.6590), 16);
  satLayer = L.tileLayer('https://arcgisonline.com{z}/{y}/{x}', { maxZoom: 19, crossOrigin: true, updateWhenIdle: false });
  osmLayer = L.tileLayer('https://openstreetmap.org{z}/{x}/{y}.png', { maxZoom: 19, crossOrigin: true, updateWhenIdle: false });
  satLayer.addTo(map); mapLayersGroup = L.layerGroup().addTo(map); map.on('click', onMapClick);
  setTimeout(function() { map.invalidateSize(); centerMapGps(true); }, 450); updateKmzSummary();
};

onMapClick = function(e) {
  var lat = e.latlng.lat, lng = e.latlng.lng, tia = TIA_COLORS.at(activeTiaIdx);
  if (isTracingRoute) { currentRoutePoints.push(new Array(lat, lng)); if (currentRoutePolyline) map.removeLayer(currentRoutePolyline); currentRoutePolyline = L.polyline(currentRoutePoints, { color: tia.hex, weight: 4, dashArray: '6,6' }).addTo(map); return; }
  var c = kmzNodes.filter(function(n) { return n.type === activeTool; }).length + 1;
  var name = prompt("Nombre " + activeTool + ":", activeTool + "-" + (c < 10 ? "0" + c : c)); if (!name) return;
  kmzNodes.push({ id: Date.now(), type: activeTool, name: name, lat: lat, lng: lng, colorIdx: activeTiaIdx, cableType: getSelectedCableName(), fiberCap: document.getElementById('kmzFiberCap').value, poleType: document.getElementById('kmzPoleType') ? document.getElementById('kmzPoleType').value : "Concreto 12m", hardware: document.getElementById('kmzHardware') ? document.getElementById('kmzHardware').value : "Suspensión (Paso)", reserveM: document.getElementById('kmzReserveM') ? (parseFloat(document.getElementById('kmzReserveM').value) || 0) : 0, cert: null });
  if (document.getElementById('kmzReserveM')) document.getElementById('kmzReserveM').value = "0";
  redrawKmzMap(); refreshCertSelector();
};

redrawKmzMap = function() {
  if (!mapLayersGroup) return; mapLayersGroup.clearLayers();
  kmzRoutes.forEach(function(r) { L.polyline(r.points, { color: TIA_COLORS.at(r.colorIdx).hex, weight: 5 }).addTo(mapLayersGroup); });
  var sz = new Array(26, 26), anc = new Array(13, 13);
  kmzNodes.forEach(function(n) {
    var tia = TIA_COLORS.at(n.colorIdx), badge = (n.reserveM > 0) ? 'R' : n.type.charAt(0);
    var icon = L.divIcon({ html: '<div style="background:' + tia.hex + '; color:' + tia.text + '; border:2px solid #fff; border-radius:50%; width:26px; height:26px; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:11px;">' + badge + '</div>', className: '', iconSize: sz, iconAnchor: anc });
    L.marker(new Array(n.lat, n.lng), { icon: icon }).bindPopup('<strong>' + n.name + '</strong><br>Poste: ' + n.poleType + '<br>Herraje: ' + n.hardware + '<br>Reserva: ' + n.reserveM + ' m').addTo(mapLayersGroup);
  });
  updateKmzSummary();
};

updateKmzSummary = function() {
  var naps = kmzNodes.filter(function(n) { return n.type === 'NAP'; }).length, mufas = kmzNodes.filter(function(n) { return n.type === 'MUFA'; }).length, postes = kmzNodes.filter(function(n) { return n.type === 'POSTE'; }).length;
  var rM = kmzRoutes.reduce(function(a, r) { return a + r.meters; }, 0), resM = kmzNodes.reduce(function(a, n) { return a + (n.reserveM || 0); }, 0);
  var susp = kmzNodes.filter(function(n) { return (n.hardware || "").indexOf("Suspensión") !== -1; }).length;
  var ret = kmzNodes.filter(function(n) { return n.hardware === "Retención Simple"; }).length + (kmzNodes.filter(function(n) { return n.hardware === "Retención Doble"; }).length * 2);
  document.getElementById('kmzSummaryBox').innerHTML = '<div><strong>Obra:</strong> ' + naps + ' NAPs • ' + mufas + ' Mufas • ' + postes + ' Postes</div><div><strong>Cable Real:</strong> ' + (rM + resM).toFixed(1) + ' m (' + resM + ' m cocas)</div><div style="color:#38bdf8;"><strong>Herrajes:</strong> ' + susp + ' Suspensión • ' + ret + ' Retenciones</div>';
};

function calcEngCapacity() {
  var box = document.getElementById('engCapacityResult'); if (!box) return;
  var hp = parseInt(document.getElementById('engHp').value) || 0, pen = parseFloat(document.getElementById('engPenPct').value) || 50, rat = parseInt(document.getElementById('engPonRatio').value) || 64, nap = parseInt(document.getElementById('engNapSize').value) || 16, plan = parseFloat(document.getElementById('engAvgPlan').value) || 200;
  var subs = Math.ceil(hp * (pen / 100));
  box.innerHTML = '<div>Abonados: <strong>' + subs + '</strong> | Cajas NAP: <strong style="color:#06b6d4;">' + Math.ceil(subs / nap) + '</strong></div><div>Puertos PON OLT: <strong style="color:#10b981;">' + Math.ceil(subs / rat) + '</strong> | Troncal: <strong>' + (((subs * plan) / 25) / 1000).toFixed(2) + ' Gbps</strong></div>';
}

function exportEngineeringPdf() {
  if (!window.jspdf) return;
  var proj = document.getElementById('engProjName').value.trim() || "Proyecto FTTH", auth = document.getElementById('engProjAuthor').value.trim() || "Ingeniería";
  var doc = new window.jspdf.jsPDF();
  doc.setFontSize(15); doc.text("FIBERHELP - MEMORIA DE INGENIERÍA: " + proj, 14, 18);
  doc.setFontSize(10); doc.text("Responsable: " + auth + " | Fecha: " + new Date().toLocaleDateString(), 14, 26);
  var txt = "1. Presupuesto Óptico: " + document.getElementById('engBudgetResult').innerText.replace(/\n+/g, " ") + "\n\n2. Vanos ADSS: " + document.getElementById('engSagResult').innerText.replace(/\n+/g, " ") + "\n\n3. Capacidad OLT: " + document.getElementById('engCapacityResult').innerText.replace(/\n+/g, " ");
  doc.text(doc.splitTextToSize(txt, 180), 14, 36);
  shareBinaryFile("Memoria_" + proj.replace(/\s+/g, "_") + ".pdf", doc.output('datauristring').split(',').at(1), "application/pdf");
}

var SUPABASE_URL = "TU_URL_SUPABASE", SUPABASE_KEY = "TU_ANON_KEY_SUPABASE";
async function supabaseFetch(ep, m, body) {
  if (!SUPABASE_URL.startsWith("http")) return null;
  var o = { method: m || "GET", headers: { "apikey": SUPABASE_KEY, "Authorization": "Bearer " + SUPABASE_KEY, "Content-Type": "application/json", "Prefer": "resolution=merge-duplicates,return=representation" } };
  if (body) o.body = JSON.stringify(body);
  try { var r = await fetch(SUPABASE_URL + "/rest/v1/" + ep, o); return r.ok ? await r.json() : null; } catch (e) { return null; }
}
async function checkNapPortsCloud() {
  var nap = document.getElementById('instNapCode').value.trim().toUpperCase(), box = document.getElementById('napCloudStatus');
  if (!nap) { alert("Escribe código NAP."); return; }
  box.style.display = "block"; box.innerHTML = "Consultando " + nap + "...";
  var data = await supabaseFetch("nap_ports?nap_code=eq." + encodeURIComponent(nap) + "&select=*", "GET");
  if (!data) { box.innerHTML = "Sin conexión a Supabase."; return; }
  box.innerHTML = data.length === 0 ? "✓ Todos los puertos LIBRES." : data.map(function(p) { return "• " + p.port_name + ": " + p.client_name + " (SN: " + p.ont_sn + ")"; }).join("<br>");
}
function syncInstallationToCloud(nap, port, client, sn, pwr, entry) {
  supabaseFetch("nap_ports", "POST", { id: nap + "_" + port.replace(/\s+/g, ""), nap_code: nap, port_name: port, client_name: client, ont_sn: sn || "-", power_dbm: pwr || "-" });
  supabaseFetch("cloud_logs", "POST", { id: entry.id, type: entry.type, date_str: entry.date, title: entry.title, details: entry.details });
}

initFiberIndexedDB();
calcEngCapacity();
// =========================================================================
// INTERCEPTOR NATIVO DE CAPACITOR PARA EL BOTÓN ATRÁS DE ANDROID
// =========================================================================
function handleHardwareBack() {
  var scanner = document.getElementById('scannerModal');
  if (scanner && scanner.style.display !== 'none') {
    stopOntScanner();
    return;
  }

  var preview = document.getElementById('previewModal');
  if (preview && preview.style.display === 'block') {
    closePreviewModal();
    return;
  }

  if (currentActiveScreen !== 'home') {
    origOpenView('home');
    currentActiveScreen = 'home';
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
    toast.style.cssText = "position:fixed; bottom:24px; left:50%; transform:translateX(-50%); background:#1e293b; color:#f8fafc; border:1px solid #06b6d4; padding:10px 18px; border-radius:20px; font-size:0.82rem; z-index:9999; box-shadow:0 4px 12px rgba(0,0,0,0.5);";
    document.body.appendChild(toast);
    setTimeout(function() { toast.remove(); }, 1800);
  }
}

document.addEventListener('DOMContentLoaded', function() {
  if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
    window.Capacitor.Plugins.App.addListener('backButton', handleHardwareBack);
  }
});

if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
  window.Capacitor.Plugins.App.addListener('backButton', handleHardwareBack);
}
// =========================================================================
// SISTEMA DE INVENTARIO DE CUADRILLA: STOCK INICIAL -> DESCUENTO -> SALDO
// =========================================================================
var dailyStock = { drop: 1000, conn: 20, tens: 20, ros: 10, patch: 10, misc: 50, adss: 2000, susp: 30, ret: 20 };

function loadInitialStock() {
  try {
    var saved = JSON.parse(localStorage.getItem('fiberhelp_daily_stock') || 'null');
    if (saved) dailyStock = saved;
  } catch (e) {}
  if (document.getElementById('stkDrop')) {
    document.getElementById('stkDrop').value = dailyStock.drop;
    document.getElementById('stkConn').value = dailyStock.conn;
    document.getElementById('stkTens').value = dailyStock.tens;
    document.getElementById('stkRos').value = dailyStock.ros;
    document.getElementById('stkPatch').value = dailyStock.patch;
    document.getElementById('stkMisc').value = dailyStock.misc;
    document.getElementById('stkAdss').value = dailyStock.adss;
    document.getElementById('stkSusp').value = dailyStock.susp;
    document.getElementById('stkRet').value = dailyStock.ret;
  }
}

function saveInitialStock() {
  dailyStock = {
    drop: parseFloat(document.getElementById('stkDrop').value) || 0,
    conn: parseInt(document.getElementById('stkConn').value) || 0,
    tens: parseInt(document.getElementById('stkTens').value) || 0,
    ros: parseInt(document.getElementById('stkRos').value) || 0,
    patch: parseInt(document.getElementById('stkPatch').value) || 0,
    misc: parseInt(document.getElementById('stkMisc').value) || 0,
    adss: parseFloat(document.getElementById('stkAdss').value) || 0,
    susp: parseInt(document.getElementById('stkSusp').value) || 0,
    ret: parseInt(document.getElementById('stkRet').value) || 0
  };
  localStorage.setItem('fiberhelp_daily_stock', JSON.stringify(dailyStock));
  calculateDailyMaterials();
  alert("✓ Inventario inicial de jornada guardado.");
}

// Sobrescribir cálculo diario para mostrar: Recibido | Gastado | Disponible en Camioneta
calculateDailyMaterials = function() {
  var box = document.getElementById('dailyMaterialsBox');
  if (!box) return;
  loadInitialStock();

  var todayStr = new Date().toLocaleDateString();
  var used = { dropM: 0, conn: 0, tens: 0, ros: 0, patch: 0, misc: 0, orders: 0 };

  function extractNum(text, regex) {
    var m = text.match(regex);
    return m && m.at(1) ? (parseFloat(m.at(1)) || 0) : 0;
  }

  appLogs.forEach(function(item) {
    if ((item.date || "").split(",").at(0).trim() === todayStr) {
      used.orders += 1;
      var d = item.details || "";
      used.dropM += extractNum(d, /(\d+(?:\.\d+)?)\s*m\s*Drop/i);
      used.conn += extractNum(d, /(\d+)\s*Conect\.\s*SC\/APC/i);
      used.tens += extractNum(d, /(\d+)\s*Tensores/i);
      used.ros += extractNum(d, /(\d+)\s*Roseta/i);
      used.patch += extractNum(d, /(\d+)\s*Patchcord/i);
      used.misc += extractNum(d, /(\d+)\s*Grapas/i) + extractNum(d, /(\d+)\s*Mangas/i);
    }
  });

  // Consumo actual en Construcción KMZ (Rutas + Reservas Cocas + Herrajes)
  var ospRouteM = (typeof kmzRoutes !== 'undefined') ? kmzRoutes.reduce(function(a, r) { return a + r.meters; }, 0) : 0;
  var ospResM = (typeof kmzNodes !== 'undefined') ? kmzNodes.reduce(function(a, n) { return a + (n.reserveM || 0); }, 0) : 0;
  var usedAdss = ospRouteM + ospResM;
  var usedSusp = (typeof kmzNodes !== 'undefined') ? kmzNodes.filter(function(n) { return (n.hardware || "").indexOf("Suspensión") !== -1; }).length : 0;
  var usedRet = (typeof kmzNodes !== 'undefined') ? (kmzNodes.filter(function(n) { return n.hardware === "Retención Simple"; }).length + (kmzNodes.filter(function(n) { return n.hardware === "Retención Doble"; }).length * 2)) : 0;

  var remDrop = Math.max(0, dailyStock.drop - used.dropM);
  var remConn = Math.max(0, dailyStock.conn - used.conn);
  var remTens = Math.max(0, dailyStock.tens - used.tens);
  var remRos = Math.max(0, dailyStock.ros - used.ros);
  var remPatch = Math.max(0, dailyStock.patch - used.patch);
  var remAdss = Math.max(0, dailyStock.adss - usedAdss);
  var remSusp = Math.max(0, dailyStock.susp - usedSusp);
  var remRet = Math.max(0, dailyStock.ret - usedRet);

  box.innerHTML =
    "<div style='margin-bottom:6px; color:#38bdf8;'><strong>Balance FTTH Hoy (" + todayStr + " • " + used.orders + " órdenes):</strong></div>" +
    "<table class='std-table' style='margin-bottom:10px;'>" +
      "<tr><th>Material</th><th>Recibido</th><th>Gastado</th><th>Queda</th></tr>" +
      "<tr><td>Cable Drop</td><td>" + dailyStock.drop + "m</td><td>" + used.dropM + "m</td><td style='color:#10b981; font-weight:bold;'>" + remDrop + "m</td></tr>" +
      "<tr><td>Conectores</td><td>" + dailyStock.conn + "</td><td>" + used.conn + "</td><td style='color:#10b981; font-weight:bold;'>" + remConn + "</td></tr>" +
      "<tr><td>Tensores</td><td>" + dailyStock.tens + "</td><td>" + used.tens + "</td><td style='color:#10b981; font-weight:bold;'>" + remTens + "</td></tr>" +
      "<tr><td>Rosetas</td><td>" + dailyStock.ros + "</td><td>" + used.ros + "</td><td style='color:#10b981; font-weight:bold;'>" + remRos + "</td></tr>" +
      "<tr><td>Patchcords</td><td>" + dailyStock.patch + "</td><td>" + used.patch + "</td><td style='color:#10b981; font-weight:bold;'>" + remPatch + "</td></tr>" +
    "</table>" +
    "<div style='margin-bottom:4px; color:#10b981;'><strong>Balance Construcción Planta Externa (OSP):</strong></div>" +
    "<table class='std-table'>" +
      "<tr><th>Insumo Obra</th><th>Recibido</th><th>Gastado</th><th>Queda</th></tr>" +
      "<tr><td>Fibra ADSS</td><td>" + dailyStock.adss + "m</td><td>" + usedAdss.toFixed(1) + "m</td><td style='color:#38bdf8; font-weight:bold;'>" + remAdss.toFixed(1) + "m</td></tr>" +
      "<tr><td>H. Suspensión</td><td>" + dailyStock.susp + "</td><td>" + usedSusp + "</td><td style='color:#38bdf8; font-weight:bold;'>" + remSusp + "</td></tr>" +
      "<tr><td>H. Retención</td><td>" + dailyStock.ret + "</td><td>" + usedRet + "</td><td style='color:#38bdf8; font-weight:bold;'>" + remRet + "</td></tr>" +
    "</table>";

  lastDailySummaryText =
    "📦 *BALANCE DE INVENTARIO FIBERHELP (" + todayStr + ")*\n" +
    "*Órdenes FTTH ejecutadas:* " + used.orders + "\n\n" +
    "🔌 *ACOMETIDAS FTTH (Gastado / Queda):*\n" +
    "• Cable Drop: *" + used.dropM + "m* gastados (Quedan *" + remDrop + "m*)\n" +
    "• Conectores SC/APC: *" + used.conn + "* gastados (Quedan *" + remConn + "*)\n" +
    "• Tensores: *" + used.tens + "* gastados (Quedan *" + remTens + "*)\n" +
    "• Rosetas: *" + used.ros + "* gastadas (Quedan *" + remRos + "*)\n" +
    "• Patchcords: *" + used.patch + "* gastados (Quedan *" + remPatch + "*)\n\n" +
    "🗺️ *CONSTRUCCIÓN OSP (Gastado / Queda):*\n" +
    "• Fibra ADSS (+Cocas): *" + usedAdss.toFixed(1) + "m* (Quedan *" + remAdss.toFixed(1) + "m*)\n" +
    "• Herrajes Suspensión: *" + usedSusp + "* (Quedan *" + remSusp + "*)\n" +
    "• Herrajes Retención: *" + usedRet + "* (Quedan *" + remRet + "*)";
};

// Actualizar también el cuadro resumen dentro de Construcción KMZ mostrando saldo de bobina y herrajes
var origUpdateKmzSummary = updateKmzSummary;
updateKmzSummary = function() {
  origUpdateKmzSummary();
  loadInitialStock();
  var rM = kmzRoutes.reduce(function(a, r) { return a + r.meters; }, 0);
  var resM = kmzNodes.reduce(function(a, n) { return a + (n.reserveM || 0); }, 0);
  var remAdss = Math.max(0, dailyStock.adss - (rM + resM));
  var box = document.getElementById('kmzSummaryBox');
  if (box) {
    box.innerHTML += '<div style="margin-top:4px; padding-top:4px; border-top:1px dashed #334155; color:#f59e0b;"><strong>Saldo Bobina ADSS en Obra:</strong> Quedan <strong>' + remAdss.toFixed(1) + ' m</strong> de ' + dailyStock.adss + ' m recibidos.</div>';
  }
};

loadInitialStock();
// =========================================================================
// HISTORIAL PASO A PASO PARA EL BOTÓN ATRÁS DE ANDROID EN TODOS LOS MÓDULOS
// =========================================================================
var navStack = ['home'];

var baseOpenView = openView;
openView = function(viewName) {
  baseOpenView(viewName);
  if (viewName === 'home') {
    navStack = ['home'];
  } else if (navStack.at(navStack.length - 1) !== viewName) {
    navStack.push(viewName);
  }
};

handleHardwareBack = function() {
  // 1. Cerrar escáner si está abierto
  var scanner = document.getElementById('scannerModal');
  if (scanner && scanner.style.display !== 'none') {
    stopOntScanner();
    return;
  }

  // 2. Cerrar vista previa si está abierta
  var preview = document.getElementById('previewModal');
  if (preview && preview.style.display === 'block') {
    closePreviewModal();
    return;
  }

  // 3. Detectar la pantalla activa real en el DOM
  var activeEl = document.querySelector('.view-screen.active');
  var activeId = activeEl ? activeEl.id.replace('view-', '') : 'home';

  if (activeId !== 'home') {
    if (navStack.length > 1) {
      navStack.pop();
      var prevScreen = navStack.at(navStack.length - 1) || 'home';
      baseOpenView(prevScreen);
    } else {
      navStack = ['home'];
      baseOpenView('home');
    }
    return;
  }

  // 4. Si ya estamos en Inicio, pedir doble toque para salir
  var now = Date.now();
  if (now - lastBackPressTime < 2000) {
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
      window.Capacitor.Plugins.App.exitApp();
    }
  } else {
    lastBackPressTime = now;
    var toast = document.createElement('div');
    toast.innerText = "Presiona Atrás de nuevo para salir de FiberHelp";
    toast.style.cssText = "position:fixed; bottom:24px; left:50%; transform:translateX(-50%); background:#1e293b; color:#f8fafc; border:1px solid #06b6d4; padding:10px 18px; border-radius:20px; font-size:0.82rem; z-index:9999; box-shadow:0 4px 12px rgba(0,0,0,0.5);";
    document.body.appendChild(toast);
    setTimeout(function() { toast.remove(); }, 1800);
  }
};
// =========================================================================
// ALTERNATIVA DEFINITIVA DE MAPA: CARGA SIN BLOQUEO CORS + RADAR GPS EN VIVO
// =========================================================================
var userGpsMarker = null;

initKmzMap = function() {
  var container = document.getElementById('kmzMap');
  if (!container) return;

  if (typeof L === 'undefined') {
    container.innerHTML = "<div style='padding:20px; text-align:center; color:#f59e0b;'>Motor de mapa no encontrado en APK.</div>";
    return;
  }

  // Asegurar altura explícita en píxeles antes de iniciar Leaflet
  container.style.height = "320px";
  container.style.width = "100%";

  if (map) {
    setTimeout(function() {
      map.invalidateSize(true);
    }, 200);
    return;
  }

  // Coordenadas por defecto: Santa Teresa del Tuy, Miranda
  map = L.map('kmzMap', {
    zoomControl: true,
    attributionControl: false
  }).setView(new Array(10.2345, -66.6590), 16);

  // Capa 1: Mapa Callejero Ultra-Rápido CartoDB (Carga en < 1 seg en 3G/4G)
  osmLayer = L.tileLayer('https://{s}://{z}/{x}/{y}.png', {
    subdomains: 'abcd',
    maxZoom: 20
  });

  // Capa 2: Satélite Esri (Sin crossOrigin para evitar bloqueo en Android WebView)
  satLayer = L.tileLayer('https://arcgisonline.com{z}/{y}/{x}', {
    maxZoom: 19
  });

  // Iniciar con el mapa callejero rápido para visualización inmediata y permitir alternar a Satélite
  osmLayer.addTo(map);
  isSatellite = false;

  mapLayersGroup = L.layerGroup().addTo(map);
  map.on('click', onMapClick);

  setTimeout(function() {
    map.invalidateSize(true);
    locateUserOnKmzMap(true);
  }, 350);

  updateKmzSummary();
};

function locateUserOnKmzMap(silent) {
  if (!navigator.geolocation || !map) return;
  navigator.geolocation.getCurrentPosition(
    function(pos) {
      var lat = pos.coords.latitude;
      var lng = pos.coords.longitude;
      map.setView(new Array(lat, lng), 18);

      if (userGpsMarker) map.removeLayer(userGpsMarker);
      userGpsMarker = L.circleMarker(new Array(lat, lng), {
        radius: 8,
        fillColor: "#06b6d4",
        color: "#ffffff",
        weight: 3,
        opacity: 1,
        fillOpacity: 0.9
      }).addTo(map).bindPopup("<strong>Tu Ubicación GPS Actual</strong><br>" + lat.toFixed(6) + ", " + lng.toFixed(6));
    },
    function() {
      if (!silent) alert("Activa el GPS del teléfono para centrar tu ubicación.");
    },
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

centerMapGps = function(silent) {
  locateUserOnKmzMap(silent);
};
// =========================================================================
// REPARACIÓN DE FONDO DE MAPA: SERVIDOR SIN BLOQUEO + MALLA OFFLINE
// =========================================================================
(function injectLeafletFixCss() {
  var st = document.createElement('style');
  st.innerHTML = ".leaflet-tile-container img, .leaflet-tile { visibility: visible !important; opacity: 1 !important; max-width: none !important; max-height: none !important; }";
  document.head.appendChild(st);
})();

initKmzMap = function() {
  var container = document.getElementById('kmzMap');
  if (!container || typeof L === 'undefined') return;
  container.style.height = "320px";
  container.style.width = "100%";

  if (map) {
    setTimeout(function() { map.invalidateSize(true); }, 200);
    return;
  }

  map = L.map('kmzMap', { zoomControl: true, attributionControl: false }).setView(new Array(10.2345, -66.6590), 16);

  // 1. Malla cartográfica instantánea (nunca deja el fondo vacío)
  var GridCanvas = L.GridLayer.extend({
    createTile: function(coords) {
      var tile = document.createElement('canvas');
      var size = this.getTileSize();
      tile.width = size.x; tile.height = size.y;
      var ctx = tile.getContext('2d');
      ctx.fillStyle = "#0b1324";
      ctx.fillRect(0, 0, size.x, size.y);
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 1;
      ctx.strokeRect(0, 0, size.x, size.y);
      ctx.fillStyle = "#334155";
      ctx.font = "10px monospace";
      ctx.fillText("Z" + coords.z + " [" + coords.x + "," + coords.y + "]", 8, 16);
      return tile;
    }
  });
  new GridCanvas({ zIndex: 1 }).addTo(map);

  // 2. Mapa Calles / Híbrido compatible con Android WebView
  osmLayer = L.tileLayer('https://google.com{x}&y={y}&z={z}', {
    maxZoom: 20,
    zIndex: 2
  });

  // 3. Satélite Híbrido (Calles + Fotos Aéreas)
  satLayer = L.tileLayer('https://google.com{x}&y={y}&z={z}', {
    maxZoom: 20,
    zIndex: 2
  });

  // Si un servidor falla, cambiar automáticamente a ArcGIS
  osmLayer.on('tileerror', function() {
    if (!osmLayer._switched) {
      osmLayer._switched = true;
      osmLayer.setUrl('https://arcgisonline.com{z}/{y}/{x}');
    }
  });
  satLayer.on('tileerror', function() {
    if (!satLayer._switched) {
      satLayer._switched = true;
      satLayer.setUrl('https://arcgisonline.com{z}/{y}/{x}');
    }
  });

  satLayer.addTo(map);
  isSatellite = true;

  mapLayersGroup = L.layerGroup().addTo(map);
  map.on('click', onMapClick);

  setTimeout(function() {
    map.invalidateSize(true);
    locateUserOnKmzMap(true);
  }, 350);

  updateKmzSummary();
};
// =========================================================================
// CARGADOR SATELITAL DIRECTO VIA FETCH (EVITA BLOQUEO DE WEBVIEW ANDROID)
// =========================================================================
initKmzMap = function() {
  var container = document.getElementById('kmzMap');
  if (!container || typeof L === 'undefined') return;
  container.style.height = "330px";
  container.style.width = "100%";

  if (map) {
    setTimeout(function() { map.invalidateSize(true); }, 200);
    return;
  }

  map = L.map('kmzMap', { zoomControl: true, attributionControl: false }).setView(new Array(10.2345, -66.6590), 17);

  var FetchTileLayer = L.TileLayer.extend({
    createTile: function(coords, done) {
      var tile = document.createElement('img');
      tile.style.width = "256px";
      tile.style.height = "256px";
      var url = this.getTileUrl(coords);

      fetch(url)
        .then(function(res) { return res.blob(); })
        .then(function(blob) {
          tile.src = URL.createObjectURL(blob);
          done(null, tile);
        })
        .catch(function(err) {
          done(err, tile);
        });
      return tile;
    }
  });

  satLayer = new FetchTileLayer('https://arcgisonline.com{z}/{y}/{x}', {
    maxZoom: 19
  });

  osmLayer = new FetchTileLayer('https://openstreetmap.org{z}/{x}/{y}.png', {
    maxZoom: 19
  });

  satLayer.addTo(map);
  isSatellite = true;

  mapLayersGroup = L.layerGroup().addTo(map);
  map.on('click', onMapClick);

  setTimeout(function() {
    map.invalidateSize(true);
    locateUserOnKmzMap(true);
  }, 350);

  updateKmzSummary();
};
// =========================================================================
// TEMA VISUAL PRO: FONDO TECNOLÓGICO CON SILUETAS DE FIBRA ÓPTICA Y LÁSER
// =========================================================================
(function applyFiberOpticProTheme() {
  var svgBg =
    "<svg xmlns='http://w3.org' width='420' height='420' viewBox='0 0 420 420'>" +
      "<defs>" +
        "<radialGradient id='glowCyan' cx='50%' cy='50%' r='50%'>" +
          "<stop offset='0%' stop-color='#06b6d4' stop-opacity='0.35'/>" +
          "<stop offset='100%' stop-color='#06b6d4' stop-opacity='0'/>" +
        "</radialGradient>" +
        "<radialGradient id='glowEmerald' cx='50%' cy='50%' r='50%'>" +
          "<stop offset='0%' stop-color='#10b981' stop-opacity='0.30'/>" +
          "<stop offset='100%' stop-color='#10b981' stop-opacity='0'/>" +
        "</radialGradient>" +
      "</defs>" +
      "<rect width='420' height='420' fill='#040812'/>" +
      "<path d='M0 60 H140 L180 100 H420' stroke='#0f294a' stroke-width='1.2' fill='none'/>" +
      "<path d='M0 340 H220 L260 300 H420' stroke='#0f294a' stroke-width='1.2' fill='none'/>" +
      "<path d='M80 0 V180 L120 220 V420' stroke='#0f294a' stroke-width='1.2' fill='none'/>" +
      "<path d='M340 0 V130 L300 170 V420' stroke='#0f294a' stroke-width='1.2' fill='none'/>" +
      "<path d='M-20 120 C 110 120, 150 260, 280 260 S 390 150, 440 150' stroke='#06b6d4' stroke-opacity='0.22' stroke-width='2' fill='none'/>" +
      "<path d='M-20 132 C 110 132, 150 272, 280 272 S 390 162, 440 162' stroke='#38bdf8' stroke-opacity='0.14' stroke-width='1.2' fill='none'/>" +
      "<path d='M-20 310 C 120 310, 190 180, 310 180 S 400 290, 440 290' stroke='#10b981' stroke-opacity='0.18' stroke-width='1.8' fill='none'/>" +
      "<path d='M160 -20 C 160 110, 250 160, 250 290 S 180 390, 180 440' stroke='#8b5cf6' stroke-opacity='0.16' stroke-width='1.5' fill='none'/>" +
      "<circle cx='180' cy='100' r='16' fill='url(#glowCyan)'/>" +
      "<circle cx='180' cy='100' r='2.5' fill='#38bdf8' fill-opacity='0.75'/>" +
      "<circle cx='280' cy='260' r='20' fill='url(#glowCyan)'/>" +
      "<circle cx='280' cy='260' r='3' fill='#06b6d4' fill-opacity='0.85'/>" +
      "<circle cx='310' cy='180' r='18' fill='url(#glowEmerald)'/>" +
      "<circle cx='310' cy='180' r='2.8' fill='#10b981' fill-opacity='0.8'/>" +
      "<circle cx='120' cy='220' r='14' fill='url(#glowEmerald)'/>" +
      "<circle cx='120' cy='220' r='2.2' fill='#34d399' fill-opacity='0.7'/>" +
    "</svg>";

  var encodedSvg = "url(\"data:image/svg+xml;utf8," + encodeURIComponent(svgBg) + "\")";

  var style = document.createElement('style');
  style.innerHTML =
    "body {" +
      "background-color: #040812 !important;" +
      "background-image: " + encodedSvg + " !important;" +
      "background-repeat: repeat !important;" +
      "background-attachment: fixed !important;" +
      "background-size: 360px 360px !important;" +
    "}" +
    ".topbar {" +
      "background: rgba(2, 6, 23, 0.88) !important;" +
      "backdrop-filter: blur(12px) !important;" +
      "-webkit-backdrop-filter: blur(12px) !important;" +
      "border-bottom: 1px solid rgba(6, 182, 212, 0.35) !important;" +
      "box-shadow: 0 4px 20px rgba(0, 0, 0, 0.6) !important;" +
    "}" +
    ".logo-box {" +
      "background: linear-gradient(135deg, #06b6d4, #0284c7, #1e1b4b) !important;" +
      "border: 2px solid rgba(56, 189, 248, 0.7) !important;" +
      "box-shadow: 0 0 28px rgba(6, 182, 212, 0.55), inset 0 0 12px rgba(255,255,255,0.25) !important;" +
    "}" +
    ".logo-box span {" +
      "color: #ffffff !important;" +
      "text-shadow: 0 2px 10px rgba(6, 182, 212, 0.9) !important;" +
    "}" +
    ".mission-card {" +
      "backdrop-filter: blur(10px) !important;" +
      "-webkit-backdrop-filter: blur(10px) !important;" +
      "box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.08) !important;" +
      "transition: transform 0.15s ease, box-shadow 0.15s ease !important;" +
    "}" +
    ".mission-card:active {" +
      "transform: scale(0.98) !important;" +
    "}" +
    ".card {" +
      "background: rgba(15, 23, 42, 0.86) !important;" +
      "backdrop-filter: blur(10px) !important;" +
      "-webkit-backdrop-filter: blur(10px) !important;" +
      "border: 1px solid rgba(51, 65, 85, 0.85) !important;" +
      "box-shadow: 0 8px 22px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.05) !important;" +
    "}" +
    "input, select {" +
      "background: rgba(9, 15, 29, 0.92) !important;" +
      "border: 1px solid #334155 !important;" +
      "transition: border-color 0.2s ease, box-shadow 0.2s ease !important;" +
    "}" +
    "input:focus, select:focus {" +
      "outline: none !important;" +
      "border-color: #06b6d4 !important;" +
      "box-shadow: 0 0 0 2px rgba(6, 182, 212, 0.25) !important;" +
    "}" +
    ".btn {" +
      "box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35) !important;" +
      "letter-spacing: 0.2px !important;" +
    "}";

  document.head.appendChild(style);
})();
// =========================================================================
// SELECTOR DUAL PARA FOTOGRAFÍAS: TOMAR CON CÁMARA O SUBIR DESDE GALERÍA
// =========================================================================
(function initPhotoSourceChooser() {
  // Crear input secundario sin atributo capture para abrir Galería
  var galInput = document.createElement('input');
  galInput.type = 'file';
  galInput.id = 'globalGalleryInput';
  galInput.accept = 'image/*';
  galInput.style.display = 'none';
  galInput.onchange = function(e) { onPhotoCaptured(e); };
  document.body.appendChild(galInput);

  // Crear menú modal elegante
  var modal = document.createElement('div');
  modal.id = 'photoSourceModal';
  modal.style.cssText = "display:none; position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(2,6,23,0.88); backdrop-filter:blur(6px); z-index:4000; padding:20px;";
  modal.innerHTML =
    '<div style="max-width:360px; margin:30% auto 0; background:#0f172a; border:1.5px solid #06b6d4; border-radius:16px; padding:18px; text-align:center; box-shadow:0 12px 30px rgba(0,0,0,0.7);">' +
      '<h3 style="color:#f8fafc; margin:0 0 6px; font-size:1.02rem;">Agregar Evidencia Fotográfica</h3>' +
      '<p style="color:#94a3b8; font-size:0.8rem; margin:0 0 14px;">Selecciona cómo deseas cargar la imagen:</p>' +
      '<button type="button" class="btn btn-cyan" style="padding:12px; margin-bottom:10px; font-size:0.9rem;" onclick="choosePhotoMethod(\'camera\')">📷 Tomar Foto con Cámara</button>' +
      '<button type="button" class="btn btn-violet" style="padding:12px; margin-bottom:10px; font-size:0.9rem;" onclick="choosePhotoMethod(\'gallery\')">🖼️ Subir desde Galería</button>' +
      '<button type="button" class="btn btn-dark" style="padding:9px; font-size:0.82rem;" onclick="closePhotoSourceModal()">Cancelar</button>' +
    '</div>';
  document.body.appendChild(modal);
})();

capturePhoto = function(module, index) {
  currentPhotoContext = { module: module, index: index };
  var modal = document.getElementById('photoSourceModal');
  if (modal) modal.style.display = 'block';
};

function choosePhotoMethod(method) {
  closePhotoSourceModal();
  if (method === 'camera') {
    document.getElementById('globalCameraInput').click();
  } else {
    document.getElementById('globalGalleryInput').click();
  }
}

function closePhotoSourceModal() {
  var modal = document.getElementById('photoSourceModal');
  if (modal) modal.style.display = 'none';
}
// =========================================================================
// BOTÓN DE GUARDADO RÁPIDO EN LA BARRA SUPERIOR DE LOS 4 MÓDULOS
// =========================================================================
(function injectTopSaveButtons() {
  var modules = [
    { viewId: "view-install", fn: "saveInstallationActa(false)" },
    { viewId: "view-faults", fn: "saveFaultReport(false)" },
    { viewId: "view-kmz", fn: "saveKmzProjectToLog()" },
    { viewId: "view-eng", fn: "saveEngineeringProjectToLog()" }
  ];

  modules.forEach(function(m) {
    var topbar = document.querySelector("#" + m.viewId + " .topbar");
    if (!topbar) return;
    // Reemplazar la etiqueta decorativa derecha por un botón activo de Guardado
    var badge = topbar.querySelector(".badge-pill");
    if (badge) badge.style.display = "none";

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-emerald";
    btn.style.cssText = "width:auto; padding:6px 12px; font-size:0.78rem; border-radius:8px;";
    btn.innerHTML = "💾 Guardar";
    btn.setAttribute("onclick", m.fn);
    topbar.appendChild(btn);
  });
})();

function saveKmzProjectToLog() {
  if (kmzNodes.length === 0 && kmzRoutes.length === 0) {
    alert("Agrega al menos un punto o tramo de fibra en el mapa antes de guardar.");
    return;
  }
  var naps = kmzNodes.filter(function(n) { return n.type === 'NAP'; }).length;
  var mufas = kmzNodes.filter(function(n) { return n.type === 'MUFA'; }).length;
  var postes = kmzNodes.filter(function(n) { return n.type === 'POSTE'; }).length;
  var routeM = kmzRoutes.reduce(function(a, r) { return a + r.meters; }, 0);
  var resM = kmzNodes.reduce(function(a, n) { return a + (n.reserveM || 0); }, 0);
  var susp = kmzNodes.filter(function(n) { return (n.hardware || "").indexOf("Suspensión") !== -1; }).length;
  var ret = kmzNodes.filter(function(n) { return n.hardware === "Retención Simple"; }).length + (kmzNodes.filter(function(n) { return n.hardware === "Retención Doble"; }).length * 2);

  var projTitle = prompt("Nombre del tramo o proyecto de construcción:", "Obra FTTH (" + naps + " NAPs)");
  if (!projTitle) return;

  var entry = {
    id: Date.now(),
    type: "CONSTRUCCIÓN KMZ",
    date: new Date().toLocaleString(),
    title: projTitle,
    details: "Infraestructura: " + naps + " NAPs, " + mufas + " Mufas, " + postes + " Postes | Cable Tendido: " + routeM.toFixed(1) + " m + " + resM + " m cocas = " + (routeM + resM).toFixed(1) + " m total | Herrajes: " + susp + " Suspensión, " + ret + " Retención",
    photos: []
  };

  // Guardar también copia del mapa para no perderlo
  try {
    localStorage.setItem("fiberhelp_saved_kmz", JSON.stringify({ nodes: kmzNodes, routes: kmzRoutes }));
  } catch (e) {}

  persistNewEntry(entry, false);
  supabaseFetch("cloud_logs", "POST", { id: entry.id, type: entry.type, date_str: entry.date, title: entry.title, details: entry.details });
}

function saveEngineeringProjectToLog() {
  var proj = document.getElementById('engProjName') ? (document.getElementById('engProjName').value.trim() || "Diseño Red FTTH") : "Diseño Red FTTH";
  var budgetTxt = document.getElementById('engBudgetResult') ? document.getElementById('engBudgetResult').innerText.replace(/\n+/g, " ") : "";
  var sagTxt = document.getElementById('engSagResult') ? document.getElementById('engSagResult').innerText.replace(/\n+/g, " ") : "";
  var capTxt = document.getElementById('engCapacityResult') ? document.getElementById('engCapacityResult').innerText.replace(/\n+/g, " ") : "";

  var entry = {
    id: Date.now(),
    type: "INGENIERÍA Y DISEÑO",
    date: new Date().toLocaleString(),
    title: proj,
    details: "Presupuesto PON: " + budgetTxt + " | Mecánico ADSS: " + sagTxt + " | Capacidad OLT: " + capTxt,
    photos: []
  };

  persistNewEntry(entry, false);
  supabaseFetch("cloud_logs", "POST", { id: entry.id, type: entry.type, date_str: entry.date, title: entry.title, details: entry.details });
}
// =========================================================================
// DISEÑO CORPORATIVO PROFESIONAL PARA TODOS LOS REPORTES PDF
// =========================================================================
function drawPdfHeader(doc, subtitle, dateStr) {
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setFillColor(6, 182, 212);
  doc.rect(0, 30, 210, 2, 'F');

  doc.setFillColor(6, 182, 212);
  doc.roundedRect(14, 6, 18, 18, 3, 3, 'F');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(14);
  doc.setFont(undefined, "bold");
  doc.text("FH", 18.5, 18);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text("FIBERHELP TELECOMUNICACIONES", 37, 14);
  doc.setFontSize(9.5);
  doc.setTextColor(56, 189, 248);
  doc.text(subtitle.toUpperCase(), 37, 21);

  doc.setTextColor(203, 213, 225);
  doc.setFontSize(8.5);
  doc.setFont(undefined, "normal");
  doc.text("Fecha: " + dateStr, 150, 14);
  doc.text("Orden Digital Verificada", 150, 20);
}

function drawPdfFooter(doc) {
  var pages = doc.internal.getNumberOfPages();
  for (var i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setDrawColor(203, 213, 225);
    doc.line(14, 284, 196, 284);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text("Generado con FiberHelp • Suite de Operaciones FTTH y Planta Externa", 14, 289);
    doc.text("Página " + i + " de " + pages, 175, 289);
  }
}

generateSinglePdfAndShare = function(entry) {
  if (!window.jspdf) { alert("Error cargando motor PDF."); return; }
  var doc = new window.jspdf.jsPDF();
  drawPdfHeader(doc, entry.type, entry.date);

  var y = 40;
  // Caja Título del Cliente / Ticket
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, y, 182, 12, 2, 2, 'FD');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont(undefined, "bold");
  doc.text(entry.title, 18, y + 8);
  y += 18;

  // Separar detalles técnicos y materiales en filas ordenadas
  var parts = (entry.details || "").split(" | ");
  var techParts = [];
  var matText = "";
  parts.forEach(function(p) {
    if (p.indexOf("Materiales:") === 0) matText = p;
    else techParts.push(p);
  });

  doc.setFontSize(9.5);
  techParts.forEach(function(item, idx) {
    if (y > 265) { doc.addPage(); y = 20; }
    var bg = (idx % 2 === 0) ? 248 : 255;
    doc.setFillColor(bg, bg + 2, 252);
    doc.rect(14, y - 4, 182, 7.5, 'F');
    var colonIdx = item.indexOf(":");
    if (colonIdx > 0) {
      var label = item.slice(0, colonIdx + 1);
      var val = item.slice(colonIdx + 1);
      doc.setFont(undefined, "bold");
      doc.setTextColor(30, 41, 59);
      doc.text(label, 17, y + 1);
      doc.setFont(undefined, "normal");
      doc.setTextColor(51, 65, 85);
      var valLines = doc.splitTextToSize(val.trim(), 135);
      doc.text(valLines, 55, y + 1);
      y += Math.max(7.5, valLines.length * 5.5);
    } else {
      doc.setFont(undefined, "normal");
      doc.text(item, 17, y + 1);
      y += 7.5;
    }
  });

  // Recuadro destacado de Materiales Consumidos
  if (matText) {
    y += 4;
    if (y > 255) { doc.addPage(); y = 20; }
    var matLines = doc.splitTextToSize(matText, 174);
    var boxH = 8 + (matLines.length * 5);
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(16, 185, 129);
    doc.roundedRect(14, y, 182, boxH, 2, 2, 'FD');
    doc.setFont(undefined, "bold");
    doc.setTextColor(6, 95, 70);
    doc.text(matLines, 18, y + 6);
    y += boxH + 8;
  } else {
    y += 6;
  }

  // Galería Fotográfica Enmarcada
  if (entry.photos && entry.photos.length > 0) {
    if (y > 205) { doc.addPage(); y = 20; }
    doc.setFontSize(10.5);
    doc.setFont(undefined, "bold");
    doc.setTextColor(2, 132, 199);
    doc.text("EVIDENCIA FOTOGRÁFICA DE CAMPO (" + entry.photos.length + ")", 14, y);
    y += 5;

    var x = 14;
    entry.photos.forEach(function(p) {
      if (y > 210) { doc.addPage(); y = 20; x = 14; }
      doc.setDrawColor(203, 213, 225);
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(x, y, 88, 66, 2, 2, 'FD');
      try { doc.addImage(p.img, 'JPEG', x + 2, y + 2, 84, 56); } catch (e) {}
      doc.setFontSize(7.5);
      doc.setFont(undefined, "bold");
      doc.setTextColor(51, 65, 85);
      doc.text(p.title.slice(0, 42), x + 4, y + 63);

      if (x === 14) { x = 108; } else { x = 14; y += 71; }
    });
    if (x === 108) y += 71;
  }

  // Recuadro Oficial de Firma del Cliente
  if (entry.signature) {
    if (y > 235) { doc.addPage(); y = 20; }
    doc.setDrawColor(148, 163, 184);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(14, y, 90, 36, 2, 2, 'FD');
    try { doc.addImage(entry.signature, 'PNG', 22, y + 2, 70, 24); } catch (e) {}
    doc.line(20, y + 28, 98, y + 28);
    doc.setFontSize(8);
    doc.setFont(undefined, "bold");
    doc.setTextColor(71, 85, 105);
    doc.text("Firma de Conformidad del Abonado / Cliente", 22, y + 33);
  }

  drawPdfFooter(doc);
  var pdfBase64 = doc.output('datauristring').split(',').at(1);
  shareBinaryFile("FiberHelp_" + entry.type.replace(/\s+/g, "_") + "_" + Date.now() + ".pdf", pdfBase64, "application/pdf");
};
// =========================================================================
// 1. AUTOGUARDADO DE BORRADORES EN SEGUNDO PLANO + LIMPIEZA AL GUARDAR
// =========================================================================
var DRAFT_KEY = "fiberhelp_live_drafts_v1";
var editingLogId = null;

function saveFormDrafts() {
  var drafts = { inputs: {}, selects: {} };
  document.querySelectorAll("#view-install input, #view-faults input, #view-eng input").forEach(function(el) {
    if (el.id && el.type !== "file" && el.type !== "checkbox") {
      drafts.inputs[el.id] = el.value;
    }
  });
  document.querySelectorAll("#view-install select, #view-faults select, #view-eng select").forEach(function(el) {
    if (el.id) drafts.selects[el.id] = el.value;
  });
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts)); } catch (e) {}
}

function restoreFormDrafts() {
  try {
    var raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return;
    var drafts = JSON.parse(raw);
    if (drafts.selects) {
      Object.keys(drafts.selects).forEach(function(id) {
        var el = document.getElementById(id);
        if (el) el.value = drafts.selects[id];
      });
    }
    if (drafts.inputs) {
      Object.keys(drafts.inputs).forEach(function(id) {
        var el = document.getElementById(id);
        if (el) el.value = drafts.inputs[id];
      });
    }
    if (typeof renderInstallWanFields === "function") renderInstallWanFields();
    if (typeof calcInstallOptical === "function") calcInstallOptical();
    if (typeof calcFaultOpm === "function") calcFaultOpm();
    if (typeof calcFaultOtdr === "function") calcFaultOtdr();
    if (typeof calcFaultTia === "function") calcFaultTia();
    if (typeof calcEngBudget === "function") calcEngBudget();
    if (typeof calcEngSag === "function") calcEngSag();
    if (typeof calcEngCapacity === "function") calcEngCapacity();
  } catch (e) {}
}

function clearModuleFormAfterSave(moduleType) {
  localStorage.removeItem(DRAFT_KEY);
  if (moduleType === "install") {
    ["instNapCode", "instSeal", "instNapGps", "instClient", "instDoc", "instOntSn", "instPlan", "instAddress", "instClientGps"].forEach(function(id) {
      var el = document.getElementById(id);
      if (el) el.value = "";
    });
    installPhotos.forEach(function(p) { p.img = null; });
    renderPhotoSlots("install");
    clearSignature("sigCanvasInstall");
  } else if (moduleType === "fault") {
    ["fltTicket", "fltPhone", "fltClient", "fltAddress", "fltRef", "fltCustomDesc", "fltGps"].forEach(function(id) {
      var el = document.getElementById(id);
      if (el) el.value = "";
    });
    faultPhotos.forEach(function(p) { p.img = null; });
    renderPhotoSlots("fault");
    clearSignature("sigCanvasFault");
  }
}

// Escuchar cualquier escritura o selección en tiempo real
document.addEventListener("input", function(e) {
  if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT")) {
    saveFormDrafts();
  }
});
document.addEventListener("change", function(e) {
  if (e.target && e.target.tagName === "SELECT") {
    saveFormDrafts();
  }
});

// =========================================================================
// 2. EDICIÓN DE REPORTES GUARDADOS DESDE LA BITÁCORA GLOBAL
// =========================================================================
var prevPersistEntry = persistNewEntry;
persistNewEntry = function(entry, shareNow) {
  if (editingLogId) {
    // Reemplazar el registro editado conservando su ID original
    entry.id = editingLogId;
    appLogs = appLogs.filter(function(x) { return x.id !== editingLogId; });
    editingLogId = null;
  }
  prevPersistEntry(entry, shareNow);

  if (entry.type === "INSTALACIÓN FTTH") clearModuleFormAfterSave("install");
  if (entry.type === "REPORTE DE FALLA") clearModuleFormAfterSave("fault");
};

function editSavedReport(id) {
  var entry = appLogs.find(function(x) { return x.id === id; });
  if (!entry) return;

  function getDetailVal(prefix) {
    var parts = (entry.details || "").split(" | ");
    for (var i = 0; i < parts.length; i++) {
      if (parts.at(i).indexOf(prefix) === 0) {
        return parts.at(i).slice(prefix.length).trim();
      }
    }
    return "";
  }

  editingLogId = entry.id;

  if (entry.type === "INSTALACIÓN FTTH") {
    var titleMatch = entry.title.match(/^(.+?)\s*\((.+?)\s*-\s*(.+?)\)$/);
    if (titleMatch) {
      document.getElementById("instClient").value = titleMatch.at(1).trim();
      document.getElementById("instNapCode").value = titleMatch.at(2).trim();
      document.getElementById("instNapPort").value = titleMatch.at(3).trim();
    }
    if (document.getElementById("instAddress")) document.getElementById("instAddress").value = getDetailVal("Dirección:");
    document.getElementById("instWanProfile").value = getDetailVal("Perfil:") || "PPPoE";
    renderInstallWanFields();
    var sn = getDetailVal("SN:");
    document.getElementById("instOntSn").value = (sn === "-") ? "" : sn;
    document.getElementById("instNapPower").value = parseFloat(getDetailVal("NAP Out:")) || -16.40;
    document.getElementById("instOntPower").value = parseFloat(getDetailVal("Roseta In:")) || -17.15;
    var gps = getDetailVal("GPS Casa:") || getDetailVal("GPS:");
    document.getElementById("instClientGps").value = (gps === "-") ? "" : gps;
    calcInstallOptical();

    // Restaurar fotos existentes
    if (entry.photos && entry.photos.length > 0) {
      entry.photos.forEach(function(p, idx) {
        if (installPhotos.at(idx)) installPhotos.at(idx).img = p.img;
      });
      renderPhotoSlots("install");
    }
    openView("install");
    alert("✏️ Modo Edición: Corrige los datos necesarios y presiona 'Guardar Acta' o 'Generar PDF'.");

  } else if (entry.type === "REPORTE DE FALLA") {
    var tMatch = entry.title.match(/^Ticket #(.+?)\s*—\s*(.+)$/);
    if (tMatch) {
      document.getElementById("fltTicket").value = tMatch.at(1).trim();
      document.getElementById("fltClient").value = tMatch.at(2).trim();
    }
    var tel = getDetailVal("Tel:");
    document.getElementById("fltPhone").value = (tel === "-") ? "" : tel;
    var dir = getDetailVal("Dir:");
    document.getElementById("fltAddress").value = (dir === "-") ? "" : dir;
    document.getElementById("fltProfile").value = getDetailVal("Perfil:") || "PPPoE";
    renderFaultChecklist();
    document.getElementById("fltMeasPower").value = parseFloat(getDetailVal("OPM:")) || -24.10;
    calcFaultOpm();

    if (entry.photos && entry.photos.length > 0) {
      entry.photos.forEach(function(p, idx) {
        if (faultPhotos.at(idx)) faultPhotos.at(idx).img = p.img;
      });
      renderPhotoSlots("fault");
    }
    openView("faults");
    alert("✏️ Modo Edición: Corrige los datos del ticket y presiona 'Guardar Ticket' o 'Generar PDF'.");

  } else {
    // Edición rápida directa para Construcción KMZ o Ingeniería
    var newTitle = prompt("Editar título del reporte:", entry.title);
    if (newTitle === null) { editingLogId = null; return; }
    var newDetails = prompt("Editar detalles técnicos:", entry.details);
    if (newDetails === null) { editingLogId = null; return; }
    entry.title = newTitle.trim() || entry.title;
    entry.details = newDetails.trim() || entry.details;
    editingLogId = null;
    if (fiberDb) { try { fiberDb.transaction("logs", "readwrite").objectStore("logs").put(entry); } catch (e) {} }
    renderGlobalLogs();
    alert("✓ Reporte actualizado correctamente.");
  }
}

// Añadir el botón "✏️ Editar" en cada tarjeta de la Bitácora Global
renderGlobalLogs = function() {
  calculateDailyMaterials();
  var box = document.getElementById("globalLogsContainer");
  if (appLogs.length === 0) {
    box.innerHTML = '<div class="card" style="text-align:center; color:#94a3b8;">Sin registros guardados.</div>';
    return;
  }
  box.innerHTML = appLogs.map(function(item) {
    var pCount = (item.photos && item.photos.length) ? ' • 📷 ' + item.photos.length + ' foto(s)' : '';
    return '<div class="log-item">' +
      '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">' +
        '<strong style="color:#06b6d4;">[' + item.type + '] ' + item.title + '</strong>' +
        '<button type="button" class="btn btn-rose" onclick="deleteLog(' + item.id + ')">X</button>' +
      '</div>' +
      '<div style="font-size:0.74rem; color:#94a3b8; margin-bottom:6px;">' + item.date + pCount + '</div>' +
      '<div style="margin-bottom:8px;">' + item.details + '</div>' +
      '<div class="grid-2">' +
        '<button type="button" class="btn btn-cyan" style="padding:7px; font-size:0.8rem;" onclick="openReportPreview(' + item.id + ')">👁️ Vista Previa</button>' +
        '<button type="button" class="btn btn-amber" style="padding:7px; font-size:0.8rem;" onclick="editSavedReport(' + item.id + ')">✏️ Editar</button>' +
      '</div>' +
    '</div>';
  }).join("");
};

restoreFormDrafts();
