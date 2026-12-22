const H = require("../asistente-herramientas.js");
const core = require("../joart-core.js");
let fallos = 0;
const eq = (n, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) { fallos++; console.log("FALLA:", n, "\n  obtuve:", JSON.stringify(a), "\n  esperaba:", JSON.stringify(b)); } else console.log("ok:", n); };

// Persona moral (texto como lo extrae un lector de PDF de la CSF)
const moral = `CONSTANCIA DE SITUACIÓN FISCAL Registro Federal de Contribuyentes ALFA BETA COMERCIAL SA DE CV
Datos de Identificación del Contribuyente: RFC: ABC120304XY9 Denominación/Razón Social: ALFA BETA COMERCIAL Régimen Capital: SOCIEDAD ANÓNIMA DE CAPITAL VARIABLE Nombre Comercial: ALFA BETA Fecha inicio de operaciones: 04 de marzo de 2012 Estatus en el padrón: ACTIVO
Datos del domicilio registrado Código Postal: 06600 Tipo de Vialidad: CALLE (CALLE) Nombre de Vialidad: ROMA
Actividades Económicas: Orden Actividad Económica Porcentaje Fecha Inicio 1 Comercio al por menor de artículos de papelería 100 04/03/2012
Regímenes: Régimen Fecha Inicio Fecha Fin Régimen General de Ley Personas Morales 04/03/2012
Obligaciones: Descripción de la Obligación Declaración y pago provisional mensual de ISR`;
let r = H.parsearCSF(moral);
eq("moral rfc", r.rfc, "ABC120304XY9");
eq("moral razón", r.razonSocial, "ALFA BETA COMERCIAL");
eq("moral cp", r.cp, "06600");
eq("moral régimen", r.regimen, { clave: "601", nombre: "General de Ley Personas Morales" });
eq("moral nombre comercial", r.nombreComercial, "ALFA BETA");
eq("moral tipo", r.tipoPersona, "moral");

// Persona física RESICO
const fisica = `Cédula de Identificación Fiscal RFC: MEGJ900515AB1 CURP: MEGJ900515HDFNRR09 Nombre (s): JORGE ALEJANDRO Primer Apellido: MENDOZA Segundo Apellido: GAMA Fecha inicio de operaciones: 01 de enero de 2020 Estatus en el padrón: ACTIVO Fecha de último cambio de estado: 01 de enero de 2020 Nombre Comercial:
Datos del domicilio registrado Código Postal: 03100 Tipo de Vialidad: AVENIDA
Regímenes: Régimen Fecha Inicio Fecha Fin Régimen Simplificado de Confianza 01/01/2022 Régimen de Sueldos y Salarios e Ingresos Asimilados a Salarios 01/01/2020 Obligaciones: Descripción`;
r = H.parsearCSF(fisica);
eq("física rfc", r.rfc, "MEGJ900515AB1");
eq("física razón", r.razonSocial, "JORGE ALEJANDRO MENDOZA GAMA");
eq("física cp", r.cp, "03100");
eq("física régimen primero", r.regimen.clave, "626");
eq("física varios", r.variosRegimenes, true);
eq("física tipo", r.tipoPersona, "física");
eq("vacío", H.parsearCSF("").faltan.length, 4);

// IVA
eq("iva 1160", H.desglosarIVA("1,160"), { total: 1160, subtotal: 1000, iva: 160, tasa: 0.16 });
eq("iva 1540", H.desglosarIVA(1540).subtotal, 1327.58621);
eq("iva suma", (() => { const x = H.desglosarIVA(3333.33); return Math.round((x.subtotal + x.iva) * 100) / 100; })(), 3333.33);
const f = H.datosFactura(H.parsearCSF(moral), "a@b.com", 1160, "10 Display box");
eq("factura texto", f.texto.split("\n").slice(3), ["Régimen fiscal: 601 General de Ley Personas Morales", "Correo: a@b.com", "Concepto: 10 Display box", "Subtotal: 1000.00000", "IVA 16%: 160.00", "Total: 1160.00"]);

