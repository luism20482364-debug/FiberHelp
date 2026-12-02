// =========================================================================
// 1. AUTO-LLENADO DE TICKETS DESDE WHATSAPP (CALIBRADO PARA SOPORTE FTTH)
// =========================================================================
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
    if (/los|rojo|sin\s*servicio|ca[ií]do|no\s*navega/i.test(fault)) {
      sel.value = "Sin servicio (LED LOS rojo)";
      toggleCustomFault();
    } else if (/intermiten|corte|se\s*cae/i.test(fault)) {
      sel.value = "Intermitencia / Cortes";
      toggleCustomFault();
    } else if (/atenuaci[oó]n|lenta|lento|potencia/i.test(fault)) {
      sel.value = "Alta atenuación";
      toggleCustomFault();
    } else {
      sel.value = "Personalizada";
      toggleCustomFault();
      document.getElementById('fltCustomDesc').value = fault;
    }
  }
  alert("¡Ticket #" + (ticket || "") + " cargado correctamente!");
}

// =========================================================================
// 2. VISTA PREVIA EN BITÁCORA Y RESUMEN DIARIO DE MATERIALES
// =========================================================================
var lastDailySummaryText = "";

function calculateDailyMaterials() {
  var box = document.getElementById('dailyMaterialsBox');
  if (!box) return;

  var todayStr = new Date().toLocaleDateString();
  var totals = { dropM: 0, conn: 0, tens: 0, ros: 0, patch: 0, strap: 0, sleeve: 0, orders: 0 };

  function extractNum(text, regex) {
    var m = text.match(regex);
    return m && m.at(1) ? (parseFloat(m.at(1)) || 0) : 0;
  }

  appLogs.forEach(function(item) {
    var itemDateOnly = (item.date || "").split(",").at(0).trim();
    if (itemDateOnly === todayStr) {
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

  if (totals.orders === 0) {
    box.innerHTML = "<span style='color:#94a3b8;'>Aún no hay instalaciones o fallas registradas hoy (" + todayStr + ").</span>";
    lastDailySummaryText = "";
    return;
  }

  box.innerHTML =
    "<div style='margin-bottom:6px; color:#38bdf8;'><strong>Órdenes ejecutadas hoy (" + todayStr + "): " + totals.orders + "</strong></div>" +
    "<div class='grid-2'>" +
      "<div>• Cable Drop: <strong>" + totals.dropM + " m</strong></div>" +
      "<div>• Conect. SC/APC: <strong>" + totals.conn + " und</strong></div>" +
      "<div>• Tensores/Herrajes: <strong>" + totals.tens + " und</strong></div>" +
      "<div>• Rosetas/Acopl.: <strong>" + totals.ros + " und</strong></div>" +
      "<div>• Patchcords: <strong>" + totals.patch + " und</strong></div>" +
      "<div>• Mangas Fusión: <strong>" + totals.sleeve + " und</strong></div>" +
      "<div>• Grapas/Precintos: <strong>" + totals.strap + " und</strong></div>" +
    "</div>";

  lastDailySummaryText =
    "📦 *CIERRE DE MATERIALES FIBERHELP (" + todayStr + ")*\n" +
    "• Órdenes cerradas: *" + totals.orders + "*\n" +
    "• Cable Drop: *" + totals.dropM + " m*\n" +
    "• Conectores SC/APC: *" + totals.conn + " und*\n" +
    "• Tensores/Herrajes: *" + totals.tens + " und*\n" +
    "• Rosetas/Acopladores: *" + totals.ros + " und*\n" +
    "• Patchcords: *" + totals.patch + " und*\n" +
    "• Mangas de Fusión: *" + totals.sleeve + " und*\n" +
    "• Grapas/Precintos: *" + totals.strap + " und*";
}

function shareDailyMaterialsWhatsApp() {
  if (!lastDailySummaryText) { alert("No hay materiales consumidos hoy para enviar."); return; }
  window.open("https://whatsapp.com" + encodeURIComponent(lastDailySummaryText), "_blank");
}

function renderGlobalLogs() {
  calculateDailyMaterials();
  var box = document.getElementById('globalLogsContainer');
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
      '<button type="button" class="btn btn-cyan" style="padding:7px; font-size:0.8rem;" onclick="openReportPreview(' + item.id + ')">👁️ Vista Previa antes de Exportar</button>' +
    '</div>';
  }).join('');
}

function openReportPreview(id) {
  var entry = appLogs.find(function(x) { return x.id === id; });
  if (!entry) return;

  var photosHtml = '';
  if (entry.photos && entry.photos.length > 0) {
    photosHtml = '<div style="margin-top:12px; font-weight:bold; color:#0f172a;">Evidencia Fotográfica (' + entry.photos.length + '):</div>' +
      '<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:6px;">' +
      entry.photos.map(function(p) {
        return '<div style="border:1px solid #cbd5e1; border-radius:6px; padding:4px; text-align:center;">' +
          '<img src="' + p.img + '" style="width:100%; height:95px; object-fit:cover; border-radius:4px;" />' +
          '<div style="font-size:0.72rem; margin-top:3px; color:#334155;">' + p.title + '</div>' +
        '</div>';
      }).join('') + '</div>';
  }

  var sigHtml = entry.signature
    ? '<div style="margin-top:10px;"><strong>Firma del Cliente:</strong><br><img src="' + entry.signature + '" style="height:55px; border-bottom:1px solid #64748b;" /></div>'
    : '';

  document.getElementById('previewContent').innerHTML =
    '<div style="background:#f1f5f9; padding:8px; border-radius:6px; margin-bottom:10px;">' +
      '<div><strong>Tipo:</strong> ' + entry.type + '</div>' +
      '<div><strong>Fecha:</strong> ' + entry.date + '</div>' +
      '<div><strong>Registro:</strong> ' + entry.title + '</div>' +
    '</div>' +
    '<div style="white-space:pre-line; color:#1e293b;">' + entry.details.replace(/\s\|\s/g, '\n• ') + '</div>' +
    photosHtml + sigHtml;

  document.getElementById('btnPreviewExport').onclick = function() { generateSinglePdfAndShare(entry); };
  document.getElementById('previewModal').style.display = 'block';
}

function closePreviewModal() {
  document.getElementById('previewModal').style.display = 'none';
}
// =========================================================================
// 3. FIRMA TÁCTIL, GUARDADO CON MATERIALES, INDEXEDDB, PDF Y MARCA DE AGUA
// =========================================================================
var sigState = { sigCanvasInstall: false, sigCanvasFault: false };

function initSignaturePad(canvasId) {
  var canvas = document.getElementById(canvasId);
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 2.5; ctx.lineCap = "round";
  var drawing = false;

  function getPos(e) {
    var rect = canvas.getBoundingClientRect();
    var touch = e.touches ? e.touches.item(0) : e;
    return {
      x: (touch.clientX - rect.left) * (canvas.width / rect.width),
      y: (touch.clientY - rect.top) * (canvas.height / rect.height)
    };
  }
  function startDraw(e) {
    drawing = true; sigState[canvasId] = true;
    var p = getPos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y);
    if (e.cancelable) e.preventDefault();
  }
  function moveDraw(e) {
    if (!drawing) return;
    var p = getPos(e); ctx.lineTo(p.x, p.y); ctx.stroke();
    if (e.cancelable) e.preventDefault();
  }
  function endDraw() { drawing = false; }

  canvas.addEventListener('touchstart', startDraw, { passive: false });
  canvas.addEventListener('touchmove', moveDraw, { passive: false });
  canvas.addEventListener('touchend', endDraw);
  canvas.addEventListener('mousedown', startDraw);
  canvas.addEventListener('mousemove', moveDraw);
  canvas.addEventListener('mouseup', endDraw);
}

