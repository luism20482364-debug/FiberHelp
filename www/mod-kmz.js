// =========================================================================
// MOD-KMZ.JS - MÓDULO 3: CONSTRUCCIÓN OSP, HERRAJES, CERTIFICACIÓN Y KMZ
// =========================================================================
var kmzActiveTia = 0;
var kmzNodes = [];
var kmzRoutes = [];

function renderKmzTiaPalette() {
  var pal = document.getElementById('kmzTiaPalette');
  if (!pal) return;
  pal.innerHTML = TIA_COLORS.map(function(c, idx) {
    var sel = idx === kmzActiveTia
      ? ' style="background:' + c.hex + '; color:' + c.text + '; border:2px solid #fff; transform:scale(1.06);"'
      : ' style="background:' + c.hex + '; color:' + c.text + '; border:2px solid transparent;"';
    return '<button type="button" class="tia-btn"' + sel + ' onclick="selectKmzTia(' + idx + ')">' + (idx + 1) + '-' + c.name.slice(0, 3) + '</button>';
  }).join('');
}

function selectKmzTia(idx) {
  kmzActiveTia = idx;
  renderKmzTiaPalette();
}

function toggleCustomCable() {
  var v = document.getElementById('kmzCableType').value;
  var box = document.getElementById('kmzCustomCableBox');
  if (box) box.style.display = (v === 'Personalizado') ? 'block' : 'none';
}

function getSelectedCableName() {
  var sel = document.getElementById('kmzCableType').value;
  return sel === 'Personalizado'
    ? (document.getElementById('kmzCustomCableText').value.trim() || "Fibra Personalizada")
    : sel;
}

