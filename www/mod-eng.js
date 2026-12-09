// =========================================================================
// MOD-ENG.JS - INGENIERÍA Y DISEÑO DE RED + BITÁCORA COMPLETA
// =========================================================================
(function renderEngAndLogsViews() {
  var engView = document.getElementById('view-eng');
  if (!engView) {
    engView = document.createElement('div');
    engView.id = 'view-eng';
    engView.className = 'view-screen';
    document.body.appendChild(engView);
  }
  engView.innerHTML =
    '<div class="topbar">' +
      '<button type="button" class="btn-back" onclick="openView(\'home\')">← Inicio</button>' +
      '<h2>Ingeniería y Diseño</h2>' +
      '<button type="button" class="btn btn-emerald" style="width:auto; padding:6px 12px; font-size:0.78rem;" onclick="saveEngineeringProjectToLog()">💾 Guardar</button>' +
    '</div>' +
    '<div class="container">' +
      '<div class="card" style="border-top:3px solid #06b6d4;">' +
        '<h3 style="color:#06b6d4;">1. Presupuesto Óptico PON</h3>' +
        '<div class="grid-2">' +
          '<div><label>Clase OLT</label><select id="engPonClass" onchange="calcEngBudget()"><option value="28">GPON B+ (28 dB)</option><option value="32" selected>GPON C+ (32 dB)</option><option value="29">XGS-PON N1 (29 dB)</option></select></div>' +
          '<div><label>Longitud Onda</label><select id="engLambda" onchange="calcEngBudget()"><option value="0.35">1310 nm</option><option value="0.25" selected>1490 nm</option><option value="0.20">1550 nm</option></select></div>' +
        '</div>' +
        '<div class="grid-3">' +
          '<div><label>Dist. (km)</label><input type="number" id="engDist" step="0.1" value="5.2" oninput="calcEngBudget()" /></div>' +
          '<div><label>Fusión</label><input type="number" id="engFusion" value="4" oninput="calcEngBudget()" /></div>' +
          '<div><label>Mecán.</label><input type="number" id="engMech" value="0" oninput="calcEngBudget()" /></div>' +
        '</div>' +
        '<div class="grid-3">' +
          '<div><label>Conect.</label><input type="number" id="engConn" value="2" oninput="calcEngBudget()" /></div>' +
          '<div><label>Split N1 / Tap</label><select id="engSp1" onchange="calcEngBudget()"><option value="0">0 dB</option><option value="3.5">1:2 (3.5 dB)</option><option value="7.2" selected>1:4 (7.2 dB)</option><option value="10.5">1:8 (10.5 dB)</option><option value="13.8">1:16 (13.8 dB)</option><option value="0.7">Tap 10/90 Paso</option><option value="10.8">Tap 10/90 Deriv</option><option value="1.2">Tap 20/80 Paso</option><option value="7.5">Tap 20/80 Deriv</option></select></div>' +
          '<div><label>Split N2 / NAP</label><select id="engSp2" onchange="calcEngBudget()"><option value="0">0 dB</option><option value="3.5">1:2 (3.5 dB)</option><option value="7.2">1:4 (7.2 dB)</option><option value="10.5" selected>1:8 (10.5 dB)</option><option value="13.8">1:16 (13.8 dB)</option><option value="17.2">1:32 (17.2 dB)</option></select></div>' +
        '</div>' +
        '<div class="result-box" id="engBudgetResult"></div>' +
      '</div>' +
      '<div class="card" style="border-top:3px solid #f59e0b;">' +
        '<h3 style="color:#f59e0b;">2. Vanos y Flecha ADSS</h3>' +
        '<div class="grid-2">' +
          '<div><label>Vano L (m)</label><input type="number" id="engSpan" value="65" oninput="calcEngSag()" /></div>' +
          '<div><label>Peso (kg/km)</label><input type="number" id="engWeight" value="66" oninput="calcEngSag()" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label>Altura Poste (m)</label><input type="number" id="engPoleH" step="0.1" value="7.0" oninput="calcEngSag()" /></div>' +
          '<div><label>Flecha (%)</label><input type="number" id="engSagPct" step="0.1" value="1.2" oninput="calcEngSag()" /></div>' +
        '</div>' +
        '<div class="result-box" id="engSagResult"></div>' +
      '</div>' +

      '<div class="card" style="border-top:3px solid #10b981;">' +
        '<h3 style="color:#10b981;">3. Conversor dBm ↔ mW</h3>' +
        '<div class="grid-2">' +
          '<div><label>dBm</label><input type="number" id="engDbm" step="0.1" value="-18" oninput="engFromDbm()" /></div>' +
          '<div><label>mW</label><input type="number" id="engMw" step="0.0001" oninput="engFromMw()" /></div>' +
        '</div>' +
        '<div class="result-box" id="engUwResult"></div>' +
      '</div>' +

      '<div class="card" style="border-top:3px solid #8b5cf6;">' +
        '<h3 style="color:#8b5cf6;">4. Dimensionamiento OLT y Capacidad PON</h3>' +
        '<div class="grid-2">' +
          '<div><label>Casas/Locales (HP)</label><input type="number" id="engHp" value="512" min="1" oninput="calcEngCapacity()" /></div>' +
          '<div><label>Penetración (%)</label><input type="number" id="engPenPct" value="50" min="1" max="100" oninput="calcEngCapacity()" /></div>' +
        '</div>' +
        '<div class="grid-3">' +
          '<div><label>Ratio PON</label><select id="engPonRatio" onchange="calcEngCapacity()"><option value="64" selected>1:64</option><option value="128">1:128</option><option value="32">1:32</option></select></div>' +
          '<div><label>Puertos/NAP</label><select id="engNapSize" onchange="calcEngCapacity()"><option value="8">8P</option><option value="16" selected>16P</option></select></div>' +
          '<div><label>Plan (Mbps)</label><input type="number" id="engAvgPlan" value="200" oninput="calcEngCapacity()" /></div>' +
        '</div>' +
        '<div class="result-box" id="engCapacityResult"></div>' +
      '</div>' +

      '<div class="card" style="border-top:3px solid #25D366;">' +
        '<h3 style="color:#25D366;">5. Exportar Memoria Descriptiva (PDF)</h3>' +
        '<div class="grid-2">' +
          '<div><label>Nombre Proyecto</label><input type="text" id="engProjName" placeholder="Despliegue FTTH" /></div>' +
          '<div><label>Proyectista</label><input type="text" id="engProjAuthor" placeholder="Ing. Alexander" /></div>' +
        '</div>' +
        '<button type="button" class="btn btn-whatsapp" style="padding:12px;" onclick="exportEngineeringPdf()">📄 Generar Memoria Descriptiva PDF</button>' +
      '</div>' +
    '</div>';

  var logsView = document.getElementById('view-logs');
  if (!logsView) {
    logsView = document.createElement('div');
    logsView.id = 'view-logs';
    logsView.className = 'view-screen';
    document.body.appendChild(logsView);
  }
  logsView.innerHTML =
    '<div class="topbar">' +
      '<button type="button" class="btn-back" onclick="openView(\'home\')">← Inicio</button>' +
      '<h2>Bitácora e Inventario</h2>' +
      '<button type="button" class="btn btn-cyan" style="width:auto; padding:6px 10px; font-size:0.76rem;" onclick="saveInitialStock()">💾 Stock</button>' +
    '</div>' +
    '<div class="container">' +
      '<div class="card" style="border-top:3px solid #06b6d4;">' +
        '<h3 style="color:#06b6d4;">🚚 Inventario Recibido Hoy</h3>' +
        '<div class="grid-3">' +
          '<div><label>Drop (m)</label><input type="number" id="stkDrop" value="1000" /></div>' +
          '<div><label>Conectores</label><input type="number" id="stkConn" value="20" /></div>' +
          '<div><label>Tensores</label><input type="number" id="stkTens" value="20" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label>Rosetas</label><input type="number" id="stkRos" value="10" /></div>' +
          '<div><label>Patchcords</label><input type="number" id="stkPatch" value="10" /></div>' +
        '</div>' +
      '</div>' +
      '<div id="globalLogsContainer"></div>' +
    '</div>';
})();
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
  var status = marginLeft >= 0
    ? "✓ DISEÑO APROBADO (Margen: +" + marginLeft.toFixed(2) + " dB)"
    : "✕ EXCEDE POR " + Math.abs(marginLeft).toFixed(2) + " dB";

  var box = document.getElementById('engBudgetResult');
  if (box) {
    box.style.borderLeftColor = color;
    box.innerHTML = '<div>Atenuación Total: <strong>' + totalLoss.toFixed(2) + ' dB</strong> (Incluye 3.0 dB reserva)</div><span class="pill-status" style="background:' + color + ';">' + status + '</span>';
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
  document.getElementById('engUwResult').innerHTML = 'Potencia Lineal: <strong>' + (mw * 1000).toFixed(3) + ' µW</strong>';
}