function clearSignature(canvasId) {
  var canvas = document.getElementById(canvasId);
  if (canvas) canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
  sigState[canvasId] = false;
}

function getSignatureData(canvasId) {
  if (!sigState[canvasId]) return null;
  var canvas = document.getElementById(canvasId);
  return canvas ? canvas.toDataURL('image/png') : null;
}

initSignaturePad('sigCanvasInstall');
initSignaturePad('sigCanvasFault');

var fiberDb = null;
function initFiberIndexedDB() {
  if (!window.indexedDB) return;
  var req = indexedDB.open("FiberHelpEnterpriseDB", 1);
  req.onupgradeneeded = function(e) {
    var db = e.target.result;
    if (!db.objectStoreNames.contains("logs")) db.createObjectStore("logs", { keyPath: "id" });
  };
  req.onsuccess = function(e) {
    fiberDb = e.target.result;
    var tx = fiberDb.transaction("logs", "readonly");
    var getAllReq = tx.objectStore("logs").getAll();
    getAllReq.onsuccess = function() {
      var items = getAllReq.result || [];
      if (items.length > 0) {
        appLogs = items.sort(function(a, b) { return b.id - a.id; });
        updateLogBadge();
      }
    };
  };
}

function persistNewEntry(entry, shareNow) {
  appLogs.unshift(entry);
  if (fiberDb) {
    try { fiberDb.transaction("logs", "readwrite").objectStore("logs").put(entry); } catch (e) {}
  }
  try {
    var light = appLogs.slice(0, 15).map(function(x) {
      return { id: x.id, type: x.type, date: x.date, title: x.title, details: x.details };
    });
    localStorage.setItem('fiberhelp_logs_v2', JSON.stringify(light));
  } catch (e) {}
  updateLogBadge();
  if (shareNow) generateSinglePdfAndShare(entry);
  else alert("Registro guardado correctamente en la Bitácora Global.");
}

