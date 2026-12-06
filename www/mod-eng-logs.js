// =========================================================================
// MOD-ENG-LOGS.JS - INGENIERÍA, INVENTARIO, BITÁCORA, PDF PRO Y NUBE
// =========================================================================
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
  var box = document.getElementById('engBudgetResult');
  if (box) {
    box.style.borderLeftColor = color;
    box.innerHTML = '<div>Atenuación Total: <strong>' + totalLoss.toFixed(2) + ' dB</strong></div><span class="pill-status" style="background:' + color + ';">' + status + '</span>';
  }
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
  var box = document.getElementById('engSagResult');
  if (box) {
    box.style.borderLeftColor = color;
    box.innerHTML = '<div>Flecha: <strong>' + sagM.toFixed(2) + ' m</strong> | Tensión: <strong>' + tensionKgf.toFixed(1) + ' kgf</strong></div><div>Gálibo al suelo: <strong>' + clearanceM.toFixed(2) + ' m</strong></div><span class="pill-status" style="background:' + color + ';">' + (ok ? '✓ CUMPLE GÁLIBO (≥ 5.5 m)' : '⚠ GÁLIBO BAJO (< 5.5 m)') + '</span>';
  }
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

function calcEngCapacity() {
  var box = document.getElementById('engCapacityResult');
  if (!box) return;
  var hp = parseInt(document.getElementById('engHp').value) || 0;
  var pen = parseFloat(document.getElementById('engPenPct').value) || 50;
  var rat = parseInt(document.getElementById('engPonRatio').value) || 64;
  var nap = parseInt(document.getElementById('engNapSize').value) || 16;
  var plan = parseFloat(document.getElementById('engAvgPlan').value) || 200;
  var subs = Math.ceil(hp * (pen / 100));
  box.style.borderLeftColor = "#8b5cf6";
  box.innerHTML = '<div>Abonados: <strong>' + subs + '</strong> | Cajas NAP (' + nap + 'P): <strong style="color:#06b6d4;">' + Math.ceil(subs / nap) + '</strong></div><div>Puertos PON OLT (1:' + rat + '): <strong style="color:#10b981;">' + Math.ceil(subs / rat) + '</strong> | Troncal: <strong>' + (((subs * plan) / 25) / 1000).toFixed(2) + ' Gbps</strong></div>';
}

function saveEngineeringProjectToLog() {
  var proj = document.getElementById('engProjName').value.trim() || "Diseño Red FTTH";
  var budgetTxt = document.getElementById('engBudgetResult').innerText.replace(/\n+/g, " ");
  var sagTxt = document.getElementById('engSagResult').innerText.replace(/\n+/g, " ");
  var capTxt = document.getElementById('engCapacityResult').innerText.replace(/\n+/g, " ");
  var entry = {
    id: Date.now(), type: "INGENIERÍA Y DISEÑO", date: new Date().toLocaleString(), title: proj,
    details: "Presupuesto PON: " + budgetTxt + " | Mecánico ADSS: " + sagTxt + " | Capacidad OLT: " + capTxt, photos: []
  };
  persistNewEntry(entry, false);
}

function exportEngineeringPdf() {
  if (!window.jspdf) { alert("Error cargando motor PDF."); return; }
  var proj = document.getElementById('engProjName').value.trim() || "Proyecto FTTH";
  var auth = document.getElementById('engProjAuthor').value.trim() || "Ingeniería FiberHelp";
  var doc = new window.jspdf.jsPDF();
  drawPdfHeader(doc, "MEMORIA DESCRIPTIVA DE INGENIERÍA", new Date().toLocaleDateString());
  doc.setTextColor(20, 20, 20); doc.setFontSize(11); doc.setFont(undefined, "bold");
  doc.text("Proyecto: " + proj + "   |   Responsable: " + auth, 14, 42);
  doc.setFont(undefined, "normal"); doc.setFontSize(10);
  var txt = "1. PRESUPUESTO ÓPTICO PON:\n" + document.getElementById('engBudgetResult').innerText.replace(/\n+/g, " | ") +
    "\n\n2. DISEÑO MECÁNICO DE TENDIDO ADSS:\n" + document.getElementById('engSagResult').innerText.replace(/\n+/g, " | ") +
    "\n\n3. DIMENSIONAMIENTO OLT Y CAPACIDAD:\n" + document.getElementById('engCapacityResult').innerText.replace(/\n+/g, " | ");
  doc.text(doc.splitTextToSize(txt, 180), 14, 52);
  drawPdfFooter(doc);
  shareBinaryFile("Memoria_" + proj.replace(/\s+/g, "_") + ".pdf", doc.output('datauristring').split(',').at(1), "application/pdf");
}
// INVENTARIO INICIAL DE JORNADA, BITÁCORA, EDICIÓN, PDF PRO Y NUBE
var dailyStock = { drop: 1000, conn: 20, tens: 20, ros: 10, patch: 10, misc: 50, adss: 2000, susp: 30, ret: 20 };
var lastDailySummaryText = "";

