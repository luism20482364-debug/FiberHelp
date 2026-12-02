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
