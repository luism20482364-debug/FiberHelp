async function autoFillFaultFromWhatsApp() {
  var rawText = "";
  if (navigator.clipboard && navigator.clipboard.readText) {
    try { rawText = await navigator.clipboard.readText(); } catch (e) {}
  }
  var userInput = prompt("Pega aquí el ticket de soporte de WhatsApp:", rawText || "");
  if (!userInput) return;

  // Limpiar asteriscos, viñetas iniciales (., -, *) y espacios dobles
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
function renderGlobalLogs() {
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

  document.getElementById('previewContent').innerHTML =
    '<div style="background:#f1f5f9; padding:8px; border-radius:6px; margin-bottom:10px;">' +
      '<div><strong>Tipo:</strong> ' + entry.type + '</div>' +
      '<div><strong>Fecha:</strong> ' + entry.date + '</div>' +
      '<div><strong>Registro:</strong> ' + entry.title + '</div>' +
    '</div>' +
    '<div style="white-space:pre-line; color:#1e293b;">' + entry.details.replace(/\s\|\s/g, '\n• ') + '</div>' +
    photosHtml;

  document.getElementById('btnPreviewExport').onclick = function() {
    generateSinglePdfAndShare(entry);
  };
  document.getElementById('previewModal').style.display = 'block';
}

function closePreviewModal() {
  document.getElementById('previewModal').style.display = 'none';
}
function initKmzMap() {
  if (typeof L === 'undefined') {
    document.getElementById('kmzMap').innerHTML = "<div style='padding:25px; text-align:center; color:#94a3b8;'>Cargando motor de mapa...</div>";
    return;
  }
  if (map) {
    setTimeout(function() {
      map.invalidateSize();
      if (satLayer) satLayer.redraw();
    }, 300);
    return;
  }

  // Coordenadas iniciales Santa Teresa del Tuy mientras fija el GPS
  map = L.map('kmzMap', {
    zoomControl: true,
    preferCanvas: true
  }).setView(new Array(10.2345, -66.6590), 16);

  // Servidor Satelital Esri (Rápido y sin bloqueo en Android WebView)
  satLayer = L.tileLayer('https://arcgisonline.com{z}/{y}/{x}', {
    maxZoom: 19,
    crossOrigin: true,
    updateWhenIdle: false,
    keepBuffer: 2,
    attribution: 'Esri Satélite'
  });

  // Servidor Callejero rápido
  osmLayer = L.tileLayer('https://openstreetmap.org{z}/{x}/{y}.png', {
    maxZoom: 19,
    crossOrigin: true,
    updateWhenIdle: false,
    attribution: 'Calles'
  });

  satLayer.addTo(map);
  mapLayersGroup = L.layerGroup().addTo(map);
  map.on('click', onMapClick);

  setTimeout(function() {
    map.invalidateSize();
    centerMapGps(true);
  }, 450);
  updateKmzSummary();
}
function saveInstallationActa(shareNow) {
  var client = document.getElementById('instClient').value.trim() || "Cliente";
  var addr = document.getElementById('instAddress').value.trim() || "Sin dirección";
  var nap = document.getElementById('instNapCode').value.trim() || "NAP-01";
  var port = document.getElementById('instNapPort').value;
  var dropM = document.getElementById('instDropMeters').value || "0";

  var mats = "Materiales: " + dropM + "m Drop, " +
    (document.getElementById('matInstConn').value || 0) + " Conect. SC/APC, " +
    (document.getElementById('matInstTens').value || 0) + " Tensores, " +
    (document.getElementById('matInstRos').value || 0) + " Roseta, " +
    (document.getElementById('matInstPatch').value || 0) + " Patchcord, " +
    (document.getElementById('matInstStrap').value || 0) + " Grapas";

  var entry = {
    id: Date.now(),
    type: "INSTALACIÓN FTTH",
    date: new Date().toLocaleString(),
    title: client + " (" + nap + " - " + port + ")",
    details: "Dirección: " + addr + " | Perfil: " + document.getElementById('instWanProfile').value + " | SN: " + (document.getElementById('instOntSn').value || '-') + " | NAP Out: " + document.getElementById('instNapPower').value + " dBm | Roseta In: " + document.getElementById('instOntPower').value + " dBm | GPS Casa: " + (document.getElementById('instClientGps').value || '-') + " | " + mats,
    photos: installPhotos.filter(function(p) { return p.img; }).map(function(p) { return { title: p.title, img: p.img }; })
  };
  appLogs.unshift(entry);
  localStorage.setItem('fiberhelp_logs_v2', JSON.stringify(appLogs));
  updateLogBadge();
  if (shareNow) generateSinglePdfAndShare(entry);
  else alert("Acta y materiales guardados en la Bitácora Global.");
}

function saveFaultReport(shareNow) {
  var ticket = document.getElementById('fltTicket').value.trim() || ("TCK-" + Math.floor(1000 + Math.random() * 9000));
  var client = document.getElementById('fltClient').value.trim() || "Cliente";
  var fType = document.getElementById('fltType').value === 'Personalizada'
    ? (document.getElementById('fltCustomDesc').value.trim() || "Falla personalizada")
    : document.getElementById('fltType').value;

  var mats = "Materiales: " +
    (document.getElementById('matFltConn').value || 0) + " Conect. SC/APC, " +
    (document.getElementById('matFltSleeve').value || 0) + " Mangas Fusión, " +
    (document.getElementById('matFltTens').value || 0) + " Tensores, " +
    (document.getElementById('matFltDrop').value || 0) + "m Drop, " +
    (document.getElementById('matFltRos').value || 0) + " Roseta/Acopl.";

  var entry = {
    id: Date.now(),
    type: "REPORTE DE FALLA",
    date: new Date().toLocaleString(),
    title: "Ticket #" + ticket + " — " + client,
    details: "Falla: " + fType + " | Tel: " + (document.getElementById('fltPhone').value || '-') + " | Dir: " + (document.getElementById('fltAddress').value || '-') + " | Perfil: " + document.getElementById('fltProfile').value + " | OPM: " + document.getElementById('fltMeasPower').value + " dBm | " + mats,
    photos: faultPhotos.filter(function(p) { return p.img; }).map(function(p) { return { title: p.title, img: p.img }; })
  };
  appLogs.unshift(entry);
  localStorage.setItem('fiberhelp_logs_v2', JSON.stringify(appLogs));
  updateLogBadge();
  if (shareNow) generateSinglePdfAndShare(entry);
  else alert("Ticket y materiales guardados en la Bitácora Global.");
}
var sigState = { sigCanvasInstall: false, sigCanvasFault: false };

function initSignaturePad(canvasId) {
  var canvas = document.getElementById(canvasId);
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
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
    drawing = true;
    sigState[canvasId] = true;
    var p = getPos(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    if (e.cancelable) e.preventDefault();
  }

  function moveDraw(e) {
    if (!drawing) return;
    var p = getPos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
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
  if (!canvas) return;
  canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
  sigState[canvasId] = false;
}

function getSignatureData(canvasId) {
  if (!sigState[canvasId]) return null;
  var canvas = document.getElementById(canvasId);
  return canvas ? canvas.toDataURL('image/png') : null;
}

initSignaturePad('sigCanvasInstall');
initSignaturePad('sigCanvasFault');

// Actualizar guardado para incluir firma táctil
var origSaveInst = saveInstallationActa;
saveInstallationActa = function(shareNow) {
  var sigImg = getSignatureData('sigCanvasInstall');
  origSaveInst(false);
  if (appLogs.length > 0 && sigImg) {
    appLogs.at(0).signature = sigImg;
    localStorage.setItem('fiberhelp_logs_v2', JSON.stringify(appLogs));
  }
  if (shareNow && appLogs.length > 0) generateSinglePdfAndShare(appLogs.at(0));
};

var origSaveFlt = saveFaultReport;
saveFaultReport = function(shareNow) {
  var sigImg = getSignatureData('sigCanvasFault');
  origSaveFlt(false);
  if (appLogs.length > 0 && sigImg) {
    appLogs.at(0).signature = sigImg;
    localStorage.setItem('fiberhelp_logs_v2', JSON.stringify(appLogs));
  }
  if (shareNow && appLogs.length > 0) generateSinglePdfAndShare(appLogs.at(0));
};

// Incluir firma en Vista Previa y PDF
var origGeneratePdf = generateSinglePdfAndShare;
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
var scannerStream = null;
var scannerTimer = null;

async function startOntScanner() {
  var modal = document.getElementById('scannerModal');
  var video = document.getElementById('scannerVideo');
  var status = document.getElementById('scannerStatus');

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    alert("La cámara directa no está disponible. Escribe el serial manualmente.");
    return;
  }

  modal.style.display = 'block';
  status.innerText = "Encendiendo cámara trasera...";

  try {
    scannerStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } }
    });
    video.srcObject = scannerStream;

    if ('BarcodeDetector' in window) {
      var detector = new BarcodeDetector({
        formats: ['code_128', 'code_39', 'qr_code', 'ean_13', 'data_matrix']
      });
      status.innerText = "Enfoca la etiqueta trasera de la ONT...";

      scannerTimer = setInterval(async function() {
        if (video.readyState === video.HAVE_ENOUGH_DATA) {
          try {
            var barcodes = await detector.detect(video);
            if (barcodes.length > 0) {
              var rawCode = barcodes.at(0).rawValue.trim();
              // Si es un QR largo con varios campos, extraer solo el Serial GPON (12 o 16 caracteres)
              var snMatch = rawCode.match(/(?:SN|GPON|S\/N)?[:=\s]?([A-Z0-9]{12,16})/i);
              var finalSn = snMatch ? snMatch.at(1).toUpperCase() : rawCode.toUpperCase();

              document.getElementById('instOntSn').value = finalSn;
              stopOntScanner();
              alert("Serial ONT capturado: " + finalSn);
            }
          } catch (err) {}
        }
      }, 350);
    } else {
      status.innerText = "Tu Android no soporta escaneo automático. Lee el código en pantalla y escríbelo.";
    }
  } catch (e) {
    stopOntScanner();
    alert("No se pudo abrir la cámara. Verifica los permisos de FiberHelp.");
  }
}