function loadInitialStock() {
  try { var s = JSON.parse(localStorage.getItem('fiberhelp_daily_stock') || 'null'); if (s) dailyStock = s; } catch (e) {}
  if (document.getElementById('stkDrop')) {
    document.getElementById('stkDrop').value = dailyStock.drop; document.getElementById('stkConn').value = dailyStock.conn;
    document.getElementById('stkTens').value = dailyStock.tens; document.getElementById('stkRos').value = dailyStock.ros;
    document.getElementById('stkPatch').value = dailyStock.patch; document.getElementById('stkMisc').value = dailyStock.misc;
    document.getElementById('stkAdss').value = dailyStock.adss; document.getElementById('stkSusp').value = dailyStock.susp;
    document.getElementById('stkRet').value = dailyStock.ret;
  }
}

function saveInitialStock() {
  dailyStock = {
    drop: parseFloat(document.getElementById('stkDrop').value) || 0, conn: parseInt(document.getElementById('stkConn').value) || 0,
    tens: parseInt(document.getElementById('stkTens').value) || 0, ros: parseInt(document.getElementById('stkRos').value) || 0,
    patch: parseInt(document.getElementById('stkPatch').value) || 0, misc: parseInt(document.getElementById('stkMisc').value) || 0,
    adss: parseFloat(document.getElementById('stkAdss').value) || 0, susp: parseInt(document.getElementById('stkSusp').value) || 0,
    ret: parseInt(document.getElementById('stkRet').value) || 0
  };
  localStorage.setItem('fiberhelp_daily_stock', JSON.stringify(dailyStock));
  calculateDailyMaterials();
  alert("✓ Stock inicial de jornada guardado.");
}

function calculateDailyMaterials() {
  var box = document.getElementById('dailyMaterialsBox');
  if (!box) return;
  loadInitialStock();
  var todayStr = new Date().toLocaleDateString();
  var used = { dropM: 0, conn: 0, tens: 0, ros: 0, patch: 0, orders: 0 };
  function ext(t, r) { var m = t.match(r); return m && m.at(1) ? (parseFloat(m.at(1)) || 0) : 0; }
  appLogs.forEach(function(item) {
    if ((item.date || "").split(",").at(0).trim() === todayStr) {
      used.orders += 1; var d = item.details || "";
      used.dropM += ext(d, /(\d+(?:\.\d+)?)\s*m\s*Drop/i); used.conn += ext(d, /(\d+)\s*Conect\.\s*SC\/APC/i);
      used.tens += ext(d, /(\d+)\s*Tensores/i); used.ros += ext(d, /(\d+)\s*Roseta/i); used.patch += ext(d, /(\d+)\s*Patchcord/i);
    }
  });
  var usedAdss = (typeof kmzRoutes !== 'undefined' ? kmzRoutes.reduce(function(a, r) { return a + r.meters; }, 0) : 0) + (typeof kmzNodes !== 'undefined' ? kmzNodes.reduce(function(a, n) { return a + (n.reserveM || 0); }, 0) : 0);
  var usedSusp = typeof kmzNodes !== 'undefined' ? kmzNodes.filter(function(n) { return (n.hardware || "").indexOf("Suspensión") !== -1; }).length : 0;
  var usedRet = typeof kmzNodes !== 'undefined' ? (kmzNodes.filter(function(n) { return n.hardware === "Retención Simple"; }).length + kmzNodes.filter(function(n) { return n.hardware === "Retención Doble"; }).length * 2) : 0;

  var rD = Math.max(0, dailyStock.drop - used.dropM), rC = Math.max(0, dailyStock.conn - used.conn), rT = Math.max(0, dailyStock.tens - used.tens), rR = Math.max(0, dailyStock.ros - used.ros), rP = Math.max(0, dailyStock.patch - used.patch);
  var rA = Math.max(0, dailyStock.adss - usedAdss), rS = Math.max(0, dailyStock.susp - usedSusp), rRt = Math.max(0, dailyStock.ret - usedRet);

  box.innerHTML = "<table class='std-table'><tr><th>Material</th><th>Recibido</th><th>Gastado</th><th>Queda</th></tr>" +
    "<tr><td>Drop FTTH</td><td>" + dailyStock.drop + "m</td><td>" + used.dropM + "m</td><td style='color:#10b981;font-weight:bold;'>" + rD + "m</td></tr>" +
    "<tr><td>Conectores</td><td>" + dailyStock.conn + "</td><td>" + used.conn + "</td><td style='color:#10b981;font-weight:bold;'>" + rC + "</td></tr>" +
    "<tr><td>Tensores</td><td>" + dailyStock.tens + "</td><td>" + used.tens + "</td><td style='color:#10b981;font-weight:bold;'>" + rT + "</td></tr>" +
    "<tr><td>Rosetas</td><td>" + dailyStock.ros + "</td><td>" + used.ros + "</td><td style='color:#10b981;font-weight:bold;'>" + rR + "</td></tr>" +
    "<tr><td>ADSS Obra</td><td>" + dailyStock.adss + "m</td><td>" + usedAdss.toFixed(1) + "m</td><td style='color:#38bdf8;font-weight:bold;'>" + rA.toFixed(1) + "m</td></tr>" +
    "<tr><td>Susp/Reten</td><td>" + dailyStock.susp + "/" + dailyStock.ret + "</td><td>" + usedSusp + "/" + usedRet + "</td><td style='color:#38bdf8;font-weight:bold;'>" + rS + "/" + rRt + "</td></tr></table>";

  lastDailySummaryText = "📦 *CIERRE MATERIALES FIBERHELP (" + todayStr + ")*\n• Órdenes: *" + used.orders + "*\n• Drop: *" + used.dropM + "m* (Quedan *" + rD + "m*)\n• Conectores: *" + used.conn + "* (Quedan *" + rC + "*)\n• Tensores: *" + used.tens + "* (Quedan *" + rT + "*)\n• Rosetas: *" + used.ros + "* (Quedan *" + rR + "*)\n• ADSS Obra: *" + usedAdss.toFixed(1) + "m* (Quedan *" + rA.toFixed(1) + "m*)";
}

