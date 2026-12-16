// Pruebas con la hoja real del 10 dic 2026: "pendientes" = solo la semana; En revisión no cuenta como por pagar / por producir.
const Motor = require("../asistente-motor.js");
const D = require("./datos-dic10.js");
const q = (t) => { Motor.reset(); return Motor.responder(t, D, { hoy: D.hoy }).html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(); };
let fallos = 0;
const si = (t, re, msg) => { const r = q(t); if (!re.test(r)) { fallos++; console.log("FALLA (debía tener)", msg || re, "←", t, "\n  ", r.slice(0, 400)); } else console.log("ok:", t, "→", msg || re); };
const no = (t, re, msg) => { const r = q(t); if (re.test(r)) { fallos++; console.log("FALLA (no debía tener)", msg || re, "←", t, "\n  ", r.slice(0, 400)); } else console.log("ok:", t, "→ sin", msg || re); };

// pendientes = esta semana (dom 6 – sáb 12) + atrasados
["pendientes", "qué hay pendiente", "proyectos pendientes", "qué toca esta semana", "resumen"].forEach((t) => {
  si(t, /Osyn.*Fit Chips/, "hoy y viernes");
  si(t, /Palomitas Kokoy/, "atrasado");
  no(t, /Rhino Honey|Leybor|El Zausito/, "pedidos de la próxima semana");
  no(t, /Sazónika|Maya Solar|Autopartes/, "En revisión");
});
si("pendientes de la próxima semana", /Rhino Honey.*Leybor.*Zausito/, "próxima semana");
no("pendientes de la próxima semana", /Osyn|Fit Chips/, "esta semana");
si("todo lo pendiente", /en curso/, "panorama completo");

// por pagar: sin En revisión
si("quién falta por pagar", /Palomitas Kokoy/);
no("quién falta por pagar", /Maya Solar|Autopartes|Branddoers|Sazónika|Happy Factory/, "En revisión");
si("quién falta por pagar", /No cuento \d+ en revisión/, "aviso de lo excluido");
si("cuánto nos deben", /Faltan por cobrar \$19,115/, "sin el monto inflado por revisión");
si("quién falta por pagar incluyendo revisión", /Maya Solar/, "si lo pides, sí");
// por producir: sin En revisión
si("qué falta por producir", /Faltan por producir 15 proyectos/);
no("qué falta por producir", /Maya Solar|Sazónika|Varixta/, "En revisión / render");
si("qué falta por producir esta semana", /Faltan por producir 8 proyectos/);
// un cliente en revisión
si("cuánto debe Maya Solar", /no cuenta como por cobrar/);

// anotar
const n = Motor.responder("anota llamar a Corozen mañana", D, { hoy: D.hoy });
if (n.nota !== "llamar a Corozen mañana") { fallos++; console.log("FALLA nota", n); } else console.log("ok: anota");
// estructura de semana
const S = Motor.semana(D, D.hoy, 0);
if (S.atrasados.length !== 1 || S.kpi.semProducir !== 8 || S.kpi.semEnviar !== 3) { fallos++; console.log("FALLA kpi", S.kpi, S.atrasados.length); } else console.log("ok: kpi semana", S.kpi);

// Atrasado = más de 3 días hábiles después (la fecha del Sheets ya cuenta 4 de los 7 oficiales) de la fecha límite; lo de esta semana en el Sheets sigue siendo de esta semana.
{
  const S16 = Motor.semana(D, new Date(2026, 11, 16), 0);
  const nombres = S16.atrasados.map((p) => p.cliente).join(",");
  if (S16.atrasados.length !== 8 || !/Barcena Health/.test(nombres) || /Fit Chips|Rhino Honey/.test(nombres)) { fallos++; console.log("FALLA atrasados 7 hábiles (16 dic)", nombres); } else console.log("ok: atrasados >3 hábiles");
  const lun = S16.dias.reduce((n, d) => n + d.items.length, 0);
  if (!S16.dias.some((d) => d.pasado && d.items.length)) { fallos++; console.log("FALLA: lo vencido esta semana debe quedar en su día"); } else console.log("ok: vencido de esta semana queda en su día", lun);
}
process.exit(fallos ? 1 : 0);
