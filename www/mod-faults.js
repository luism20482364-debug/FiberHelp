// =========================================================================
// MOD-FAULTS.JS - MÓDULO 2: RESOLUCIÓN DE FALLAS, WHATSAPP, OPM, OTDR Y TIA
// =========================================================================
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
  if (typeof saveFormDrafts === 'function') saveFormDrafts();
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

  var color = "#10b981";
  var diag = "Nivel normal. Verificar configuración lógica en ONT/OLT.";
  if (diff > 5.0 || meas < -28) {
    color = "#f43f5e";
    diag = "Atenuación severa o corte físico (LOS). Revisar drop, fusionar o medir con OTDR.";
  } else if (diff > 1.5) {
    color = "#f59e0b";
    diag = "Atenuación excedente (+1.5 a 5 dB). Posible conector sucio o macrocurvatura.";
  }
  var box = document.getElementById('fltOpmResult');
  if (box) {
    box.style.borderLeftColor = color;
    box.innerHTML = '<div>Pérdida Excedente Detectada: <strong>+' + diff.toFixed(2) + ' dB</strong></div><div style="margin-top:4px; color:#e2e8f0;">' + diag + '</div>';
  }
}

function calcFaultOtdr() {
  var d = parseFloat(document.getElementById('fltOtdrDist').value) || 0;
  var h = parseFloat(document.getElementById('fltHelix').value) || 0;
  var loops = parseFloat(document.getElementById('fltLoopsM').value) || 0;
  var realCable = d / (1 + h / 100);
  var geoDist = Math.max(0, realCable - loops);

  var box = document.getElementById('fltOtdrResult');
  if (box) {
    box.innerHTML = '<div>Longitud real de cable: <strong>' + realCable.toFixed(1) + ' m</strong></div><div>Distancia física estimada en ruta (descontando cocas): <strong style="color:#06b6d4;">' + geoDist.toFixed(1) + ' m</strong></div>';
  }
}

function calcFaultTia() {
  var n = parseInt(document.getElementById('fltFiberNum').value);
  var out = document.getElementById('fltTiaResult');
  if (!out) return;
  if (isNaN(n) || n < 1 || n > 288) { out.innerHTML = "Ingresa un hilo entre 1 y 288."; return; }
  var info = getTiaInfo(n);
  out.innerHTML = '<div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;"><span style="width:18px; height:18px; border-radius:50%; background:' + info.tube.hex + '; border:1px solid #fff; display:inline-block;"></span><span>Tubo #' + info.tubeNum + ': <strong>' + info.tube.name + '</strong></span><span style="width:18px; height:18px; border-radius:50%; background:' + info.fiber.hex + '; border:1px solid #fff; display:inline-block;"></span><span>Hilo #' + info.fiberNumInTube + ': <strong>' + info.fiber.name + '</strong></span></div>';
}

function renderFaultChecklist() {
  var prof = document.getElementById('fltProfile').value;
  var extraStep = prof === "PPPoE"
    ? "Verificar usuario/contraseña PPPoE y VLAN asignada"
    : (prof === "IP Estática" ? "Verificar IP fija, máscara, Gateway y ping DNS" : "Verificar estado WAN DHCP en ONT");

  var items = [
    "Limpieza de férulas SC/APC con lápiz One-Click",
    "Inspección visual de curvaturas y roseta óptica",
    "Prueba de continuidad con láser VFL",
    extraStep
  ];
  var box = document.getElementById('fltChecklistBox');
  if (box) {
    box.innerHTML = items.map(function(t) {
      return '<label class="check-item"><input type="checkbox" /> <span>' + t + '</span></label>';
    }).join('');
  }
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
    details: "Falla: " + fType + " | Tel: " + (document.getElementById('fltPhone').value || '-') + " | Dir: " + (document.getElementById('fltAddress').value || '-') + " (Ref: " + (document.getElementById('fltRef').value || '-') + ") | Perfil: " + document.getElementById('fltProfile').value + " | OPM Ref/Med: " + document.getElementById('fltRefPower').value + "/" + document.getElementById('fltMeasPower').value + " dBm | GPS: " + (document.getElementById('fltGps').value || '-') + " | " + mats,
    photos: faultPhotos.filter(function(p) { return p.img; }).map(function(p) { return { title: p.title, img: p.img }; }),
    signature: getSignatureData('sigCanvasFault')
  };

  persistNewEntry(entry, shareNow);
  if (typeof supabaseFetch === "function") {
    supabaseFetch("cloud_logs", "POST", { id: entry.id, type: entry.type, date_str: entry.date, title: entry.title, details: entry.details });
  }
  if (typeof clearModuleFormAfterSave === "function") {
    clearModuleFormAfterSave("fault");
  }
}