deleteLog = function(id) {
  if (fiberDb) {
    try { fiberDb.transaction("logs", "readwrite").objectStore("logs").delete(id); } catch (e) {}
  }
  appLogs = appLogs.filter(function(x) { return x.id !== id; });
  localStorage.setItem('fiberhelp_logs_v2', JSON.stringify(appLogs.slice(0, 15)));
  updateLogBadge();
  renderGlobalLogs();
};

saveInstallationActa = function(shareNow) {
  var client = document.getElementById('instClient').value.trim() || "Cliente";
  var addr = document.getElementById('instAddress') ? (document.getElementById('instAddress').value.trim() || "Sin dirección") : "Sin dirección";
  var nap = document.getElementById('instNapCode').value.trim().toUpperCase() || "NAP-01";
  var port = document.getElementById('instNapPort').value;
  var dropM = document.getElementById('instDropMeters').value || "0";

  var mats = "Materiales: " + dropM + "m Drop, " +
    (document.getElementById('matInstConn') ? document.getElementById('matInstConn').value : 2) + " Conect. SC/APC, " +
    (document.getElementById('matInstTens') ? document.getElementById('matInstTens').value : 2) + " Tensores, " +
    (document.getElementById('matInstRos') ? document.getElementById('matInstRos').value : 1) + " Roseta, " +
    (document.getElementById('matInstPatch') ? document.getElementById('matInstPatch').value : 1) + " Patchcord, " +
    (document.getElementById('matInstStrap') ? document.getElementById('matInstStrap').value : 6) + " Grapas";

  var entry = {
    id: Date.now(),
    type: "INSTALACIÓN FTTH",
    date: new Date().toLocaleString(),
    title: client + " (" + nap + " - " + port + ")",
    details: "Dirección: " + addr + " | Perfil: " + document.getElementById('instWanProfile').value + " | SN: " + (document.getElementById('instOntSn').value || '-') + " | NAP Out: " + document.getElementById('instNapPower').value + " dBm | Roseta In: " + document.getElementById('instOntPower').value + " dBm | GPS Casa: " + (document.getElementById('instClientGps').value || '-') + " | " + mats,
    photos: installPhotos.filter(function(p) { return p.img; }).map(function(p) { return { title: p.title, img: p.img }; }),
    signature: getSignatureData('sigCanvasInstall')
  };

  persistNewEntry(entry, shareNow);
  syncInstallationToCloud(nap, port, client, document.getElementById('instOntSn').value, document.getElementById('instOntPower').value, entry);
};