function engFromMw() {
  var mw = parseFloat(document.getElementById('engMw').value);
  if (isNaN(mw) || mw <= 0) return;
  var dbm = 10 * Math.log10(mw);
  document.getElementById('engDbm').value = dbm.toFixed(2);
  document.getElementById('engUwResult').innerHTML = 'Potencia Lineal: <strong>' + (mw * 1000).toFixed(3) + ' µW</strong>';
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
  var naps = Math.ceil(subs / nap);
  var pons = Math.ceil(subs / rat);
  var bwGbps = ((subs * plan) / 25) / 1000;

  box.style.borderLeftColor = "#8b5cf6";
  box.innerHTML = '<div>Abonados: <strong>' + subs + '</strong> | Cajas NAP (' + nap + 'P): <strong style="color:#06b6d4;">' + naps + '</strong></div><div>Puertos PON OLT (1:' + rat + '): <strong style="color:#10b981;">' + pons + '</strong> | Troncal: <strong>' + bwGbps.toFixed(2) + ' Gbps</strong></div>';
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
  appLogs.unshift(entry);
  try { localStorage.setItem('fiberhelp_logs_v2', JSON.stringify(appLogs)); } catch (e) {}
  document.getElementById('globalLogCount').innerText = appLogs.length;
  alert("✓ Proyecto de Ingeniería guardado en Bitácora Global.");
}

