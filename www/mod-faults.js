// =========================================================================
// MOD-FAULTS.JS - MÓDULO 2: RESOLUCIÓN DE FALLAS, WHATSAPP, OPM, OTDR Y TIA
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

var faultPhotos = [
  { title: "1. Evidencia Avería (Antes)", req: true, img: null },
  { title: "2. Reparación / Nivel Final", req: true, img: null }
];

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
  saveFormDrafts();
  alert("✓ Ticket #" + (ticket || "") + " cargado correctamente.");
}

function toggleCustomFault() {
  var v = document.getElementById('fltType').value;
  var box = document.getElementById('fltCustomBox');
  if (box) box.style.display = (v === 'Personalizada') ? 'block' : 'none';
}

function calcFaultOpm() {
  var ref = parseFloat(document.getElementById('fltRefPower').value) || 0;
  var meas = parseFloat(document.getElementById('fltMeasPower').value) || 0;
  var diff = Math.abs(ref - meas);
  var color = (diff > 5.0 || meas < -28) ? "#f43f5e" : (diff > 1.5 ? "#f59e0b" : "#10b981");
  var diag = color === "#10b981" ? "Nivel normal. Verificar configuración lógica en ONT/OLT." : (color === "#f59e0b" ? "Atenuación excedente (+1.5 a 5 dB). Limpiar conector o revisar curvatura." : "Atenuación severa o corte físico (LOS). Revisar drop o medir con OTDR.");
  var box = document.getElementById('fltOpmResult');
  if (box) { box.style.borderLeftColor = color; box.innerHTML = '<div>Pérdida Excedente: <strong>+' + diff.toFixed(2) + ' dB</strong></div><div style="margin-top:4px;">' + diag + '</div>'; }
}

function calcFaultOtdr() {
  var d = parseFloat(document.getElementById('fltOtdrDist').value) || 0;
  var h = parseFloat(document.getElementById('fltHelix').value) || 0;
  var loops = parseFloat(document.getElementById('fltLoopsM').value) || 0;
  var realCable = d / (1 + h / 100);
  var geoDist = Math.max(0, realCable - loops);
  var box = document.getElementById('fltOtdrResult');
  if (box) box.innerHTML = '<div>Longitud real cable: <strong>' + realCable.toFixed(1) + ' m</strong></div><div>Distancia física en ruta (sin cocas): <strong style="color:#06b6d4;">' + geoDist.toFixed(1) + ' m</strong></div>';
}

function calcFaultTia() {
  var n = parseInt(document.getElementById('fltFiberNum').value);
  var out = document.getElementById('fltTiaResult');
  if (!out) return;
  if (isNaN(n) || n < 1 || n > 288) { out.innerHTML = "Ingresa un hilo entre 1 y 288."; return; }
  var fIdx = (n - 1) % 12, tNum = Math.floor((n - 1) / 12) + 1, tCol = TIA_COLORS.at((tNum - 1) % 12), fCol = TIA_COLORS.at(fIdx);
  out.innerHTML = '<div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;"><span style="width:16px; height:16px; border-radius:50%; background:' + tCol.hex + '; border:1px solid #fff; display:inline-block;"></span><span>Tubo #' + tNum + ': <strong>' + tCol.name + '</strong></span><span style="width:16px; height:16px; border-radius:50%; background:' + fCol.hex + '; border:1px solid #fff; display:inline-block;"></span><span>Hilo #' + (fIdx + 1) + ': <strong>' + fCol.name + '</strong></span></div>';
}

function renderFaultChecklist() {
  var prof = document.getElementById('fltProfile').value;
  var extra = prof === "PPPoE" ? "Verificar usuario/contraseña PPPoE y VLAN asignada" : (prof === "IP Estática" ? "Verificar IP fija, máscara, Gateway y DNS" : "Verificar estado WAN DHCP en ONT");
  var items = ["Limpieza de férulas SC/APC con lápiz One-Click", "Inspección visual de curvaturas y roseta óptica", "Prueba de continuidad con láser VFL", extra];
  var box = document.getElementById('fltChecklistBox');
  if (box) box.innerHTML = items.map(function(t) { return '<label style="display:flex; align-items:center; gap:8px; background:#162033; padding:8px; border-radius:8px; margin-bottom:6px;"><input type="checkbox" style="width:18px; height:18px; margin:0; accent-color:#10b981;" /> <span>' + t + '</span></label>'; }).join('');
}