function calcGeoMeters(p1, p2) {
  var R = 6371000;
  var dLat = (p2.at(0) - p1.at(0)) * Math.PI / 180;
  var dLon = (p2.at(1) - p1.at(1)) * Math.PI / 180;
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(p1.at(0) * Math.PI / 180) * Math.cos(p2.at(0) * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function addOspElementWithGps(type) {
  var tia = TIA_COLORS.at(kmzActiveTia);
  var countSame = kmzNodes.filter(function(n) { return n.type === type; }).length + 1;
  var defaultName = type + "-" + (countSame < 10 ? "0" + countSame : countSame);
  var name = prompt("Nombre para " + type + " (Hilo " + tia.name + "):", defaultName);
  if (!name) return;

  var reserveM = parseFloat(document.getElementById('kmzReserveM').value) || 0;
  var poleType = document.getElementById('kmzPoleType').value;
  var hardware = document.getElementById('kmzHardware').value;
  var cableType = getSelectedCableName();
  var fiberCap = document.getElementById('kmzFiberCap').value;

  function saveNode(lat, lng) {
    kmzNodes.push({
      id: Date.now(), type: type, name: name, lat: lat, lng: lng, colorIdx: kmzActiveTia,
      cableType: cableType, fiberCap: fiberCap, poleType: poleType, hardware: hardware,
      reserveM: reserveM, cert: null
    });
    document.getElementById('kmzReserveM').value = "0";
    updateKmzSummary();
    refreshCertSelector();
  }

  if (navigator.geolocation) {
    document.getElementById('kmzSummaryBox').innerHTML = "📡 Capturando coordenadas GPS para " + name + "...";
    navigator.geolocation.getCurrentPosition(
      function(pos) { saveNode(pos.coords.latitude, pos.coords.longitude); },
      function() { saveNode(10.2345, -66.6590); alert("Sin señal GPS; se guardó con coordenada base."); },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  } else {
    saveNode(10.2345, -66.6590);
  }
}
function addManualCableSpan() {
  var metersStr = prompt("Metros de cable tendido en este tramo:", "120");
  var meters = parseFloat(metersStr);
  if (isNaN(meters) || meters <= 0) return;

  var tia = TIA_COLORS.at(kmzActiveTia);
  kmzRoutes.push({
    id: Date.now(),
    name: "Tramo_" + (kmzRoutes.length + 1) + "_" + tia.name,
    points: [],
    colorIdx: kmzActiveTia,
    cableType: getSelectedCableName(),
    fiberCap: document.getElementById('kmzFiberCap').value,
    meters: meters
  });
  updateKmzSummary();
}

function updateKmzSummary() {
  var naps = kmzNodes.filter(function(n) { return n.type === 'NAP'; }).length;
  var mufas = kmzNodes.filter(function(n) { return n.type === 'MUFA'; }).length;
  var postes = kmzNodes.filter(function(n) { return n.type === 'POSTE'; }).length;
  var routeM = kmzRoutes.reduce(function(acc, r) { return acc + r.meters; }, 0);
  var resM = kmzNodes.reduce(function(acc, n) { return acc + (n.reserveM || 0); }, 0);
  var susp = kmzNodes.filter(function(n) { return (n.hardware || "").indexOf("Suspensión") !== -1; }).length;
  var ret = kmzNodes.filter(function(n) { return n.hardware === "Retención Simple"; }).length + (kmzNodes.filter(function(n) { return n.hardware === "Retención Doble"; }).length * 2);

  var listHtml = kmzNodes.map(function(n) {
    var tia = TIA_COLORS.at(n.colorIdx);
    return '<div style="font-size:0.78rem; padding:4px 0; border-bottom:1px solid #1e293b;">' +
      '<span style="color:' + tia.hex + '; font-weight:bold;">●</span> <strong>' + n.name + '</strong> (' + n.poleType + ' • ' + n.hardware + (n.reserveM > 0 ? ' • Coca ' + n.reserveM + 'm' : '') + ')' +
    '</div>';
  }).join('');

  var box = document.getElementById('kmzSummaryBox');
  if (box) {
    box.innerHTML =
      '<div><strong>Infraestructura:</strong> ' + naps + ' NAPs • ' + mufas + ' Mufas • ' + postes + ' Postes</div>' +
      '<div><strong>Cable Total:</strong> ' + routeM.toFixed(1) + ' m + <strong>' + resM + ' m</strong> cocas = <strong style="color:#10b981;">' + (routeM + resM).toFixed(1) + ' m</strong></div>' +
      '<div style="color:#38bdf8; margin-bottom:6px;"><strong>Herrajes BOM:</strong> ' + susp + ' Suspensión • ' + ret + ' Retenciones</div>' +
      listHtml;
  }
}

function clearKmzElements() {
  if (!confirm("¿Limpiar todos los registros de construcción?")) return;
  kmzNodes = []; kmzRoutes = []; updateKmzSummary(); refreshCertSelector();
}

function refreshCertSelector() {
  var sel = document.getElementById('certElementSelect'); if (!sel) return;
  var items = kmzNodes.filter(function(n) { return n.type === 'NAP' || n.type === 'MUFA'; });
  if (items.length === 0) {
    sel.innerHTML = '<option value="">(Agrega o importa una NAP / Mufa)</option>';
    document.getElementById('certPortsGrid').innerHTML = '';
    return;
  }
  sel.innerHTML = items.map(function(n) { return '<option value="' + n.id + '">' + n.name + ' (' + n.type + ')</option>'; }).join('');
  loadCertPorts();
}

function renderCertPortInputs() {
  var count = parseInt(document.getElementById('certPortCount').value) || 8, html = '';
  for (var i = 1; i <= count; i++) html += '<div><label>Puerto #' + i + ' (dBm)</label><input type="number" step="0.01" class="cert-port-val" data-port="' + i + '" placeholder="-20.50" /></div>';
  document.getElementById('certPortsGrid').innerHTML = html;
}

function loadCertPorts() {
  renderCertPortInputs();
  var id = parseInt(document.getElementById('certElementSelect').value);
  var node = kmzNodes.find(function(n) { return n.id === id; });
  if (!node || !node.cert) return;
  document.getElementById('certInputPower').value = node.cert.inputPower;
  var inputs = document.querySelectorAll('.cert-port-val');
  node.cert.ports.forEach(function(p, idx) { if (inputs.item(idx)) inputs.item(idx).value = p.val; });
}

function savePortCertification() {
  var id = parseInt(document.getElementById('certElementSelect').value);
  var node = kmzNodes.find(function(n) { return n.id === id; });
  if (!node) { alert("Selecciona una NAP o Mufa primero."); return; }
  var ports = [];
  document.querySelectorAll('.cert-port-val').forEach(function(inp) { ports.push({ port: inp.dataset.port, val: inp.value || '-' }); });
  node.cert = { inputPower: parseFloat(document.getElementById('certInputPower').value) || 0, ports: ports };
  alert("✓ Certificación guardada en " + node.name);
}
function saveKmzProjectToLog() {
  if (kmzNodes.length === 0 && kmzRoutes.length === 0) { alert("Agrega elementos o importa un KML/KMZ primero."); return; }
  var naps = kmzNodes.filter(function(n) { return n.type === 'NAP'; }).length;
  var mufas = kmzNodes.filter(function(n) { return n.type === 'MUFA'; }).length;
  var postes = kmzNodes.filter(function(n) { return n.type === 'POSTE'; }).length;
  var routeM = kmzRoutes.reduce(function(a, r) { return a + r.meters; }, 0);
  var resM = kmzNodes.reduce(function(a, n) { return a + (n.reserveM || 0); }, 0);
  var susp = kmzNodes.filter(function(n) { return (n.hardware || "").indexOf("Suspensión") !== -1; }).length;
  var ret = kmzNodes.filter(function(n) { return n.hardware === "Retención Simple"; }).length + (kmzNodes.filter(function(n) { return n.hardware === "Retención Doble"; }).length * 2);
  var title = prompt("Nombre de la obra construida:", "Obra FTTH (" + naps + " NAPs)");
  if (!title) return;
  var entry = {
    id: Date.now(), type: "CONSTRUCCIÓN OSP", date: new Date().toLocaleString(), title: title,
    details: "Obra: " + naps + " NAPs, " + mufas + " Mufas, " + postes + " Postes | Cable: " + routeM.toFixed(1) + " m + " + resM + " m cocas = " + (routeM + resM).toFixed(1) + " m total | Herrajes: " + susp + " Susp, " + ret + " Reten",
    photos: []
  };
  appLogs.unshift(entry);
  try { localStorage.setItem('fiberhelp_logs_v2', JSON.stringify(appLogs)); } catch (e) {}
  document.getElementById('globalLogCount').innerText = appLogs.length;
  alert("✓ Obra guardada en Bitácora Global.");
}

async function handleKmlKmzImport(e) {
  var file = e.target.files.item(0);
  if (!file) return;
  try {
    var kmlText = "";
    if (file.name.toLowerCase().endsWith(".kmz") && typeof JSZip !== 'undefined') {
      var zip = await JSZip.loadAsync(file);
      var kmlFile = null;
      zip.forEach(function(relPath, zipEntry) { if (relPath.toLowerCase().endsWith(".kml") && !kmlFile) kmlFile = zipEntry; });
      if (!kmlFile) { alert("El archivo .KMZ no contiene mapa .KML."); return; }
      kmlText = await kmlFile.async("string");
    } else {
      kmlText = await file.text();
    }
    var xmlDoc = new DOMParser().parseFromString(kmlText, "text/xml");
    var placemarks = xmlDoc.getElementsByTagName("Placemark");
    var addedNodes = 0, addedRoutes = 0;

    for (var i = 0; i < placemarks.length; i++) {
      var pm = placemarks.item(i);
      var nameEl = pm.getElementsByTagName("name").item(0);
      var rawName = nameEl ? nameEl.textContent.trim() : ("Elemento_" + (i + 1));
      var lineEl = pm.getElementsByTagName("LineString").item(0);
      if (lineEl) {
        var coordsEl = lineEl.getElementsByTagName("coordinates").item(0);
        if (coordsEl) {
          var pts = coordsEl.textContent.trim().split(/\s+/).map(function(pair) {
            var parts = pair.split(",");
            return new Array(parseFloat(parts.at(1)), parseFloat(parts.at(0)));
          }).filter(function(p) { return !isNaN(p.at(0)) && !isNaN(p.at(1)); });
          if (pts.length >= 2) {
            var totalM = 0;
            for (var k = 1; k < pts.length; k++) totalM += calcGeoMeters(pts.at(k - 1), pts.at(k));
            kmzRoutes.push({ id: Date.now() + i, name: rawName, points: pts, colorIdx: kmzActiveTia, cableType: getSelectedCableName(), fiberCap: document.getElementById('kmzFiberCap').value, meters: totalM });
            addedRoutes++;
          }
        }
        continue;
      }
      var pointEl = pm.getElementsByTagName("Point").item(0);
      if (pointEl) {
        var pCoords = pointEl.getElementsByTagName("coordinates").item(0);
        if (pCoords) {
          var cParts = pCoords.textContent.trim().split(",");
          var lng = parseFloat(cParts.at(0)), lat = parseFloat(cParts.at(1));
          if (!isNaN(lat) && !isNaN(lng)) {
            var detType = /nap|caja|cto/i.test(rawName) ? "NAP" : (/mufa|empalme|manga/i.test(rawName) ? "MUFA" : "POSTE");
            kmzNodes.push({ id: Date.now() + i, type: detType, name: rawName, lat: lat, lng: lng, colorIdx: kmzActiveTia, cableType: getSelectedCableName(), fiberCap: document.getElementById('kmzFiberCap').value, poleType: document.getElementById('kmzPoleType').value, hardware: document.getElementById('kmzHardware').value, reserveM: 0, cert: null });
            addedNodes++;
          }
        }
      }
    }
    updateKmzSummary(); refreshCertSelector();
    alert("✅ Importado:\n• " + addedNodes + " puntos\n• " + addedRoutes + " tramos de fibra");
  } catch (err) { alert("Error al leer archivo: " + err.message); }
  e.target.value = "";
}

async function exportAndShareKmz() {
  if (kmzNodes.length === 0 && kmzRoutes.length === 0) { alert("No hay datos para exportar."); return; }
  var stylesKml = TIA_COLORS.map(function(c, idx) {
    return '<Style id="tia_' + idx + '"><IconStyle><color>' + c.kml + '</color><scale>1.2</scale><Icon><href>http://google.com</href></Icon></IconStyle><LineStyle><color>' + c.kml + '</color><width>4</width></LineStyle></Style>';
  }).join('');
  var placemarksKml = '';
  kmzNodes.forEach(function(n) {
    var tia = TIA_COLORS.at(n.colorIdx);
    placemarksKml += '<Placemark><name>' + n.name + '</name><styleUrl>#tia_' + n.colorIdx + '</styleUrl><description><![CDATA[<b>Tipo:</b> ' + n.type + '<br/><b>Hilo:</b> ' + tia.name + '<br/><b>Poste:</b> ' + n.poleType + '<br/><b>Herraje:</b> ' + n.hardware + '<br/><b>Reserva:</b> ' + n.reserveM + ' m]]></description><Point><coordinates>' + n.lng + ',' + n.lat + ',0</coordinates></Point></Placemark>';
  });
  kmzRoutes.forEach(function(r) {
    if (r.points && r.points.length >= 2) {
      var coords = r.points.map(function(pt) { return pt.at(1) + ',' + pt.at(0) + ',0'; }).join(' ');
      placemarksKml += '<Placemark><name>' + r.name + ' (' + r.meters.toFixed(1) + ' m)</name><styleUrl>#tia_' + r.colorIdx + '</styleUrl><LineString><tessellate>1</tessellate><coordinates>' + coords + '</coordinates></LineString></Placemark>';
    }
  });
  var kmlString = '<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://opengis.net"><Document><name>FiberHelp_OSP</name>' + stylesKml + placemarksKml + '</Document></kml>';
  if (typeof JSZip !== 'undefined' && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Filesystem && window.Capacitor.Plugins.Share) {
    var zip = new JSZip(); zip.file("doc.kml", kmlString);
    var b64 = await zip.generateAsync({ type: "base64" });
    var s = await window.Capacitor.Plugins.Filesystem.writeFile({ path: "FiberHelp_OSP_" + Date.now() + ".kmz", data: b64, directory: 'CACHE' });
    await window.Capacitor.Plugins.Share.share({ title: "Archivo KMZ FiberHelp", url: s.uri });
  }
}

renderKmzTiaPalette();
refreshCertSelector();
updateKmzSummary();