saveFaultReport = function(shareNow) {
  var ticket = document.getElementById('fltTicket').value.trim() || ("TCK-" + Math.floor(1000 + Math.random() * 9000));
  var client = document.getElementById('fltClient').value.trim() || "Cliente";
  var fType = document.getElementById('fltType').value === 'Personalizada'
    ? (document.getElementById('fltCustomDesc').value.trim() || "Falla personalizada")
    : document.getElementById('fltType').value;

  var mats = "Materiales: " +
    (document.getElementById('matFltConn') ? document.getElementById('matFltConn').value : 0) + " Conect. SC/APC, " +
    (document.getElementById('matFltSleeve') ? document.getElementById('matFltSleeve').value : 0) + " Mangas Fusión, " +
    (document.getElementById('matFltTens') ? document.getElementById('matFltTens').value : 0) + " Tensores, " +
    (document.getElementById('matFltDrop') ? document.getElementById('matFltDrop').value : 0) + "m Drop, " +
    (document.getElementById('matFltRos') ? document.getElementById('matFltRos').value : 0) + " Roseta/Acopl.";

  var entry = {
    id: Date.now(),
    type: "REPORTE DE FALLA",
    date: new Date().toLocaleString(),
    title: "Ticket #" + ticket + " — " + client,
    details: "Falla: " + fType + " | Tel: " + (document.getElementById('fltPhone').value || '-') + " | Dir: " + (document.getElementById('fltAddress').value || '-') + " | Perfil: " + document.getElementById('fltProfile').value + " | OPM: " + document.getElementById('fltMeasPower').value + " dBm | " + mats,
    photos: faultPhotos.filter(function(p) { return p.img; }).map(function(p) { return { title: p.title, img: p.img }; }),
    signature: getSignatureData('sigCanvasFault')
  };

  persistNewEntry(entry, shareNow);
  supabaseFetch("cloud_logs", "POST", { id: entry.id, type: entry.type, date_str: entry.date, title: entry.title, details: entry.details });
};

generateSinglePdfAndShare = function(entry) {
  if (!window.jspdf) { alert("Error cargando motor PDF."); return; }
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
    if (x === 108) y += 70;
  }

  if (entry.signature) {
    if (y > 240) { doc.addPage(); y = 20; }
    doc.setFont(undefined, "bold"); doc.setFontSize(10);
    doc.text("Firma de Conformidad del Cliente:", 14, y + 6);
    try { doc.addImage(entry.signature, 'PNG', 14, y + 9, 65, 25); } catch (e) {}
    doc.line(14, y + 36, 85, y + 36);
  }

  var pdfBase64 = doc.output('datauristring').split(',').at(1);
  shareBinaryFile("FiberHelp_" + Date.now() + ".pdf", pdfBase64, "application/pdf");
};

