async function autoFillFaultFromWhatsApp() {
  var rawText = "";
  if (navigator.clipboard && navigator.clipboard.readText) {
    try { rawText = await navigator.clipboard.readText(); } catch (e) {}
  }
  var userInput = prompt("Revisa o pega aquí el reporte de WhatsApp:", rawText || "");
  if (!userInput) return;

  // Limpiar asteriscos de negrita de WhatsApp (*) y caracteres raros
  var clean = userInput.replace(/\*/g, "").replace(/\r/g, "");
  var lines = clean.split("\n");

  function findValue(keywords) {
    for (var i = 0; i < lines.length; i++) {
      var line = lines.at(i).trim();
      for (var k = 0; k < keywords.length; k++) {
        var kw = keywords.at(k);
        var regex = new RegExp(kw + "\\s*[:=-]?\\s*(.+)", "i");
        var match = line.match(regex);
        if (match && match.at(1)) return match.at(1).trim();
      }
    }
    return "";
  }

  var ticket = findValue(["ticket", "reporte", "caso", "orden", "n°", "nro", "#"]);
  var client = findValue(["cliente", "titular", "abonado", "nombre", "usuario"]);
  var phone = findValue(["teléfono", "telefono", "telf", "tlf", "cel", "celular", "contacto", "número", "numero"]);
  var address = findValue(["dirección", "direccion", "dir", "ubicación", "ubicacion", "sector", "domicilio"]);
  var ref = findValue(["referencia", "ref", "punto de referencia", "cerca de"]);
  var fault = findValue(["falla", "motivo", "problema", "avería", "averia", "reporta", "síntoma", "sintoma", "detalle"]);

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
  alert("¡Reporte procesado! Verifica los campos rellenados.");
}