eq("iva 1901", H.desglosarIVA(1901), { total: 1901, subtotal: 1638.7931, iva: 262.21, tasa: 0.16 });
eq("partir impar", H.partirPago("3,801"), { total: 3801, anticipo: 1901, saldo: 1900 });
eq("partir centavos", H.partirPago(1234.57), { total: 1234.57, anticipo: 617, saldo: 617.57 });
eq("partir vacío", H.partirPago(""), null);
eq("factura anticipo", H.datosFactura(null, "", 2320, "", "anticipo").iva, { total: 1160, subtotal: 1000, iva: 160, tasa: 0.16 });
eq("factura saldo", H.datosFactura(null, "", 3801, "", "saldo").iva.total, 1900);

// Paquete
let pq = H.datosPaquete({ cliente: "Osyn", contacto: "Ana López 55 1234 5678", direccion: "Calle Roma 12, Col. Roma Norte\nCDMX 06700", paquetes: [{ alto: 30, ancho: 20, largo: 10 }, { alto: 15, ancho: 15, largo: 15 }], contenido: "7 pzs Display con separadores", folio: "JD-ABCDE" });
eq("paquete tel", pq.campos.find((c) => c[0] === "Teléfono")[1], "5512345678");
eq("paquete nombre", pq.campos[0][1], "Ana López");
eq("paquete cp", pq.campos.find((c) => c[0] === "CP")[1], "06700");
eq("paquete medidas", pq.campos.find((c) => c[0].startsWith("Medidas"))[1], "Paquete 1: 30 × 20 × 10 cm · Paquete 2: 15 × 15 × 15 cm");
eq("paquete sin peso", pq.campos.some((c) => c[0] === "Peso"), false);
eq("tel +52", H.telefonoDe("+52 (55) 9876-5432"), "5598765432");

// Prompt de render
eq("prompt catálogo", H.promptRender({ cliente: "Fit Chips", tipo: "Display box" }, { core }), "Haz un diseño gráfico en el exhibidor Display box (50 x 42 x 31.5 cm) para la marca Fit Chips, que sea atractivo, original, creativo y al mismo tiempo encaje con la identidad gráfica y de branding de la marca.");
eq("prompt personalizado", H.promptRender({ cliente: "Osyn", tipo: "Personalizado (28.5 x 34.5 x 19 cm, 1 nivel)" }).slice(0, 110), "Haz un diseño gráfico en el exhibidor personalizado de 28.5 x 34.5 x 19 cm (1 nivel) para la marca Osyn, que sea at".slice(0, 110));
console.log(fallos ? "FALLAS: " + fallos : "todo ok");

// ---- chat ----
const Motor = require("../asistente-motor.js");
const D = require("./datos-dic10.js");
D.registrados = 61;
const q = (t) => { Motor.reset(); return Motor.responder(t, D, { hoy: D.hoy, core, herr: H }).html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(); };
let f2 = 0;
const espera = (t, re) => { const r = q(t); if (!re.test(r)) { f2++; console.log("FALLA:", t, "\n  ->", r.slice(0, 200)); } else console.log("ok:", t); };
espera("en qué número de cliente vamos", /clientes distintos.*#\d+.*61 folios/);
espera("estadísticas", /Ticket promedio.*Mejores clientes/);
espera("lista de precios", /Precios de catálogo.*Mini Display/);
espera("cuánto cuesta el floor stand de 3 niveles", /Floor stand — 3 niveles.*por cantidad/);
espera("cotiza 10 floor stand 4 niveles 4mm", /\$14,000/);
espera("prompt de render de Osyn", /Haz un diseño gráfico.*personalizado de 28.5.*Osyn/);
espera("folio de Osyn", /Osyn.*folio/);
espera("qué datos faltan", /Datos que faltan/);
if (f2) console.log("FALLAS chat: " + f2);