onPhotoCaptured = function(e) {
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
      var maxW = 1024;
      var scale = img.width > maxW ? (maxW / img.width) : 1;
      var w = Math.round(img.width * scale), h = Math.round(img.height * scale);
      var canvas = document.createElement('canvas');
// =========================================================================
// 4. ESCÁNER COMPACTO (CÁMARA TRASERA PRINCIPAL + LUZ + ZOOM + LENTE)
// =========================================================================
var html5QrScanner = null, scannerTorchOn = false, scannerZoomLevel = 1;
var availableRearCams = [], currentCamIdx = 0;

function startOntScanner() {
  var oldModal = document.getElementById('scannerModal');
  if (oldModal) oldModal.remove();

  var modal = document.createElement('div');
  modal.id = 'scannerModal';
  modal.style.cssText = "display:block; position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(2,6,23,0.96); z-index:3000; padding:10px; overflow-y:auto;";
  modal.innerHTML =
    '<div style="max-width:440px; margin:8px auto; background:#0f172a; border:2px solid #06b6d4; border-radius:14px; padding:12px; text-align:center;">' +
      '<h3 style="color:#06b6d4; margin:0 0 6px; font-size:0.95rem;">Escanear Código de Barras / QR ONT</h3>' +
      '<div id="qrReaderBox" style="width:100%; height:200px; max-height:200px; background:#000; border-radius:8px; overflow:hidden; position:relative;"></div>' +
      '<div id="scannerStatus" style="font-size:0.76rem; color:#94a3b8; margin:6px 0;">Iniciando cámara trasera principal...</div>' +
      '<div class="grid-3" style="margin-bottom:8px;">' +
        '<button type="button" class="btn btn-amber" style="padding:8px 4px; font-size:0.78rem;" onclick="toggleScannerTorch()">🔦 Luz</button>' +
        '<button type="button" class="btn btn-violet" style="padding:8px 4px; font-size:0.78rem;" onclick="toggleScannerZoom()">🔍 2x</button>' +
        '<button type="button" class="btn btn-dark" style="padding:8px 4px; font-size:0.78rem;" onclick="switchScannerLens()">🔄 Lente</button>' +
      '</div>' +
      '<input type="file" id="qrFileInput" accept="image/*" capture="environment" style="display:none;" onchange="scanOntFromPhoto(event)" />' +
      '<button type="button" class="btn btn-cyan" style="margin-bottom:8px; padding:9px; font-size:0.82rem;" onclick="document.getElementById(\'qrFileInput\').click()">📸 Tomar Foto Nítida a Etiqueta</button>' +
      '<button type="button" class="btn btn-rose" style="width:100%; padding:9px; font-size:0.82rem;" onclick="stopOntScanner()">Cancelar / Cerrar</button>' +
    '</div>';
  document.body.appendChild(modal);

  scannerTorchOn = false; scannerZoomLevel = 1;
  if (typeof Html5Qrcode === 'undefined') {
    document.getElementById('scannerStatus').innerText = "Usa el botón azul para tomar foto nítida.";
    return;
  }

  Html5Qrcode.getCameras().then(function(cameras) {
    if (!cameras || cameras.length === 0) { launchSelectedCamera({ facingMode: "environment" }); return; }
    var nonFront = cameras.filter(function(c) { return !/front|selfie|user|delantera/i.test(c.label); });
    availableRearCams = nonFront.length > 0 ? nonFront : cameras;
    currentCamIdx = availableRearCams.length - 1;
    launchSelectedCamera(availableRearCams.at(currentCamIdx).id);
  }).catch(function() {
    launchSelectedCamera({ facingMode: "environment" });
  });
}

function launchSelectedCamera(camConfig) {
  var status = document.getElementById('scannerStatus');
  function startStream(cfg) {
    html5QrScanner = new Html5Qrcode("qrReaderBox");
    html5QrScanner.start(
      cfg,
      { fps: 12, qrbox: { width: 240, height: 100 }, videoConstraints: { width: { ideal: 1280 }, height: { ideal: 720 }, advanced: [{ focusMode: "continuous" }] } },
      function(decodedText) { processScannedOntCode(decodedText); },
      function() {}
    ).then(function() {
      var vid = document.querySelector('#qrReaderBox video');
      if (vid) vid.style.cssText = "width:100%; height:200px; object-fit:cover;";
      status.innerText = "Lente " + (currentCamIdx + 1) + "/" + Math.max(1, availableRearCams.length) + " activa. Enfoca el código.";
    }).catch(function() {
      status.innerText = "Toca '🔄 Lente' o usa el botón azul de foto.";
    });
  }
  if (html5QrScanner) {
    try { html5QrScanner.stop().then(function() { html5QrScanner.clear(); startStream(camConfig); }).catch(function() { startStream(camConfig); }); }
    catch (e) { startStream(camConfig); }
  } else { startStream(camConfig); }
}

function switchScannerLens() {
  if (availableRearCams.length <= 1) { alert("No se detectaron más lentes traseras."); return; }
  currentCamIdx = (currentCamIdx + 1) % availableRearCams.length;
  launchSelectedCamera(availableRearCams.at(currentCamIdx).id);
}

function toggleScannerTorch() {
  if (!html5QrScanner) return;
  scannerTorchOn = !scannerTorchOn;
  try { html5QrScanner.applyVideoConstraints({ advanced: [{ torch: scannerTorchOn }] }); } catch (e) {}
}

function toggleScannerZoom() {
  if (!html5QrScanner) return;
  scannerZoomLevel = (scannerZoomLevel === 1) ? 2 : 1;
  try { html5QrScanner.applyVideoConstraints({ advanced: [{ zoom: scannerZoomLevel }] }); } catch (e) {}
}

function scanOntFromPhoto(e) {
  var file = e.target.files.item(0);
  if (!file || typeof Html5Qrcode === 'undefined') return;
  document.getElementById('scannerStatus').innerText = "Analizando código en la foto...";
  var fileScanner = new Html5Qrcode("qrReaderBox");
  fileScanner.scanFile(file, true)
    .then(function(decodedText) { processScannedOntCode(decodedText); })
    .catch(function() { alert("No se pudo leer el código. Acércate más con buena luz."); });
  e.target.value = "";
}

function processScannedOntCode(rawCode) {
  var clean = rawCode.trim();
  var snMatch = clean.match(/(?:SN|GPON|S\/N)?[:=\s]?([A-Z0-9]{12,16})/i);
  var finalSn = snMatch ? snMatch.at(1).toUpperCase() : clean.toUpperCase();
  document.getElementById('instOntSn').value = finalSn;
  stopOntScanner();
  alert("✓ Serial ONT capturado: " + finalSn);
}

function stopOntScanner() {
  if (html5QrScanner) {
    try { html5QrScanner.stop().then(function() { html5QrScanner.clear(); }).catch(function() {}); } catch (e) {}
    html5QrScanner = null;
  }
  var modal = document.getElementById('scannerModal');
  if (modal) modal.remove();
}

// =========================================================================
// 5. MAPA SATELITAL OSP (HERRAJES + RESERVAS) + INGENIERÍA + SUPABASE
// =========================================================================
initKmzMap = function() {
  if (typeof L === 'undefined') {
    document.getElementById('kmzMap').innerHTML = "<div style='padding:25px; text-align:center; color:#94a3b8;'>Cargando motor de mapa...</div>";
    return;
  }
  if (map) { setTimeout(function() { map.invalidateSize(); if (satLayer) satLayer.redraw(); }, 300); return; }
  map = L.map('kmzMap', { zoomControl: true, preferCanvas: true }).setView(new Array(10.2345, -66.6590), 16);
  satLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, crossOrigin: true, updateWhenIdle: false, keepBuffer: 2, attribution: 'Esri Satélite' });
  osmLayer = L.tileLayer('https://a.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, crossOrigin: true, updateWhenIdle: false, attribution: 'Calles' });
  satLayer.addTo(map);
  mapLayersGroup = L.layerGroup().addTo(map);
  map.on('click', onMapClick);
  setTimeout(function() { map.invalidateSize(); centerMapGps(true); }, 450);
  updateKmzSummary();
};