function stopOntScanner() {
  if (scannerTimer) { clearInterval(scannerTimer); scannerTimer = null; }
  if (scannerStream) {
    scannerStream.getTracks().forEach(function(t) { t.stop(); });
    scannerStream = null;
  }
  var modal = document.getElementById('scannerModal');
  if (modal) modal.style.display = 'none';
}
// =========================================================================
// ALMACENAMIENTO ILIMITADO (INDEXEDDB) + MARCA DE AGUA GPS/FECHA EN FOTOS
// =========================================================================
var fiberDb = null;

function initFiberIndexedDB() {
  if (!window.indexedDB) return;
  var req = indexedDB.open("FiberHelpEnterpriseDB", 1);
  req.onupgradeneeded = function(e) {
    var db = e.target.result;
    if (!db.objectStoreNames.contains("logs")) {
      db.createObjectStore("logs", { keyPath: "id" });
    }
  };
  req.onsuccess = function(e) {
    fiberDb = e.target.result;
    loadLogsFromIndexedDB();
  };
}

function loadLogsFromIndexedDB() {
  if (!fiberDb) return;
  var tx = fiberDb.transaction("logs", "readonly");
  var store = tx.objectStore("logs");
  var req = store.getAll();
  req.onsuccess = function() {
    var items = req.result || [];
    if (items.length > 0) {
      appLogs = items.sort(function(a, b) { return b.id - a.id; });
      updateLogBadge();
    }
  };
}