function shareDailyMaterialsWhatsApp() {
  if (!lastDailySummaryText) { alert("Sin movimientos hoy."); return; }
  window.open("https://whatsapp.com" + encodeURIComponent(lastDailySummaryText), "_blank");
}

function renderGlobalLogs() {
  calculateDailyMaterials();
  var box = document.getElementById('globalLogsContainer');
  if (!box) return;
  if (appLogs.length === 0) { box.innerHTML = '<div class="card" style="text-align:center; color:#94a3b8;">Sin registros guardados.</div>'; return; }
  box.innerHTML = appLogs.map(function(item) {
    var pCount = (item.photos && item.photos.length) ? ' • 📷 ' + item.photos.length + ' foto(s)' : '';
    return '<div class="log-item"><div style="display:flex; justify-content:space-between; margin-bottom:4px;"><strong style="color:#06b6d4;">[' + item.type + '] ' + item.title + '</strong><button type="button" class="btn btn-rose" onclick="deleteLog(' + item.id + ')">X</button></div><div style="font-size:0.74rem; color:#94a3b8; margin-bottom:6px;">' + item.date + pCount + '</div><div style="margin-bottom:8px;">' + item.details + '</div><div class="grid-2"><button type="button" class="btn btn-cyan" style="padding:7px; font-size:0.8rem;" onclick="openReportPreview(' + item.id + ')">👁️ Vista Previa</button><button type="button" class="btn btn-amber" style="padding:7px; font-size:0.8rem;" onclick="editSavedReport(' + item.id + ')">✏️ Editar</button></div></div>';
  }).join('');
}

function deleteLog(id) {
  if (fiberDb) { try { fiberDb.transaction("logs", "readwrite").objectStore("logs").delete(id); } catch (e) {} }
  appLogs = appLogs.filter(function(x) { return x.id !== id; });
  localStorage.setItem('fiberhelp_logs_v2', JSON.stringify(appLogs.slice(0, 15)));
  updateLogBadge(); renderGlobalLogs();
}