onMapClick = function(e) {
  var lat = e.latlng.lat, lng = e.latlng.lng, tia = TIA_COLORS.at(activeTiaIdx);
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
    id: Date.now(), type: activeTool, name: name, lat: lat, lng: lng, colorIdx: activeTiaIdx,
    cableType: getSelectedCableName(), fiberCap: document.getElementById('kmzFiberCap').value,
    poleType: document.getElementById('kmzPoleType') ? document.getElementById('kmzPoleType').value : "Concreto 12m",
    hardware: document.getElementById('kmzHardware') ? document.getElementById('kmzHardware').value : "Suspensión (Paso)",
    reserveM: document.getElementById('kmzReserveM') ? (parseFloat(document.getElementById('kmzReserveM').value) || 0) : 0,
    cert: null
  });
  if (document.getElementById('kmzReserveM')) document.getElementById('kmzReserveM').value = "0";
  redrawKmzMap(); refreshCertSelector();
};

redrawKmzMap = function() {
  if (!mapLayersGroup) return;
  mapLayersGroup.clearLayers();
  kmzRoutes.forEach(function(r) {
    var tia = TIA_COLORS.at(r.colorIdx);
    L.polyline(r.points, { color: tia.hex, weight: 5 }).bindPopup('<strong>' + r.name + '</strong><br>Cable: ' + r.cableType + '<br>Tramo: <strong>' + r.meters.toFixed(1) + ' m</strong>').addTo(mapLayersGroup);
  });
  var sz = new Array(26, 26), anc = new Array(13, 13);
  kmzNodes.forEach(function(n) {
    var tia = TIA_COLORS.at(n.colorIdx);
    var resBadge = (n.reserveM && n.reserveM > 0) ? 'R' : n.type.charAt(0);
    var iconHtml = '<div style="background:' + tia.hex + '; color:' + tia.text + '; border:2px solid #fff; border-radius:50%; width:26px; height:26px; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:11px;">' + resBadge + '</div>';
        var customIcon = L.divIcon({ html: iconHtml, className: '', iconSize: sz, iconAnchor: anc });
    L.marker(new Array(n.lat, n.lng), { icon: customIcon }).bindPopup('<strong>' + n.name + '</strong> (' + n.type + ')<br>Poste: ' + (n.poleType || '-') + '<br>Herraje: ' + (n.hardware || '-') + (n.reserveM > 0 ? '<br>Reserva: ' + n.reserveM + ' m' : '')).addTo(mapLayersGroup);
  });
  updateKmzSummary();
};