var sigFaultDrawn = false;
function initFaultSig() {
  var c = document.getElementById('sigCanvasFault'); if (!c) return;
  var ctx = c.getContext('2d'); ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 2.5; ctx.lineCap = "round";
  var dr = false;
  function pos(e) { var r = c.getBoundingClientRect(), t = e.touches ? e.touches.item(0) : e; return { x: (t.clientX - r.left) * (c.width / r.width), y: (t.clientY - r.top) * (c.height / r.height) }; }
  c.addEventListener('touchstart', function(e) { dr = true; sigFaultDrawn = true; var p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); e.preventDefault(); }, { passive: false });
  c.addEventListener('touchmove', function(e) { if (!dr) return; var p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); e.preventDefault(); }, { passive: false });
  c.addEventListener('touchend', function() { dr = false; });
}

function renderFaultPhotos() {
  var grid = document.getElementById('fltPhotoGrid'); if (!grid) return;
  grid.innerHTML = faultPhotos.map(function(p, i) {
    var del = !p.req ? '<button type="button" class="del-photo" onclick="faultPhotos.splice(' + i + ',1);renderFaultPhotos();">✕</button>' : '';
    var img = p.img ? '<img src="' + p.img + '" onclick="openFaultPhotoChooser(' + i + ')" />' : '<div class="photo-empty" onclick="openFaultPhotoChooser(' + i + ')"><span style="font-size:1.3rem;">📷</span><span>Tocar para foto</span></div>';
    return '<div class="photo-slot">' + del + img + '<div style="font-size:0.74rem; font-weight:700;">' + p.title + '</div></div>';
  }).join('');
}
function addExtraFaultPhoto() { var t = prompt("Título foto:", "Evidencia Extra"); if (t) { faultPhotos.push({ title: t, req: false, img: null }); renderFaultPhotos(); } }
var activePhotoModule = 'install';
function openFaultPhotoChooser(i) { activePhotoModule = 'fault'; currentPhotoIdx = i; document.getElementById('photoSourceModal').style.display = 'block'; }

var origOpenPhotoChooser = openPhotoChooser;
openPhotoChooser = function(i) { activePhotoModule = 'install'; origOpenPhotoChooser(i); };

var origOnPhotoCaptured = onPhotoCaptured;
onPhotoCaptured = function(e) {
  if (activePhotoModule !== 'fault') { origOnPhotoCaptured(e); return; }
  var f = e.target.files.item(0); if (!f) return;
  var gps = document.getElementById('fltGps').value || "GPS no fijado";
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
      faultPhotos.at(currentPhotoIdx).img = c.toDataURL('image/jpeg', 0.82); renderFaultPhotos();
    };
    img.src = ev.target.result;
  };
  r.readAsDataURL(f); e.target.value = "";
};

function saveFaultReport(shareNow) {
  var ticket = document.getElementById('fltTicket').value.trim() || ("TCK-" + Math.floor(1000 + Math.random() * 9000));
  var client = document.getElementById('fltClient').value.trim() || "Cliente";
  var fType = document.getElementById('fltType').value === 'Personalizada' ? (document.getElementById('fltCustomDesc').value.trim() || "Falla") : document.getElementById('fltType').value;
  var mats = "Materiales: " + (document.getElementById('matFltDrop').value || 0) + "m Drop, " + (document.getElementById('matFltConn').value || 0) + " Conectores, " + (document.getElementById('matFltSleeve').value || 0) + " Mangas, " + (document.getElementById('matFltTens').value || 0) + " Tensores, " + (document.getElementById('matFltRos').value || 0) + " Roseta";
  var entry = {
    id: editingLogId || Date.now(), type: "REPORTE DE FALLA", date: new Date().toLocaleString(), title: "Ticket #" + ticket + " — " + client,
    details: "Falla: " + fType + " | Tel: " + (document.getElementById('fltPhone').value || '-') + " | Dir: " + (document.getElementById('fltAddress').value || '-') + " | Ref: " + (document.getElementById('fltRef').value || '-') + " | Perfil: " + document.getElementById('fltProfile').value + " | OPM: " + document.getElementById('fltMeasPower').value + " dBm | GPS: " + (document.getElementById('fltGps').value || '-') + " | " + mats,
    photos: faultPhotos.filter(function(p) { return p.img; }), signature: sigFaultDrawn ? document.getElementById('sigCanvasFault').toDataURL('image/png') : null
  };
  if (editingLogId) { appLogs = appLogs.filter(function(x) { return x.id !== editingLogId; }); editingLogId = null; }
  appLogs.unshift(entry);
  try { localStorage.setItem('fiberhelp_logs_v2', JSON.stringify(appLogs)); } catch (e) {}
  document.getElementById('globalLogCount').innerText = appLogs.length;
  if (shareNow) generatePdf(entry); else alert("✓ Reporte de Falla guardado correctamente.");
}

calcFaultOpm(); calcFaultOtdr(); calcFaultTia(); renderFaultChecklist(); renderFaultPhotos(); initFaultSig();