function saveLogToIndexedDB(entry) {
  if (!fiberDb) return;
  try {
    var tx = fiberDb.transaction("logs", "readwrite");
    tx.objectStore("logs").put(entry);
  } catch (e) {}
}

function deleteLogFromIndexedDB(id) {
  if (!fiberDb) return;
  try {
    var tx = fiberDb.transaction("logs", "readwrite");
    tx.objectStore("logs").delete(id);
  } catch (e) {}
}

// Sobrescribir guardado y borrado para usar IndexedDB sin límite de espacio
var prevSaveInst = saveInstallationActa;
saveInstallationActa = function(shareNow) {
  var sigImg = getSignatureData('sigCanvasInstall');
  prevSaveInst(false);
  if (appLogs.length > 0) {
    if (sigImg) appLogs.at(0).signature = sigImg;
    saveLogToIndexedDB(appLogs.at(0));
    try {
      // Guardar en localStorage solo versión ligera sin fotos para respaldo rápido
      var lightLogs = appLogs.slice(0, 15).map(function(x) {
        return { id: x.id, type: x.type, date: x.date, title: x.title, details: x.details };
      });
      localStorage.setItem('fiberhelp_logs_v2', JSON.stringify(lightLogs));
    } catch (e) {}
    if (shareNow) generateSinglePdfAndShare(appLogs.at(0));
  }
};