updateKmzSummary = function() {
  var naps = kmzNodes.filter(function(n) { return n.type === 'NAP'; }).length;
  var mufas = kmzNodes.filter(function(n) { return n.type === 'MUFA'; }).length;
  var postes = kmzNodes.filter(function(n) { return n.type === 'POSTE'; }).length;
  var routeM = kmzRoutes.reduce(function(acc, r) { return acc + r.meters; }, 0);
  var reserveTotalM = kmzNodes.reduce(function(acc, n) { return acc + (n.reserveM || 0); }, 0);
  var suspCount = kmzNodes.filter(function(n) { return (n.hardware || "").indexOf("Suspensión") !== -1; }).length;
  var retSimple = kmzNodes.filter(function(n) { return n.hardware === "Retención Simple"; }).length;
  var retDoble = kmzNodes.filter(function(n) { return n.hardware === "Retención Doble"; }).length;
  document.getElementById('kmzSummaryBox').innerHTML =
    '<div><strong>Obra:</strong> ' + naps + ' NAPs • ' + mufas + ' Mufas • ' + postes + ' Postes</div>' +
    '<div><strong>Cable Real:</strong> ' + routeM.toFixed(1) + ' m + <strong>' + reserveTotalM + ' m</strong> reservas = <strong style="color:#10b981;">' + (routeM + reserveTotalM).toFixed(1) + ' m</strong></div>' +
    '<div style="color:#38bdf8;"><strong>Herrajes:</strong> ' + suspCount + ' Suspensión • ' + (retSimple + retDoble * 2) + ' Retenciones</div>';
};

