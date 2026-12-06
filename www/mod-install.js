// =========================================================================
// MOD-INSTALL.JS - MÓDULO 1: INSTALACIÓN FTTH, WAN, OPM, FOTOS Y ESCÁNER
// =========================================================================
var installPhotos = [
  { title: "1. Puerto NAP y Precinto", req: true, img: null },
  { title: "2. Lectura OPM Roseta", req: true, img: null },
  { title: "3. ONT Encendida (PON)", req: true, img: null },
  { title: "4. Fachada / Tendido Drop", req: true, img: null }
];

function renderPhotoSlots(module) {
  var arr = (module === 'install') ? installPhotos : faultPhotos;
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

function addExtraPhoto(module) {
  var arr = (module === 'install') ? installPhotos : faultPhotos;
  var title = prompt("Descripción de la fotografía adicional:", "Foto Extra #" + (arr.length + 1));
  if (!title) return;
  arr.push({ title: title, req: false, img: null });
  renderPhotoSlots(module);
}

function removePhoto(module, idx) {
  var arr = (module === 'install') ? installPhotos : faultPhotos;
  arr.splice(idx, 1);
  renderPhotoSlots(module);
}

function renderInstallWanFields() {
  var p = document.getElementById('instWanProfile').value;
  var box = document.getElementById('instWanExtra');
  if (!box) return;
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
  if (pOnt < -27 || loss > 2.0) {
    color = "#f43f5e";
    msg = "✕ CRÍTICO: Revisar conector o macrocurvatura en drop";
  } else if (pOnt < -24.5 || loss > 1.2) {
    color = "#f59e0b";
    msg = "⚠ PRECAUCIÓN: Atenuación ligeramente elevada";
  }
  var res = document.getElementById('instOpticalResult');
  if (res) {
    res.style.borderLeftColor = color;
    res.innerHTML = '<div>Pérdida Drop: <strong>' + loss.toFixed(2) + ' dB</strong> (Llegada: <strong>' + pOnt.toFixed(2) + ' dBm</strong>)</div><span class="pill-status" style="background:' + color + ';">' + msg + '</span>';
  }
}

function saveInstallationActa(shareNow) {
  var client = document.getElementById('instClient').value.trim() || "Cliente";
  var addr = document.getElementById('instAddress').value.trim() || "Sin dirección";
  var nap = document.getElementById('instNapCode').value.trim().toUpperCase() || "NAP-01";
  var port = document.getElementById('instNapPort').value;
  var sn = document.getElementById('instOntSn').value.trim() || "-";
  var pwrOnt = document.getElementById('instOntPower').value;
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
    details: "Dirección: " + addr + " | Perfil: " + document.getElementById('instWanProfile').value + " | SN: " + sn + " | Plan: " + (document.getElementById('instPlan').value || '-') + " | NAP Out: " + document.getElementById('instNapPower').value + " dBm | Roseta In: " + pwrOnt + " dBm | GPS Casa: " + (document.getElementById('instClientGps').value || '-') + " | " + mats,
    photos: installPhotos.filter(function(p) { return p.img; }).map(function(p) { return { title: p.title, img: p.img }; }),
    signature: getSignatureData('sigCanvasInstall')
  };

  persistNewEntry(entry, shareNow);
  if (typeof syncInstallationToCloud === "function") {
    syncInstallationToCloud(nap, port, client, sn, pwrOnt, entry);
  }
  if (typeof clearModuleFormAfterSave === "function") {
    clearModuleFormAfterSave("install");
  }
}
// ESCÁNER COMPACTO DE CÓDIGO DE BARRAS Y QR (CÁMARA TRASERA + LUZ + ZOOM)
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
      '<div id="qrReaderBox" style="width:100%; height:200px; max-height:200px; background:#000; border-radius:8px; overflow:hidden;"></div>' +
      '<div id="scannerStatus" style="font-size:0.76rem; color:#94a3b8; margin:6px 0;">Iniciando cámara trasera...</div>' +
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
  if (typeof Html5Qrcode === 'undefined') return;

  Html5Qrcode.getCameras().then(function(cams) {
    if (!cams || cams.length === 0) { launchSelectedCamera({ facingMode: "environment" }); return; }
    var rear = cams.filter(function(c) { return !/front|selfie|user|delantera/i.test(c.label); });
    availableRearCams = rear.length > 0 ? rear : cams;
    currentCamIdx = availableRearCams.length - 1;
    launchSelectedCamera(availableRearCams.at(currentCamIdx).id);
  }).catch(function() {
    launchSelectedCamera({ facingMode: "environment" });
  });
}

function launchSelectedCamera(cfg) {
  function runStream(c) {
    html5QrScanner = new Html5Qrcode("qrReaderBox");
    html5QrScanner.start(c, { fps: 12, qrbox: { width: 240, height: 100 } }, function(txt) { processScannedOntCode(txt); }, function() {})
      .then(function() {
        var v = document.querySelector('#qrReaderBox video');
        if (v) v.style.cssText = "width:100%; height:200px; object-fit:cover;";
        document.getElementById('scannerStatus').innerText = "Lente " + (currentCamIdx + 1) + "/" + Math.max(1, availableRearCams.length) + " activa.";
      })
      .catch(function() {
        document.getElementById('scannerStatus').innerText = "Toca '🔄 Lente' o usa el botón azul de foto.";
      });
  }
  if (html5QrScanner) {
    try { html5QrScanner.stop().then(function() { html5QrScanner.clear(); runStream(cfg); }).catch(function() { runStream(cfg); }); }
    catch (e) { runStream(cfg); }
  } else runStream(cfg);
}

function switchScannerLens() {
  if (availableRearCams.length > 1) {
    currentCamIdx = (currentCamIdx + 1) % availableRearCams.length;
    launchSelectedCamera(availableRearCams.at(currentCamIdx).id);
  }
}
function toggleScannerTorch() { if (html5QrScanner) { scannerTorchOn = !scannerTorchOn; try { html5QrScanner.applyVideoConstraints({ advanced: [{ torch: scannerTorchOn }] }); } catch (e) {} } }
function toggleScannerZoom() { if (html5QrScanner) { scannerZoomLevel = (scannerZoomLevel === 1) ? 2 : 1; try { html5QrScanner.applyVideoConstraints({ advanced: [{ zoom: scannerZoomLevel }] }); } catch (e) {} } }

function scanOntFromPhoto(e) {
  var f = e.target.files.item(0);
  if (f && typeof Html5Qrcode !== 'undefined') {
    new Html5Qrcode("qrReaderBox").scanFile(f, true)
      .then(function(t) { processScannedOntCode(t); })
      .catch(function() { alert("No se pudo leer el código en la foto."); });
  }
  e.target.value = "";
}

function processScannedOntCode(raw) {
  var m = raw.trim().match(/(?:SN|GPON|S\/N)?[:=\s]?([A-Z0-9]{12,16})/i);
  var sn = m ? m.at(1).toUpperCase() : raw.trim().toUpperCase();
  document.getElementById('instOntSn').value = sn;
  if (typeof saveFormDrafts === 'function') saveFormDrafts();
  stopOntScanner();
  alert("✓ Serial ONT capturado: " + sn);
}

function stopOntScanner() {
  if (html5QrScanner) {
    try { html5QrScanner.stop().then(function() { html5QrScanner.clear(); }).catch(function() {}); } catch (e) {}
    html5QrScanner = null;
  }
  var m = document.getElementById('scannerModal');
  if (m) m.remove();
}