async function exportEngineeringPdf() {
  if (!window.jspdf) { alert("Error cargando motor PDF."); return; }
  var proj = document.getElementById('engProjName').value.trim() || "Proyecto Red FTTH";
  var auth = document.getElementById('engProjAuthor').value.trim() || "Ingeniería FiberHelp";

  var doc = new window.jspdf.jsPDF();
  doc.setFillColor(15, 23, 42); doc.rect(0, 0, 210, 28, 'F');
  doc.setFillColor(139, 92, 246); doc.rect(0, 28, 210, 2, 'F');
  doc.setTextColor(56, 189, 248); doc.setFontSize(15); doc.setFont(undefined, "bold");
  doc.text("FIBERHELP - MEMORIA DESCRIPTIVA DE INGENIERÍA", 14, 14);
  doc.setTextColor(226, 232, 240); doc.setFontSize(9.5); doc.setFont(undefined, "normal");
  doc.text("Proyecto: " + proj + "  |  Fecha: " + new Date().toLocaleDateString(), 14, 22);

  doc.setTextColor(20, 20, 20); doc.setFontSize(11); doc.setFont(undefined, "bold");
  doc.text("Proyectista Responsable: " + auth, 14, 40);

  doc.setFont(undefined, "normal"); doc.setFontSize(10);
  var bodyTxt =
    "1. PRESUPUESTO ÓPTICO PON:\n" + document.getElementById('engBudgetResult').innerText.replace(/\n+/g, " | ") +
    "\n\n2. DISEÑO MECÁNICO DE VANOS ADSS:\n" + document.getElementById('engSagResult').innerText.replace(/\n+/g, " | ") +
    "\n\n3. DIMENSIONAMIENTO OLT Y CAPACIDAD DE TRONCAL:\n" + document.getElementById('engCapacityResult').innerText.replace(/\n+/g, " | ");

  doc.text(doc.splitTextToSize(bodyTxt, 180), 14, 50);

  var b64 = doc.output('datauristring').split(',').at(1);
  if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Filesystem && window.Capacitor.Plugins.Share) {
    var s = await window.Capacitor.Plugins.Filesystem.writeFile({ path: "Memoria_Ingenieria_" + proj.replace(/\s+/g, "_") + ".pdf", data: b64, directory: 'CACHE' });
    await window.Capacitor.Plugins.Share.share({ title: "Memoria de Ingeniería FiberHelp", url: s.uri });
  }
}

calcEngBudget();
calcEngSag();
engFromDbm();
calcEngCapacity();
// =========================================================================
// CÁLCULO AUTOMÁTICO DE DESCUENTO DE MATERIALES E INVENTARIO DIARIO
// =========================================================================
var dailyStock = { drop: 1000, conn: 20, tens: 20, ros: 10, patch: 10 };
var lastDailySummaryText = "";

function loadInitialStock() {
  try {
    var s = JSON.parse(localStorage.getItem('fiberhelp_daily_stock') || 'null');
    if (s) dailyStock = s;
  } catch (e) {}
  if (document.getElementById('stkDrop')) {
    document.getElementById('stkDrop').value = dailyStock.drop;
    document.getElementById('stkConn').value = dailyStock.conn;
    document.getElementById('stkTens').value = dailyStock.tens;
    document.getElementById('stkRos').value = dailyStock.ros;
    document.getElementById('stkPatch').value = dailyStock.patch;
  }
}

saveInitialStock = function() {
  dailyStock = {
    drop: parseFloat(document.getElementById('stkDrop').value) || 0,
    conn: parseInt(document.getElementById('stkConn').value) || 0,
    tens: parseInt(document.getElementById('stkTens').value) || 0,
    ros: parseInt(document.getElementById('stkRos').value) || 0,
    patch: parseInt(document.getElementById('stkPatch').value) || 0
  };
  localStorage.setItem('fiberhelp_daily_stock', JSON.stringify(dailyStock));
  calculateDailyMaterials();
  alert("✓ Stock inicial guardado.");
};