var prevSaveFlt = saveFaultReport;
saveFaultReport = function(shareNow) {
  var sigImg = getSignatureData('sigCanvasFault');
  prevSaveFlt(false);
  if (appLogs.length > 0) {
    if (sigImg) appLogs.at(0).signature = sigImg;
    saveLogToIndexedDB(appLogs.at(0));
    try {
      var lightLogs = appLogs.slice(0, 15).map(function(x) {
        return { id: x.id, type: x.type, date: x.date, title: x.title, details: x.details };
      });
      localStorage.setItem('fiberhelp_logs_v2', JSON.stringify(lightLogs));
    } catch (e) {}
    if (shareNow) generateSinglePdfAndShare(appLogs.at(0));
  }
};

var origDeleteLog = deleteLog;
deleteLog = function(id) {
  deleteLogFromIndexedDB(id);
  origDeleteLog(id);
};

// Marca de agua automática con Fecha, Hora y GPS sobre cada foto
onPhotoCaptured = function(e) {
  var file = e.target.files.item(0);
  if (!file || !currentPhotoContext.module) return;

  var mod = currentPhotoContext.module;
  var idx = currentPhotoContext.index;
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
      var w = Math.round(img.width * scale);
      var h = Math.round(img.height * scale);

      var canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);

      // Banda inferior oscura para marca de agua forense
      var barH = Math.max(28, Math.round(h * 0.065));
      ctx.fillStyle = "rgba(2, 6, 23, 0.78)";
      ctx.fillRect(0, h - barH, w, barH);

      ctx.fillStyle = "#38bdf8";
      ctx.font = "bold " + Math.max(12, Math.round(barH * 0.48)) + "px Arial";
      ctx.fillText(stampText, 12, h - Math.round(barH * 0.32));

      var watermarkedDataUrl = canvas.toDataURL('image/jpeg', 0.82);
      var arr = (mod === 'install') ? installPhotos : faultPhotos;
      arr.at(idx).img = watermarkedDataUrl;
      renderPhotoSlots(mod);
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
  e.target.value = "";
};

initFiberIndexedDB();
// =========================================================================
// RESUMEN ACUMULADO DE MATERIALES GASTADOS EN EL DÍA
// =========================================================================
var lastDailySummaryText = "";

function calculateDailyMaterials() {
  var box = document.getElementById('dailyMaterialsBox');
  if (!box) return;

  var todayStr = new Date().toLocaleDateString();
  var totals = {
    dropM: 0,
    conn: 0,
    tens: 0,
    ros: 0,
    patch: 0,
    strap: 0,
    sleeve: 0,
    orders: 0
  };

  function extractNum(text, regex) {
    var m = text.match(regex);
    return m && m.at(1) ? (parseFloat(m.at(1)) || 0) : 0;
  }

  appLogs.forEach(function(item) {
    // Filtrar registros del día actual (comparando la fecha local)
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
  if (!lastDailySummaryText) {
    alert("No hay materiales consumidos hoy para enviar.");
    return;
  }
  var waUrl = "https://whatsapp.com" + encodeURIComponent(lastDailySummaryText);
  window.open(waUrl, "_blank");
}

// Actualizar el resumen automáticamente cada vez que se abra la Bitácora
var prevRenderGlobalLogs = renderGlobalLogs;
renderGlobalLogs = function() {
  calculateDailyMaterials();
  prevRenderGlobalLogs();
};
