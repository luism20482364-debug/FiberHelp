async function autoFillFaultFromWhatsApp() {
  var rawText = "";
  if (navigator.clipboard && navigator.clipboard.readText) {
    try { rawText = await navigator.clipboard.readText(); } catch (e) {}
  }
  if (!rawText || rawText.length < 10) {
    rawText = prompt("Pega aquí el mensaje copiado desde WhatsApp:");
  }
  if (!rawText) return;

  function extractField(regex) {
    var m = rawText.match(regex);
    return m && m.at(1) ? m.at(1).trim() : "";
  }

  var ticket = extractField(/(?:ticket|reporte|caso|orden|n[°º#])\s*[:#-]?\s*([A-Za-z0-9-]+)/i);
  var client = extractField(/(?:cliente|titular|abonado|nombre)\s*[:|-]\s*([^\n]+)/i);
  var phone = extractField(/(?:tel[eé]fono|telf|cel|contacto|tlf)\s*[:|-]\s*([0-9+\s()-]{7,20})/i);
  var address = extractField(/(?:direcci[oó]n|dir|ubicaci[oó]n|sector)\s*[:|-]\s*([^\n]+)/i);
  var ref = extractField(/(?:referencia|ref|punto de referencia)\s*[:|-]\s*([^\n]+)/i);
  var fault = extractField(/(?:falla|motivo|problema|aver[ií]a|reporta)\s*[:|-]\s*([^\n]+)/i);

  if (ticket) document.getElementById('fltTicket').value = ticket;
  if (client) document.getElementById('fltClient').value = client;
  if (phone) document.getElementById('fltPhone').value = phone;
  if (address) document.getElementById('fltAddress').value = address;
  if (ref) document.getElementById('fltRef').value = ref;

  if (/ip\s*est[aá]tica|static/i.test(rawText)) document.getElementById('fltProfile').value = "IP Estática";
  else if (/dhcp|ipoe/i.test(rawText)) document.getElementById('fltProfile').value = "DHCP";
  else if (/pppoe/i.test(rawText)) document.getElementById('fltProfile').value = "PPPoE";
  renderFaultChecklist();

  if (fault) {
    var sel = document.getElementById('fltType');
    if (/los|rojo|sin\s*servicio|ca[ií]do/i.test(fault)) { sel.value = "Sin servicio (LED LOS rojo)"; toggleCustomFault(); }
    else if (/intermiten|corte/i.test(fault)) { sel.value = "Intermitencia / Cortes"; toggleCustomFault(); }
    else if (/atenuaci[oó]n|lenta|lento/i.test(fault)) { sel.value = "Alta atenuación"; toggleCustomFault(); }
    else {
      sel.value = "Personalizada";
      toggleCustomFault();
      document.getElementById('fltCustomDesc').value = fault;
    }
  }
  alert("Datos extraídos y rellenados desde WhatsApp.");
}