function calculateDailyMaterials() {
  var logsCard = document.querySelector('#view-logs .card');
  if (!logsCard) return;

  var box = document.getElementById('dailyMaterialsBox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'dailyMaterialsBox';
    box.className = 'result-box';
    box.style.marginTop = '10px';
    logsCard.appendChild(box);
  }

  loadInitialStock();
  var todayStr = new Date().toLocaleDateString();
  var used = { dropM: 0, conn: 0, tens: 0, ros: 0, patch: 0, orders: 0 };

  function ext(txt, regex) {
    var m = txt.match(regex);
    return m && m.at(1) ? (parseFloat(m.at(1)) || 0) : 0;
  }

  appLogs.forEach(function(item) {
    var itemDate = (item.date || "").split(",").at(0).trim();
    if (itemDate === todayStr && (item.type === "INSTALACIÓN FTTH" || item.type === "REPORTE DE FALLA")) {
      used.orders += 1;
      var d = item.details || "";
      used.dropM += ext(d, /(\d+(?:\.\d+)?)\s*m\s*Drop/i);
      used.conn += ext(d, /(\d+)\s*Conectores/i);
      used.tens += ext(d, /(\d+)\s*Tensores/i);
      used.ros += ext(d, /(\d+)\s*Roseta/i);
    }
  });

  var remDrop = Math.max(0, dailyStock.drop - used.dropM);
  var remConn = Math.max(0, dailyStock.conn - used.conn);
  var remTens = Math.max(0, dailyStock.tens - used.tens);
  var remRos = Math.max(0, dailyStock.ros - used.ros);

  box.innerHTML =
    '<div style="font-weight:bold; color:#f59e0b; margin-bottom:6px;">📦 Balance Automático Hoy (' + used.orders + ' órdenes):</div>' +
    '<table style="width:100%; border-collapse:collapse; font-size:0.8rem;">' +
      '<tr style="border-bottom:1px solid #334155; color:#06b6d4;"><th style="text-align:left; padding:4px;">Material</th><th>Recibido</th><th>Usado</th><th>Queda</th></tr>' +
      '<tr style="border-bottom:1px solid #1e293b;"><td style="padding:4px;">Cable Drop</td><td style="text-align:center;">' + dailyStock.drop + 'm</td><td style="text-align:center; color:#f97316;">-' + used.dropM + 'm</td><td style="text-align:center; color:#10b981; font-weight:bold;">' + remDrop + 'm</td></tr>' +
      '<tr style="border-bottom:1px solid #1e293b;"><td style="padding:4px;">Conectores</td><td style="text-align:center;">' + dailyStock.conn + '</td><td style="text-align:center; color:#f97316;">-' + used.conn + '</td><td style="text-align:center; color:#10b981; font-weight:bold;">' + remConn + '</td></tr>' +
      '<tr style="border-bottom:1px solid #1e293b;"><td style="padding:4px;">Tensores</td><td style="text-align:center;">' + dailyStock.tens + '</td><td style="text-align:center; color:#f97316;">-' + used.tens + '</td><td style="text-align:center; color:#10b981; font-weight:bold;">' + remTens + '</td></tr>' +
      '<tr><td style="padding:4px;">Rosetas</td><td style="text-align:center;">' + dailyStock.ros + '</td><td style="text-align:center; color:#f97316;">-' + used.ros + '</td><td style="text-align:center; color:#10b981; font-weight:bold;">' + remRos + '</td></tr>' +
    '</table>' +
    '<button type="button" class="btn btn-whatsapp" style="margin-top:10px; padding:8px; font-size:0.8rem;" onclick="shareDailyBalanceWhatsApp()">📲 Enviar Cierre de Materiales por WhatsApp</button>';

  lastDailySummaryText =
    "📦 *CIERRE MATERIALES FIBERHELP (" + todayStr + ")*\n" +
    "• Órdenes ejecutadas: *" + used.orders + "*\n" +
    "• Cable Drop: Usado *" + used.dropM + " m* | Queda *" + remDrop + " m*\n" +
    "• Conectores SC/APC: Usados *" + used.conn + "* | Quedan *" + remConn + "*\n" +
    "• Tensores/Herrajes: Usados *" + used.tens + "* | Quedan *" + remTens + "*\n" +
    "• Rosetas Ópticas: Usadas *" + used.ros + "* | Quedan *" + remRos + "*";
}

function shareDailyBalanceWhatsApp() {
  if (!lastDailySummaryText) return;
  window.open("https://whatsapp.com" + encodeURIComponent(lastDailySummaryText), "_blank");
}

// Conectar el cálculo automático cada vez que se abre la Bitácora
var prevRenderLogs = renderGlobalLogs;
renderGlobalLogs = function() {
  calculateDailyMaterials();
  prevRenderLogs();
};

loadInitialStock();
calculateDailyMaterials();