function openReportPreview(id) {
  var entry = appLogs.find(function(x) { return x.id === id; });
  if (!entry) return;
  var photosHtml = (entry.photos && entry.photos.length > 0) ? '<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:8px;">' + entry.photos.map(function(p) { return '<div><img src="' + p.img + '" style="width:100%; height:90px; object-fit:cover; border-radius:4px;" /><div style="font-size:0.7rem;">' + p.title + '</div></div>'; }).join('') + '</div>' : '';
  var sigHtml = entry.signature ? '<div style="margin-top:8px;"><strong>Firma Cliente:</strong><br><img src="' + entry.signature + '" style="height:50px;" /></div>' : '';
  document.getElementById('previewContent').innerHTML = '<div><strong>' + entry.type + '</strong> | ' + entry.date + '<br><strong>' + entry.title + '</strong></div><hr><div style="white-space:pre-line;">' + entry.details.replace(/\s\|\s/g, '\n• ') + '</div>' + photosHtml + sigHtml;
  document.getElementById('btnPreviewExport').onclick = function() { generateSinglePdfAndShare(entry); };
  document.getElementById('previewModal').style.display = 'block';
}

function editSavedReport(id) {
  var entry = appLogs.find(function(x) { return x.id === id; });
  if (!entry) return;
  editingLogId = entry.id;
  if (entry.type === "INSTALACIÓN FTTH") {
    var m = entry.title.match(/^(.+?)\s*\((.+?)\s*-\s*(.+?)\)$/);
    if (m) { document.getElementById("instClient").value = m.at(1); document.getElementById("instNapCode").value = m.at(2); document.getElementById("instNapPort").value = m.at(3); }
    openView("install"); alert("✏️ Modo Edición: Corrige los datos y vuelve a Guardar.");
  } else if (entry.type === "REPORTE DE FALLA") {
    var tm = entry.title.match(/^Ticket #(.+?)\s*—\s*(.+)$/);
    if (tm) { document.getElementById("fltTicket").value = tm.at(1); document.getElementById("fltClient").value = tm.at(2); }
    openView("faults"); alert("✏️ Modo Edición: Corrige el ticket y vuelve a Guardar.");
  } else {
    var nt = prompt("Editar título:", entry.title); if (nt) entry.title = nt;
    var nd = prompt("Editar detalles:", entry.details); if (nd) entry.details = nd;
    editingLogId = null; renderGlobalLogs();
  }
}

function drawPdfHeader(doc, subtitle, dateStr) {
  doc.setFillColor(15, 23, 42); doc.rect(0, 0, 210, 30, 'F');
  doc.setFillColor(6, 182, 212); doc.rect(0, 30, 210, 2, 'F');
  doc.roundedRect(14, 6, 18, 18, 3, 3, 'F');
  doc.setTextColor(15, 23, 42); doc.setFontSize(14); doc.setFont(undefined, "bold"); doc.text("FH", 18.5, 18);
  doc.setTextColor(255, 255, 255); doc.text("FIBERHELP TELECOMUNICACIONES", 37, 14);
  doc.setFontSize(9.5); doc.setTextColor(56, 189, 248); doc.text(subtitle.toUpperCase(), 37, 21);
  doc.setTextColor(203, 213, 225); doc.setFontSize(8.5); doc.setFont(undefined, "normal"); doc.text("Fecha: " + dateStr, 148, 14);
}

function drawPdfFooter(doc) {
  var pages = doc.internal.getNumberOfPages();
  for (var i = 1; i <= pages; i++) {
    doc.setPage(i); doc.setFontSize(8); doc.setTextColor(100, 116, 139);
    doc.text("FiberHelp • Suite de Operaciones FTTH", 14, 289); doc.text("Página " + i + " de " + pages, 175, 289);
  }
}

function generateSinglePdfAndShare(entry) {
  if (!window.jspdf) { alert("Error motor PDF."); return; }
  var doc = new window.jspdf.jsPDF();
  drawPdfHeader(doc, entry.type, entry.date);
  var y = 40;
  doc.setFillColor(241, 245, 249); doc.roundedRect(14, y, 182, 12, 2, 2, 'F');
  doc.setTextColor(15, 23, 42); doc.setFontSize(11); doc.setFont(undefined, "bold"); doc.text(entry.title, 18, y + 8);
  y += 18; doc.setFontSize(9.5); doc.setFont(undefined, "normal");
  (entry.details || "").split(" | ").forEach(function(item) {
    if (y > 265) { doc.addPage(); y = 20; }
    var lines = doc.splitTextToSize("• " + item, 180); doc.text(lines, 16, y); y += lines.length * 5.5 + 1.5;
  });
  if (entry.photos && entry.photos.length > 0) {
    y += 4; var x = 14;
    entry.photos.forEach(function(p) {
      if (y > 210) { doc.addPage(); y = 20; x = 14; }
      try { doc.addImage(p.img, 'JPEG', x, y, 86, 58); } catch (e) {}
      if (x === 14) x = 108; else { x = 14; y += 65; }
    });
    if (x === 108) y += 65;
  }
  if (entry.signature) {
    if (y > 235) { doc.addPage(); y = 20; }
    try { doc.addImage(entry.signature, 'PNG', 14, y + 4, 65, 24); } catch (e) {}
    doc.line(14, y + 30, 85, y + 30); doc.setFontSize(8); doc.text("Firma de Conformidad", 18, y + 35);
  }
  drawPdfFooter(doc);
  shareBinaryFile("FiberHelp_" + Date.now() + ".pdf", doc.output('datauristring').split(',').at(1), "application/pdf");
}

function exportGlobalCsv() {
  if (appLogs.length === 0) { alert("Sin registros."); return; }
  var rows = appLogs.map(function(r) { return '"' + r.date + '","' + r.type + '","' + r.title + '","' + r.details + '"'; }).join("\n");
  shareBinaryFile("FiberHelp_Bitacora.csv", btoa(unescape(encodeURIComponent("\uFEFFFecha,Tipo,Titulo,Detalles\n" + rows))), "text/csv");
}

function exportGlobalPdf() {
  if (appLogs.length === 0 || !window.jspdf) return;
  var doc = new window.jspdf.jsPDF();
  drawPdfHeader(doc, "BITÁCORA GENERAL DE OPERACIONES", new Date().toLocaleDateString());
  var y = 40; doc.setFontSize(9.5); doc.setTextColor(20);
  appLogs.forEach(function(r, i) {
    if (y > 265) { doc.addPage(); y = 20; }
    var lines = doc.splitTextToSize((i + 1) + ". [" + r.type + "] " + r.title + " (" + r.date + ") - " + r.details, 180);
    doc.text(lines, 14, y); y += lines.length * 5 + 3;
  });
  drawPdfFooter(doc);
  shareBinaryFile("FiberHelp_Bitacora.pdf", doc.output('datauristring').split(',').at(1), "application/pdf");
}

var DRAFT_KEY = "fiberhelp_live_drafts_v1";
function saveFormDrafts() {
  var d = { inputs: {}, selects: {} };
  document.querySelectorAll("#view-install input, #view-faults input, #view-eng input").forEach(function(el) { if (el.id && el.type !== "file" && el.type !== "checkbox") d.inputs[el.id] = el.value; });
  document.querySelectorAll("#view-install select, #view-faults select, #view-eng select").forEach(function(el) { if (el.id) d.selects[el.id] = el.value; });
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); } catch (e) {}
}
function restoreFormDrafts() {
  try {
    var d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null"); if (!d) return;
    if (d.selects) Object.keys(d.selects).forEach(function(id) { var el = document.getElementById(id); if (el) el.value = d.selects[id]; });
    if (d.inputs) Object.keys(d.inputs).forEach(function(id) { var el = document.getElementById(id); if (el) el.value = d.inputs[id]; });
  } catch (e) {}
}
function clearModuleFormAfterSave(mod) {
  localStorage.removeItem(DRAFT_KEY);
  if (mod === "install") {
    ["instNapCode", "instSeal", "instNapGps", "instClient", "instDoc", "instOntSn", "instPlan", "instAddress", "instClientGps"].forEach(function(id) { var el = document.getElementById(id); if (el) el.value = ""; });
    installPhotos.forEach(function(p) { p.img = null; }); renderPhotoSlots("install"); clearSignature("sigCanvasInstall");
  } else if (mod === "fault") {
    ["fltTicket", "fltPhone", "fltClient", "fltAddress", "fltRef", "fltCustomDesc", "fltGps"].forEach(function(id) { var el = document.getElementById(id); if (el) el.value = ""; });
    faultPhotos.forEach(function(p) { p.img = null; }); renderPhotoSlots("fault"); clearSignature("sigCanvasFault");
  }
}
document.addEventListener("input", function(e) { if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT")) saveFormDrafts(); });
document.addEventListener("change", function(e) { if (e.target && e.target.tagName === "SELECT") saveFormDrafts(); });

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

initFiberIndexedDB(); loadInitialStock(); initSignaturePad('sigCanvasInstall'); initSignaturePad('sigCanvasFault');
restoreFormDrafts(); renderInstallWanFields(); calcInstallOptical(); renderPhotoSlots('install'); renderPhotoSlots('fault');
calcFaultOpm(); calcFaultOtdr(); calcFaultTia(); renderFaultChecklist(); renderKmzTiaPalette(); refreshCertSelector();
calcEngBudget(); calcEngSag(); engFromDbm(); calcEngCapacity();
