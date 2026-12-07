// =========================================================================
// MOD-ENG.JS - MÓDULO 4: INGENIERÍA Y DISEÑO DE RED + MEMORIA PDF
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
  var status = marginLeft >= 0
    ? "✓ DISEÑO APROBADO (Margen: +" + marginLeft.toFixed(2) + " dB)"
    : "✕ EXCEDE PRESUPUESTO POR " + Math.abs(marginLeft).toFixed(2) + " dB";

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
    id: Date.now(),
    type: "INGENIERÍA Y DISEÑO",
    date: new Date().toLocaleString(),
    title: proj,
    details: "Presupuesto PON: " + budgetTxt + " | Mecánico ADSS: " + sagTxt + " | Capacidad OLT: " + capTxt,
    photos: []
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

// Auto-inyectar tarjeta violeta del Módulo 4 en la Pantalla de Inicio
(function mountModule4Card() {
  var homeContainer = document.querySelector('#view-home .container');
  var logsBtn = homeContainer ? homeContainer.querySelector('button') : null;
  if (homeContainer && !document.getElementById('cardMod4')) {
    var card = document.createElement('div');
    card.id = 'cardMod4';
    card.className = 'mission-card';
    card.style.cssText = "border-color:#8b5cf6; background:linear-gradient(145deg, rgba(15,23,42,0.92), rgba(46,16,101,0.88));";
    card.setAttribute('onclick', "openView('eng')");
    card.innerHTML =
      '<div style="font-size:1.8rem;">📐</div>' +
      '<div>' +
        '<h3 style="margin:0 0 4px; color:#fff;">Módulo 4: Ingeniería y Diseño</h3>' +
        '<p style="margin:0; font-size:0.78rem; color:#94a3b8;">Presupuesto óptico PON, vanos ADSS, capacidad OLT y Memoria Descriptiva PDF.</p>' +
      '</div>';
    if (logsBtn) homeContainer.insertBefore(card, logsBtn);
    else homeContainer.appendChild(card);
  }
})();

calcEngBudget();
calcEngSag();
engFromDbm();
calcEngCapacity();
