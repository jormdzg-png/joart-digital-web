/* Herramientas del asistente (sin IA): leer la CSF, desglosar IVA, armar datos de paquete y prompts de render.
   Funciones puras: se usan en asistente.html (window.Herr) y en las pruebas de Node. */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) module.exports = factory();
  else root.Herr = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const norm = (s) => String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

  /* ---------------- CSF (Constancia de Situación Fiscal) ---------------- */
  // Catálogo c_RegimenFiscal del SAT (CFDI 4.0) y cómo aparece escrito en la CSF.
  const REGIMENES = [
    ["601", "General de Ley Personas Morales", /general de ley personas morales/],
    ["603", "Personas Morales con Fines no Lucrativos", /fines no lucrativos/],
    ["605", "Sueldos y Salarios e Ingresos Asimilados a Salarios", /sueldos y salarios/],
    ["606", "Arrendamiento", /arrendamiento/],
    ["607", "Régimen de Enajenación o Adquisición de Bienes", /enajenacion o adquisicion de bienes/],
    ["608", "Demás ingresos", /demas ingresos/],
    ["610", "Residentes en el Extranjero sin Establecimiento Permanente en México", /residentes en el extranjero/],
    ["611", "Ingresos por Dividendos (socios y accionistas)", /ingresos por dividendos/],
    ["612", "Personas Físicas con Actividades Empresariales y Profesionales", /actividades empresariales y profesionales/],
    ["614", "Ingresos por intereses", /ingresos por intereses/],
    ["615", "Régimen de los ingresos por obtención de premios", /obtencion de premios/],
    ["616", "Sin obligaciones fiscales", /sin obligaciones fiscales/],
    ["620", "Sociedades Cooperativas de Producción que optan por diferir sus ingresos", /sociedades cooperativas de produccion/],
    ["621", "Incorporación Fiscal", /incorporacion fiscal/],
    ["622", "Actividades Agrícolas, Ganaderas, Silvícolas y Pesqueras", /agricolas, ganaderas|actividades agricolas/],
    ["623", "Opcional para Grupos de Sociedades", /grupos de sociedades/],
    ["624", "Coordinados", /coordinados/],
    ["625", "Régimen de las Actividades Empresariales con ingresos a través de Plataformas Tecnológicas", /plataformas tecnologicas/],
    ["626", "Régimen Simplificado de Confianza", /simplificado de confianza/],
  ];

  // Los textos de la CSF llegan con espacios raros según el PDF: se aplanan.
  const plano = (t) => String(t || "").replace(/[ ​]/g, " ").replace(/\s+/g, " ").trim();
  // Etiquetas que cortan un valor (lo que sigue al nombre en la CSF)
  const CORTES = "(?:R[eé]gimen Capital|Nombre Comercial|Fecha (?:de )?inicio|Fecha de [uú]ltimo|Fecha de constituci[oó]n|Estatus en el padr[oó]n|CURP|Primer Apellido|Segundo Apellido|Nombre \\(s\\)|Nombre\\(s\\)|C[oó]digo Postal|Tipo de Vialidad|ID ?CIF|idCIF|Fecha de Emisi[oó]n|Lugar y Fecha)";

  function valor(T, etiqueta) {
    const re = new RegExp(etiqueta + "\\s*:?\\s*(.+?)(?=\\s+" + CORTES + "[^:]{0,40}:|\\s+Datos del domicilio|\\s+Actividades Econ|$)", "i");
    const m = T.match(re);
    return m ? m[1].trim().replace(/\s*:$/, "") : "";
  }

  function parsearCSF(texto) {
    const T = plano(texto);
    const out = { rfc: "", razonSocial: "", nombreComercial: "", cp: "", tipoPersona: "", regimenes: [], regimen: null, variosRegimenes: false, faltan: [] };
    if (!T) { out.faltan = ["rfc", "razón social", "código postal", "régimen"]; return out; }

    // RFC
    let m = T.match(/\bRFC\s*:?\s*([A-ZÑ&]{3,4}\s?\d{6}\s?[A-Z0-9]{3})\b/i);
    if (!m) m = T.match(/\b([A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3})\b/);
    if (m) out.rfc = m[1].replace(/\s/g, "").toUpperCase();
    out.tipoPersona = out.rfc.length === 12 ? "moral" : out.rfc.length === 13 ? "física" : "";

    // Razón social: moral = Denominación/Razón Social · física = nombre + apellidos
    let rs = valor(T, "Denominaci[oó]n\\s*/\\s*Raz[oó]n Social");
    if (!rs) {
      const nom = valor(T, "Nombre \\(s\\)") || valor(T, "Nombre\\(s\\)");
      const a1 = valor(T, "Primer Apellido"), a2 = valor(T, "Segundo Apellido");
      rs = [nom, a1, a2].filter(Boolean).join(" ").trim();
    }
    out.razonSocial = rs.replace(/\s{2,}/g, " ").toUpperCase();
    out.nombreComercial = valor(T, "Nombre Comercial");

    // Código postal del domicilio
    m = T.match(/C[oó]digo Postal\s*:?\s*(\d{5})/i);
    if (m) out.cp = m[1];

    // Regímenes
    const n = norm(T);
    let sec = "";
    const ms = n.match(/regimenes\s*:?\s*(.*?)\s*(?:obligaciones\s*:|obligaciones\b|sus datos personales|$)/);
    if (ms) sec = ms[1];
    const pool = sec || n;
    const hallados = [];
    REGIMENES.forEach(([clave, nombre, re]) => { const mm = pool.match(re); if (mm && !(!sec && /^(606|608|607|614|615|611|610|622|623|620|624)$/.test(clave))) hallados.push({ clave, nombre, i: mm.index }); });
    hallados.sort((a, b) => a.i - b.i).forEach((h) => out.regimenes.push({ clave: h.clave, nombre: h.nombre }));
    if (out.regimenes.length) { out.regimen = out.regimenes[0]; out.variosRegimenes = out.regimenes.length > 1; }

    if (!out.rfc) out.faltan.push("RFC");
    if (!out.razonSocial) out.faltan.push("razón social");
    if (!out.cp) out.faltan.push("código postal");
    if (!out.regimen) out.faltan.push("régimen fiscal");
    return out;
  }

  /* ---------------- IVA ---------------- */
  // El monto que escribe Jorge ya trae IVA: subtotal = monto / 1.16, siempre con 5 decimales (así lo captura en la factura)
  function desglosarIVA(total, tasa) {
    const t = Number(String(total == null ? "" : total).replace(/[^\d.]/g, ""));
    const k = tasa == null ? 0.16 : tasa;
    if (!isFinite(t) || t <= 0) return null;
    const subtotal = Math.round(t / (1 + k) * 1e5) / 1e5;
    return { total: r2(t), subtotal, iva: r2(t - subtotal), tasa: k };
  }
  const dinero = (n) => "$" + Number(n).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const plan = (n) => Number(n).toFixed(2);

  // Mismo reparto que el generador de cotizaciones (panel.html): anticipo = mitad redondeada al peso, saldo = el resto.
  function partirPago(monto) {
    const x = desglosarIVA(monto);
    if (!x) return null;
    const anticipo = Math.round(x.total * 0.5);
    return { total: x.total, anticipo, saldo: r2(x.total - anticipo) };
  }

  // parte: "anticipo" | "saldo" | "total" (sin parte = total)
  function datosFactura(csf, correo, monto, concepto, parte) {
    const pago = partirPago(monto);
    const iva = pago ? desglosarIVA(pago[parte || "total"]) : null;
    const reg = csf && csf.regimen;
    const campos = [
      ["RFC", csf && csf.rfc || ""],
      ["Razón social", csf && csf.razonSocial || ""],
      ["Código postal", csf && csf.cp || ""],
      ["Régimen fiscal", reg ? reg.clave + " " + reg.nombre : ""],
      ["Correo", String(correo || "").trim()],
    ];
    if (concepto && String(concepto).trim()) campos.push(["Concepto", String(concepto).trim()]);
    if (iva) { campos.push(["Subtotal", iva.subtotal.toFixed(5)], ["IVA 16%", plan(iva.iva)], ["Total", plan(iva.total)]); }
    const texto = campos.map(([k, v]) => k + ": " + v).join("\n");
    return { campos, texto, iva, pago };
  }

  /* ---------------- Paquete ---------------- */
  function telefonoDe(txt) {
    const ds = String(txt || "").replace(/[^\d+]/g, " ").split(/\s+/);
    const juntos = String(txt || "").replace(/(?<=\d)[\s.\-()]+(?=\d)/g, "");
    const m = juntos.match(/(?:\+?52)?(\d{10})(?!\d)/);
    return m ? m[1] : (ds.join("").length >= 10 ? ds.join("").slice(-10) : "");
  }
  function nombreDeContacto(txt) {
    return String(txt || "").replace(/[\d+()\-.]/g, " ").replace(/\b(tel|tel[eé]fono|cel|celular|whatsapp|wa|contacto)\b\s*:?/gi, " ").replace(/\s+/g, " ").trim();
  }
  function cpDe(dir) { const m = String(dir || "").match(/(?:c\.?\s?p\.?\s*:?\s*)?\b(\d{5})\b/i); return m ? m[1] : ""; }

  // paquetes = [{alto, ancho, largo}] (el 1.º es el principal)
  function datosPaquete(o) {
    const cp = o.cp || cpDe(o.direccion);
    const tel = telefonoDe(o.telefono || o.contacto) || telefonoDe(o.direccion);
    const nom = o.nombre || nombreDeContacto(o.contacto) || o.cliente || "";
    const paq = (o.paquetes || []).filter((p) => Number(p.alto) > 0 && Number(p.ancho) > 0 && Number(p.largo) > 0);
    const medidas = paq.map((p, i) => (paq.length > 1 ? "Paquete " + (i + 1) + ": " : "") + p.alto + " × " + p.ancho + " × " + p.largo + " cm").join(" · ");
    const campos = [
      ["Nombre", nom],
      ["Teléfono", tel],
      ["Dirección", String(o.direccion || "").replace(/\s*\n\s*/g, ", ").trim()],
      ["CP", cp],
      ["Medidas (alto × ancho × largo)", medidas],
      ["Contenido", o.contenido || ""],
      ["Folio", o.folio || ""],
    ].filter(([, v]) => v);
    return { campos, texto: campos.map(([k, v]) => k + ": " + v).join("\n"), paquetes: paq.length };
  }

  /* ---------------- Prompt de render ---------------- */
  const sinGuion = (s) => String(s || "").replace(/\s*[—–]\s*/g, " - ").replace(/\s+/g, " ").trim();
  const ncl = (s) => norm(sinGuion(s)).replace(/[-\s]+/g, " ");

  function itemsDeProyecto(p) {
    const partes = String(p.tipo || "").split(/\s\+\s/).map((x) => x.trim()).filter(Boolean).filter((x) => !/^env[ií]o/i.test(x));
    return partes.map((linea) => {
      const mm = linea.match(/\(([^)]+)\)\s*$/);
      const base = (mm ? linea.slice(0, mm.index) : linea).trim();
      const pers = /personalizad/i.test(base);
      return { nombre: base, detalle: mm ? mm[1].trim() : "", personalizado: pers };
    });
  }

  function promptRender(p, opts) {
    opts = opts || {};
    const items = itemsDeProyecto(p);
    const marca = String(p.cliente || "").trim() || "la marca";
    const catalogo = (opts.core && opts.core.MODELOS) || [];
    const desc = items.map((it) => {
      if (it.personalizado) {
        const partes = it.detalle.split(",").map((x) => x.trim()).filter(Boolean);
        const med = partes.find((x) => /\d\s*[x×]\s*\d/i.test(x)) || "";
        const resto = partes.filter((x) => x !== med).join(", ");
        return "personalizado" + (med ? " de " + med.replace(/\s*cm$/i, "") + " cm" : "") + (resto ? " (" + resto + ")" : "");
      }
      const m = catalogo.find((c) => ncl(c.nombre) === ncl(it.nombre)) || catalogo.find((c) => ncl(it.nombre).length >= 8 && (ncl(c.nombre).indexOf(ncl(it.nombre)) === 0 || ncl(it.nombre).indexOf(ncl(c.nombre)) === 0));
      return it.nombre.toLowerCase().indexOf("exhibidor") > -1 ? it.nombre : it.nombre + (m && m.medidas ? " (" + m.medidas + ")" : "");
    });
    let t;
    if (!desc.length) t = "Haz un diseño gráfico en el exhibidor para la marca " + marca;
    else if (desc.length === 1) t = "Haz un diseño gráfico en el exhibidor " + desc[0] + " para la marca " + marca;
    else t = "Haz un diseño gráfico para estos exhibidores: " + desc.map((d, i) => (items[i].personalizado ? "exhibidor " : "") + d).join("; ") + ". Marca: " + marca;
    t += ", que sea atractivo, original, creativo y al mismo tiempo encaje con la identidad gráfica y de branding de la marca.";
    if (opts.logo) t += " Usa el logo adjunto.";
    if (opts.notas && p.notas) t += " Contexto de la marca: " + String(p.notas).trim().replace(/\.$/, "") + ".";
    return t;
  }

  return { parsearCSF, desglosarIVA, partirPago, datosFactura, datosPaquete, promptRender, itemsDeProyecto, telefonoDe, nombreDeContacto, cpDe, dinero, REGIMENES, norm };
});