exportAndShareKmz = async function() {
  if (kmzNodes.length === 0 && kmzRoutes.length === 0) { alert("Agrega puntos o rutas primero."); return; }
  var stylesKml = TIA_COLORS.map(function(c, idx) {
    return '<Style id="tia_' + idx + '"><IconStyle><color>' + c.kml + '</color><scale>1.2</scale><Icon><href>http://google.com</href></Icon></IconStyle><LineStyle><color>' + c.kml + '</color><width>4</width></LineStyle></Style>';
  }).join('');
  var placemarksKml = '';
  kmzNodes.forEach(function(n) {
    var tia = TIA_COLORS.at(n.colorIdx);
    var certHtml = n.cert ? '<br/><b>Entrada:</b> ' + n.cert.inputPower + ' dBm<br/>' + n.cert.ports.map(function(p) { return 'P' + p.port + ': ' + p.val + ' dBm'; }).join(' | ') : '';
    placemarksKml += '<Placemark><name>' + n.name + '</name><styleUrl>#tia_' + n.colorIdx + '</styleUrl><description><![CDATA[<b>Elemento:</b> ' + n.type + '<br/><b>Hilo TIA:</b> ' + tia.name + '<br/><b>Cable:</b> ' + n.cableType + '<br/><b>Poste:</b> ' + (n.poleType || '-') + '<br/><b>Herraje:</b> ' + (n.hardware || '-') + '<br/><b>Reserva:</b> ' + (n.reserveM || 0) + ' m' + certHtml + ']]></description><Point><coordinates>' + n.lng + ',' + n.lat + ',0</coordinates></Point></Placemark>';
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
};

function calcEngCapacity() {
  var box = document.getElementById('engCapacityResult');
  if (!box) return;
  var hp = parseInt(document.getElementById('engHp').value) || 0;
  var penPct = parseFloat(document.getElementById('engPenPct').value) || 50;
  var ponRatio = parseInt(document.getElementById('engPonRatio').value) || 64;
  var napSize = parseInt(document.getElementById('engNapSize').value) || 16;
  var avgPlan = parseFloat(document.getElementById('engAvgPlan').value) || 200;
  var targetSubs = Math.ceil(hp * (penPct / 100));
  var napsNeeded = Math.ceil(targetSubs / napSize);
  var ponPortsNeeded = Math.ceil(targetSubs / ponRatio);
  var peakBwGbps = ((targetSubs * avgPlan) / 25) / 1000;
  box.style.borderLeftColor = "#8b5cf6";
  box.innerHTML = '<div>Abonados: <strong>' + targetSubs + '</strong> | Cajas NAP (' + napSize + 'P): <strong style="color:#06b6d4;">' + napsNeeded + '</strong></div><div>Puertos PON OLT (1:' + ponRatio + '): <strong style="color:#10b981;">' + ponPortsNeeded + '</strong> | Capacidad Troncal: <strong>' + peakBwGbps.toFixed(2) + ' Gbps</strong></div>';
}

function exportEngineeringPdf() {
  if (!window.jspdf) { alert("Error cargando motor PDF."); return; }
  var projName = document.getElementById('engProjName').value.trim() || "Proyecto Red FTTH";
  var author = document.getElementById('engProjAuthor').value.trim() || "Ingeniería FiberHelp";
  var doc = new window.jspdf.jsPDF();
  doc.setFillColor(15, 23, 42); doc.rect(0, 0, 210, 28, 'F');
  doc.setFontSize(15); doc.setTextColor(6, 182, 212); doc.setFont(undefined, "bold");
  doc.text("FIBERHELP - MEMORIA DESCRIPTIVA DE INGENIERÍA", 14, 13);
  doc.setFontSize(10); doc.setTextColor(226, 232, 240); doc.setFont(undefined, "normal");
  doc.text("Proyecto: " + projName + " | Fecha: " + new Date().toLocaleDateString(), 14, 21);
  doc.setTextColor(20, 20, 20); doc.setFont(undefined, "bold");
  doc.text("Responsable: " + author, 14, 38);
  doc.setFont(undefined, "normal");
  var summary = "1. Presupuesto Óptico: " + document.getElementById('engBudgetResult').innerText.replace(/\n+/g, " ") +
    "\n\n2. Diseño Mecánico ADSS: " + document.getElementById('engSagResult').innerText.replace(/\n+/g, " ") +
    "\n\n3. Capacidad OLT: " + document.getElementById('engCapacityResult').innerText.replace(/\n+/g, " ");
  doc.text(doc.splitTextToSize(summary, 180), 14, 48);
  shareBinaryFile("Memoria_Ingenieria_" + projName.replace(/\s+/g, "_") + ".pdf", doc.output('datauristring').split(',').at(1), "application/pdf");
}

var SUPABASE_URL = "TU_URL_SUPABASE";
var SUPABASE_KEY = "TU_ANON_KEY_SUPABASE";

async function supabaseFetch(endpoint, method, bodyObj) {
  if (!SUPABASE_URL.startsWith("http")) return null;
  var opts = { method: method || "GET", headers: { "apikey": SUPABASE_KEY, "Authorization": "Bearer " + SUPABASE_KEY, "Content-Type": "application/json", "Prefer": "resolution=merge-duplicates,return=representation" } };
  if (bodyObj) opts.body = JSON.stringify(bodyObj);
  try { var res = await fetch(SUPABASE_URL + "/rest/v1/" + endpoint, opts); return res.ok ? await res.json() : null; } catch (e) { return null; }
}

async function checkNapPortsCloud() {
  var nap = document.getElementById('instNapCode').value.trim().toUpperCase();
  var box = document.getElementById('napCloudStatus');
  if (!nap) { alert("Escribe el código de la caja NAP."); return; }
  box.style.display = "block"; box.innerHTML = "Consultando puertos de <strong>" + nap + "</strong>...";
  var data = await supabaseFetch("nap_ports?nap_code=eq." + encodeURIComponent(nap) + "&select=*", "GET");
  if (!data) { box.innerHTML = "<span style='color:#f59e0b;'>Sin conexión a Supabase o credenciales no configuradas.</span>"; return; }
  if (data.length === 0) { box.innerHTML = "<span style='color:#10b981;'>✓ " + nap + ": Todos los puertos LIBRES.</span>"; return; }
  box.innerHTML = "<div style='color:#38bdf8; font-weight:bold;'>Puertos Ocupados en " + nap + ":</div>" + data.map(function(p) {
    return "• <strong>" + p.port_name + "</strong>: " + (p.client_name || "Cliente") + " (SN: " + (p.ont_sn || "-") + ")";
  }).join("<br>");
}

function syncInstallationToCloud(nap, port, client, sn, pwr, entry) {
  supabaseFetch("nap_ports", "POST", { id: nap + "_" + port.replace(/\s+/g, ""), nap_code: nap, port_name: port, client_name: client, ont_sn: sn || "-", power_dbm: pwr || "-" });
  supabaseFetch("cloud_logs", "POST", { id: entry.id, type: entry.type, date_str: entry.date, title: entry.title, details: entry.details });
}

initFiberIndexedDB();
calcEngCapacity();
