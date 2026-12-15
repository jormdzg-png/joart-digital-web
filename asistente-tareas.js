/* Tareas dentro de las notas del asistente (sin IA): etiquetas de color y de día escritas en el propio texto de la nota,
   agrupación por día / por color, captura rápida en español y progreso. Funciones puras: se usan en asistente.html (window.Tareas)
   y en las pruebas de Node. Las etiquetas viajan dentro del texto (#rojo, @2026-12-18), así que el Sheets no necesita cambios. */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) module.exports = factory();
  else root.Tareas = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const norm = (s) => String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

  /* Paleta apta para daltonismo (Okabe–Ito) y SIEMPRE con una forma distinta: el color nunca va solo (WCAG 1.4.1). */
  const COLORES = [
    { k: "rojo",     glifo: "▲", nombre: "Rojo",     claro: "#B8400A", oscuro: "#F08A5D" },
    { k: "naranja",  glifo: "◆", nombre: "Naranja",  claro: "#9A6300", oscuro: "#E8A317" },
    { k: "amarillo", glifo: "■", nombre: "Amarillo", claro: "#7D7400", oscuro: "#F0E442" },
    { k: "verde",    glifo: "●", nombre: "Verde",    claro: "#007A5C", oscuro: "#3DD6A8" },
    { k: "azul",     glifo: "▼", nombre: "Azul",     claro: "#0060A8", oscuro: "#56B4E9" },
    { k: "morado",   glifo: "✚", nombre: "Morado",   claro: "#A0396F", oscuro: "#E58BBB" },
  ];
  const COLOR_K = COLORES.map((c) => c.k);
  const colorDe = (k) => COLORES.find((c) => c.k === k) || null;

  /* Secciones fijas de la nota «Pendientes»: el título de cada una es una línea suelta y todo lo que se escribe debajo pertenece a ella. */
  const SECCIONES = [
    { k: "enviar",   nombre: "Enviar" },
    { k: "imprimir", nombre: "Imprimir" },
    { k: "otros",    nombre: "Otros" },
  ];
  const RE_TITULO_SEC = /^\s*(enviar|imprimir|otros)\s*:?\s*$/i;
  const seccionDe = (k) => SECCIONES.find((x) => x.k === k) || null;
  /* Por línea: { sec: sección a la que pertenece | null, titulo: true si la línea es el título de la sección }. La primera línea con texto es el título de la nota. */
  function seccionesPorLinea(L) {
    const t0 = L.findIndex((x) => x.trim()); let sec = null;
    return L.map((l, i) => {
      const m = i !== t0 && RE_TITULO_SEC.exec(l);
      if (m) { sec = norm(m[1]); return { sec, titulo: true }; }
      return { sec: i > t0 ? sec : null, titulo: false };
    });
  }
  /* Añade una línea al final de la sección (antes del hueco que la separa de la siguiente). Si la sección tiene solo la viñeta vacía, la reemplaza. */
  function insertarEnSeccion(txt, key, linea) {
    const L = String(txt || "").split("\n"), S = seccionesPorLinea(L), h = L.findIndex((l, i) => S[i].titulo && S[i].sec === key);
    if (h < 0) { while (L.length && !L[L.length - 1].trim()) L.pop(); L.push("", (seccionDe(key) || { nombre: key }).nombre.toUpperCase(), linea); return L.join("\n") + "\n"; }
    let j = h + 1; while (j < L.length && !S[j].titulo) j++;
    let fin = j; while (fin - 1 > h && !L[fin - 1].trim()) fin--;
    if (fin - 1 > h && /^\s*•\s*$/.test(L[fin - 1])) L[fin - 1] = linea; else L.splice(fin, 0, linea);
    return L.join("\n");
  }
  /* Nota «Pendientes» con las tres secciones; lo que ya tenía va en OTROS para no perder nada. */
  function plantillaPendientes(cuerpo) {
    const sobra = (cuerpo || []).slice(); while (sobra.length && !sobra[0].trim()) sobra.shift(); while (sobra.length && !sobra[sobra.length - 1].trim()) sobra.pop();
    return ["Pendientes", "", "ENVIAR", "• ", "", "IMPRIMIR", "• ", "", "OTROS"].concat(sobra.length ? sobra : ["• "]).join("\n");
  }
  const tieneSecciones = (txt) => { const L = String(txt || "").split("\n"); return seccionesPorLinea(L).filter((x) => x.titulo).length >= 3; };

  /* ---------------- fechas (siempre en hora local, a mediodía para no sufrir con el cambio de horario) ---------------- */
  const DIAS3 = ["dom", "lun", "mar", "mie", "jue", "vie", "sab"];
  const DIAS_LARGO = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const MESES3 = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  const p2 = (n) => String(n).padStart(2, "0");
  const iso = (d) => d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate());
  const deIso = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : null; };
  const sumar = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12); return x; };
  const hoyIso = (d) => iso(d || new Date());
  const difDias = (a, b) => Math.round((deIso(a) - deIso(b)) / 86400000);   // a - b

  /* Próxima fecha con ese día de la semana. estricto = si hoy es ese día, salta a la semana siguiente. */
  function proximoDia(wd, hoy, estricto) {
    const h = typeof hoy === "string" ? deIso(hoy) : hoy; let n = (wd - h.getDay() + 7) % 7; if (n === 0 && estricto) n = 7;
    return iso(sumar(h, n));
  }
  function diaCorto(f, hoy) {
    const d = deIso(f); if (!d) return "";
    const n = difDias(f, hoy);
    if (n === 0) return "hoy"; if (n === 1) return "mañana"; if (n === -1) return "ayer"; if (n === 2) return "pasado mañana";
    if (n < 0 && n > -7) return "hace " + (-n) + " días";
    return DIAS3[d.getDay()] + " " + d.getDate() + " " + MESES3[d.getMonth()];
  }
  function tiraSemana(hoy, n) {
    const h = typeof hoy === "string" ? deIso(hoy) : hoy, out = [];
    for (let i = 0; i < (n || 7); i++) { const d = sumar(h, i); out.push({ f: iso(d), wd: DIAS3[d.getDay()], n: d.getDate(), rel: i === 0 ? "Hoy" : i === 1 ? "Mañana" : "" }); }
    return out;
  }

  /* ---------------- etiquetas dentro de la línea ---------------- */
  const RE_COLOR = /(^|\s)#(rojo|naranja|amarillo|verde|azul|morado)(?=\s|$)/gi;
  const RE_DIA_ISO = /(^|\s)@(\d{4}-\d{2}-\d{2})(?=\s|$)/g;
  const RE_DIA_PAL = /(^|\s)@(hoy|manana|mañana|lun|mar|mie|mié|jue|vie|sab|sáb|dom)(?=\s|$)/gi;
  const RE_MARCA = /^(\s*)(☐|☑|•|[-*])\s+(.*)$/;

  function resolverPalabra(p, hoy) {
    const w = norm(p); if (w === "hoy") return typeof hoy === "string" ? hoy : iso(hoy);
    if (w === "manana") return iso(sumar(typeof hoy === "string" ? deIso(hoy) : hoy, 1));
    const i = DIAS3.indexOf(w); return i < 0 ? null : proximoDia(i, hoy, false);
  }
  /* Cambia @lun / @mañana por la fecha exacta, para que no “se mueva” con el tiempo. */
  function normalizarTexto(txt, hoy) {
    return String(txt || "").split("\n").map((l) => l.replace(RE_DIA_PAL, (m, pre, pal) => { const f = resolverPalabra(pal, hoy); return f ? pre + "@" + f : m; })).join("\n");
  }

  function leerLinea(l, hoy) {
    const m = RE_MARCA.exec(l);
    let sangria = "", marca = "", resto = l;
    if (m) { sangria = m[1]; marca = m[2]; resto = m[3]; } else { sangria = (/^\s*/.exec(l) || [""])[0]; resto = l.trim(); }
    let color = null, dia = null;
    resto = resto.replace(RE_COLOR, (mm, pre, k) => { color = color || k.toLowerCase(); return pre; });
    resto = resto.replace(RE_DIA_ISO, (mm, pre, f) => { dia = dia || (deIso(f) ? f : null); return pre; });
    resto = resto.replace(RE_DIA_PAL, (mm, pre, pal) => { dia = dia || resolverPalabra(pal, hoy || new Date()); return pre; });
    return { sangria, marca, texto: resto.replace(/\s+/g, " ").trim(), color, dia, hecha: marca === "☑", casilla: marca === "☐" || marca === "☑" };
  }
  function armarLinea(t) {
    const marca = t.marca || (t.casilla ? "☐" : "");
    return (t.sangria || "") + (marca ? marca + " " : "") + t.texto + (t.color ? " #" + t.color : "") + (t.dia ? " @" + t.dia : "");
  }
  function ponerColor(l, k, hoy) { const t = leerLinea(l, hoy); t.color = COLOR_K.indexOf(k) > -1 ? k : null; if (!t.marca && !t.texto) return l; return armarLinea(t); }
  function ponerDia(l, f, hoy) { const t = leerLinea(l, hoy); t.dia = f && deIso(f) ? f : null; if (!t.marca && !t.texto) return l; return armarLinea(t); }
  function alternarHecha(l, hoy) { const t = leerLinea(l, hoy); if (!t.casilla) { t.marca = "☐"; t.casilla = true; } t.marca = t.marca === "☑" ? "☐" : "☑"; return armarLinea(t); }

  /* ---------------- tareas de una nota ---------------- */
  /* Tarea = línea con casilla (☐/☑) o con alguna etiqueta. La primera línea con texto es el título y no cuenta. */
  function tareasDeTexto(txt, hoy) {
    const L = String(txt || "").split("\n"), out = [], S = seccionesPorLinea(L); let titulo = L.findIndex((x) => x.trim());
    L.forEach((l, i) => {
      if (i === titulo || !l.trim() || S[i].titulo) return;
      const t = leerLinea(l, hoy);
      if (!t.texto) return;
      if (t.casilla || t.color || t.dia || S[i].sec) out.push(Object.assign(t, { linea: i, grupo: S[i].sec }));
    });
    return out;
  }

  /* ---------------- agrupación ---------------- */
  const porOrden = (a, b) => (a.orden || 0) - (b.orden || 0);
  function agruparPorDia(tareas, hoy) {
    const h = typeof hoy === "string" ? hoy : iso(hoy), r = { atrasadas: [], dias: {}, sinDia: [], masAdelante: [] };
    tareas.slice().sort(porOrden).forEach((t) => {
      if (!t.dia) { r.sinDia.push(t); return; }
      if (t.dia < h && !t.hecha) { r.atrasadas.push(t); return; }
      (r.dias[t.dia] = r.dias[t.dia] || []).push(t);
    });
    return r;
  }
  function agruparPorColor(tareas, hoy) {
    const r = {}; COLOR_K.concat(["_"]).forEach((k) => (r[k] = []));
    tareas.slice().sort(porOrden).forEach((t) => r[t.color || "_"].push(t));
    Object.keys(r).forEach((k) => r[k].sort((a, b) => (a.hecha - b.hecha) || ((a.dia || "9999") < (b.dia || "9999") ? -1 : (a.dia || "9999") > (b.dia || "9999") ? 1 : 0)));
    return r;
  }
  function progreso(tareas) { const t = tareas.length, h = tareas.filter((x) => x.hecha).length; return { total: t, hechas: h, pct: t ? Math.round(h / t * 100) : 0 }; }
  /* Cola de enfoque: primero lo atrasado, luego lo de hoy; sin hechas. Orden estable (predecible). */
  function colaEnfoque(tareas, hoy) {
    const h = typeof hoy === "string" ? hoy : iso(hoy);
    return tareas.filter((t) => !t.hecha && t.casilla && t.dia && t.dia <= h).sort((a, b) => (a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : porOrden(a, b)));
  }

  /* ---------------- captura rápida: “llamar a Ana mañana #rojo” ---------------- */
  function leerRapido(entrada, hoy) {
    let t = String(entrada || ""), dia = null, seccion = null; const partes = [];
    const ms = /^\s*(enviar|imprimir|otros)\s*[:\-–]\s*/i.exec(t); if (ms) { seccion = norm(ms[1]); t = t.slice(ms[0].length); }
    t = " " + t + " ";
    const h = typeof hoy === "string" ? deIso(hoy) : hoy;
    let m;
    if ((m = /\s@(\d{4}-\d{2}-\d{2})(?=\s)/.exec(t)) && deIso(m[1])) { dia = m[1]; t = t.replace(m[0], " "); }
    if (!dia && /\spasado\s(?:manana|mañana)(?=[\s.,;]|$)/i.test(t)) { dia = iso(sumar(h, 2)); t = t.replace(/\spasado\s(?:manana|mañana)/i, " "); }
    if (!dia && /\s(?:manana|mañana)(?=[\s.,;]|$)/i.test(t)) { dia = iso(sumar(h, 1)); t = t.replace(/\s(?:manana|mañana)/i, " "); }
    if (!dia && /\shoy(?=[\s.,;]|$)/i.test(t)) { dia = iso(h); t = t.replace(/\shoy/i, " "); }
    if (!dia && (m = /\sen\s(\d{1,2})\sdias?(?=[\s.,;]|$)/i.exec(norm(t).replace(/^/, " ")))) { dia = iso(sumar(h, +m[1])); t = t.replace(/\sen\s\d{1,2}\sd[ií]as?/i, " "); }
    if (!dia) {
      const re = /\s(?:el\s|este\s|el pr[oó]ximo\s)?(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)(?=[\s.,;]|$)/i;
      if ((m = re.exec(t))) { const i = DIAS_LARGO.findIndex((x) => norm(x) === norm(m[1])); dia = proximoDia(i, h, true); t = t.replace(re, " "); }
    }
    if (!dia && (m = /\s(?:el\s)?d[ií]a\s(\d{1,2})(?=[\s.,;]|$)|\sel\s(\d{1,2})(?=[\s.,;]|$)/i.exec(t))) {
      const n = +(m[1] || m[2]);
      if (n >= 1 && n <= 31) { let d = new Date(h.getFullYear(), h.getMonth(), n, 12); if (d < new Date(h.getFullYear(), h.getMonth(), h.getDate(), 0)) d = new Date(h.getFullYear(), h.getMonth() + 1, n, 12); if (d.getDate() === n) { dia = iso(d); t = t.replace(m[0], " "); } }
    }
    const texto = t.replace(/\s+/g, " ").trim().replace(/\s+(?:para|el|a|de|en)$/i, ""); 
    if (dia) partes.push(diaCorto(dia, iso(h)) + " (" + dia + ")");
    return { texto, dia, seccion, partes };
  }
  function lineaNueva(texto, dia, marca) { return armarLinea({ sangria: "", marca: marca || "•", texto: texto, color: null, dia: dia || null }); }

  return { SECCIONES, seccionDe, seccionesPorLinea, insertarEnSeccion, plantillaPendientes, tieneSecciones, COLORES, COLOR_K, colorDe, DIAS3, DIAS_LARGO, iso, deIso, sumar, hoyIso, difDias, proximoDia, diaCorto, tiraSemana,
    resolverPalabra, normalizarTexto, leerLinea, armarLinea, ponerColor, ponerDia, alternarHecha, tareasDeTexto,
    agruparPorDia, agruparPorColor, progreso, colaEnfoque, leerRapido, lineaNueva, norm };
});
