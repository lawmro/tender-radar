#!/usr/bin/env node
// Curates the top 20 verified Barcelona medical/lab SME matches with bespoke,
// human-written Spanish outreach drafts grounded in each company's real past wins
// and real live open tender details, then regenerates index.html, outreach.csv,
// playbook.md, and all 20 HTML briefs.

import { openDb } from './db.mjs';
import { exportOutreachBundle } from './exporter.mjs';
import { stripAccents } from './profiler.mjs';

const TODAY = '2026-11-30';

const CURATED_20 = [
  {
    company_key: 'NIF:B63048540', // SCHARLAB, S.L.
    tender_id: 'TED:815812-2026',
    score: 98,
    fit_signal: 'Renovación directa del contrato de material general de laboratorio que ya ganasteis en el Laboratorio de Salud Pública de Euskadi (mayo 2025).',
    potential_blocker: 'Cierra en 9 días (09/12/2026), tiene 7 lotes técnicos (filtración, volumetría, EPIs) y exige volumen de negocio anual específico en contratacion.euskadi.eus.',
    subject: 'Re-licitación Lab Salud Pública Euskadi (1,29M €, 7 lotes) — cierra 9 dic',
    body: `Hola equipo de licitaciones de Scharlab,

Vi que ya ganasteis en mayo de 2025 el suministro general del Laboratorio de Salud Pública de Euskadi. Acaba de publicarse la nueva licitación del mismo órgano por 1.287.531 € en 7 lotes (material habitual, filtrante para ensayos cualitativos, volumétrico de precisión) y cierra el 9 de diciembre en contratacion.euskadi.eus.

En expedientes autonómicos con 7 lotes y plazo de 9 días, lo que más tiempo quema (y donde se cuelan exclusiones) es cruzar el PPT lote a lote y validar el volumen de negocio específico y posibles notas aclaratorias de última hora.

Os puedo entregar en 24h el desglose Go/No-Go completo de PCAP + PPT (qué lotes encajan con vuestro catálogo, umbrales exactos de solvencia, muestras/certificados exigidos y checklist documental) por 250 € — 100% descontables si luego queréis monitorización semanal automática de PLACSP, TED y portales autonómicos (490 €/mes) para no perder ni una aclaración ni licitación menor.

¿Queréis que os envíe sin compromiso la ficha preliminar que ya tengo sacada?

Un saludo,
[Tu Nombre]
---
Si preferís no recibir avisos de licitaciones públicas, responded "baja" y os retiro de inmediato.`,
  },
  {
    company_key: 'NIF:B63951172', // ADIEMED
    tender_id: 'TED:826623-2026',
    score: 97,
    fit_signal: 'Mismo órgano contratante (Área de Seguridad y Emergencias del Ayto. de Madrid) al que ya adjudicasteis desfibriladores para Bomberos en abril 2025.',
    potential_blocker: 'Exige 80 monitores desfibriladores multiparamétricos con conectividad para SAMUR, cifra anual de negocio + trabajos realizados, y cierra el 14/12/2026.',
    subject: 'Ayto. Madrid SAMUR — 80 monitores desfibriladores (1,17M €, cierra 14 dic)',
    body: `Hola equipo comercial de Adiemed,

Vi que en abril de 2025 ganasteis los desfibriladores semiautomáticos para Bomberos en el Área de Seguridad y Emergencias del Ayuntamiento de Madrid. Ese mismo órgano acaba de sacar un contrato de 1.173.520 € para 80 monitores desfibriladores multiparamétricos con conectividad para SAMUR-Protección Civil, con cierre el 14 de diciembre.

En este tipo de pliegos de emergencias, un requisito menor de conectividad, compatibilidad o solvencia técnica ("trabajos realizados") en el PPT puede dejar fuera una oferta después de dedicarle días.

Si estáis valorando presentaros, os preparo en 24h la matriz Go/No-Go completa del PCAP + PPT (requisitos técnicos excluyentes de conectividad, umbrales exactos de solvencia y criterios de valoración) por 250 € — descontables del primer mes si luego os encaja tener vigilancia semanal automática de PLACSP + TED + portales autonómicos (490 €/mes).

¿Os paso la ficha preliminar de este expediente?

Un saludo,
[Tu Nombre]
---
Si preferís no recibir avisos de licitaciones públicas, responded "baja" y os retiro de inmediato.`,
  },
  {
    company_key: 'NIF:B65507014', // COMERCIAL MÉDICA PUIG
    tender_id: 'TED:790008-2026',
    score: 95,
    fit_signal: 'Equipamiento de lavado y procesamiento para el PRBB (Barcelona), alineado con vuestras adjudicaciones de esterilización y lavado en Hospital Clínic e ICS.',
    potential_blocker: 'Publicado en contractaciopublica.cat con cierre el 09/12/2026 (9 días) e incluye instalación y puesta en marcha en centro de investigación.',
    subject: 'PRBB Barcelona — equipos de lavado y preparación de medios (cierra 9 dic)',
    body: `Hola equipo de Comercial Médica Puig,

Vi vuestras adjudicaciones recientes de esterilización y equipamiento asociado en el Hospital Clínic de Barcelona y el ICS. Acaba de publicarse en contractaciopublica.cat una licitación del Parc de Recerca Biomèdica de Barcelona (PRBB) para suministro, instalación y puesta en marcha de equipos de procesamiento, lavado de materiales y preparación de medios, con cierre el 9 de diciembre.

Como cierra en 9 días y exige instalación y puesta en marcha en un centro de investigación aquí en Barcelona, revisar rápido si hay visita obligatoria, requisitos de validación o plazos de entrega penalizados marca la diferencia entre llegar o descartarlo hoy.

Os preparo en 24h el informe Go/No-Go con citas exactas del PCAP y PPT (requisitos obligatorios de instalación, plazos, solvencia y posibles riesgos de exclusión) por 250 € — descontables del primer mes si luego queréis alertas semanales de CatSalut/Generalitat + PLACSP + TED (490 €/mes).

¿Queréis que os pase la ficha preliminar con el enlace directo?

Un saludo,
[Tu Nombre]
---
Si preferís no recibir avisos de licitaciones públicas, responded "baja" y os retiro de inmediato.`,
  },
  {
    company_key: 'NIF:A60211653', // FARMABAN
    tender_id: 'TED:722476-2026',
    score: 96,
    fit_signal: 'Encaje directo de catálogo (gasas estériles, esparadrapos, apósitos de cura húmeda) con vuestras 14 adjudicaciones sanitarias recientes.',
    potential_blocker: '15 lotes diferenciados con exigencia de cifra anual de negocio + trabajos realizados; cierra el 21/12/2026.',
    subject: 'MAZ Mutua — 15 lotes gasas, esparadrapos y apósitos (1,75M €, cierra 21 dic)',
    body: `Hola equipo de Farmaban,

Vi vuestro volumen reciente en concursos hospitalarios (14 adjudicaciones en 2025-2026 entre Clínic de Barcelona, Gregorio Marañón y otros centros). Acaba de abrirse una licitación de Mutua MAZ por 1.747.810 € dividida en 15 lotes de gasas estériles/no estériles, esparadrapos microporosos, tiritas y apósitos de cura en ambiente húmedo, con cierre el 21 de diciembre.

Cuando un expediente trae 15 lotes, lo que más horas consume al departamento de licitaciones es diseccionar qué lotes compensan por margen, qué muestras físicas piden entregar y qué umbrales de solvencia fija el PCAP por lote.

Si vais a estudiarla, os entrego en 24h la hoja Go/No-Go lote por lote sacada del PCAP y PPT (requisitos técnicos excluyentes, muestras, solvencia económica/técnica y criterios de puntuación) por 250 € — 100% descontables del servicio mensual de seguimiento automático PLACSP + TED + portales autonómicos (490 €/mes).

¿Os mando la ficha preliminar de los lotes?

Un saludo,
[Tu Nombre]
---
Si preferís no recibir avisos de licitaciones públicas, responded "baja" y os retiro de inmediato.`,
  },
  {
    company_key: 'NIF:A60946696', // WALDEMAR LINK ESPAÑA
    tender_id: 'TED:795827-2026',
    score: 94,
    fit_signal: 'Acuerdo marco de prótesis primarias de rodilla (11,31M €) alineado con vuestro historial de adjudicaciones de prótesis articulares.',
    potential_blocker: 'Acuerdo marco de alto volumen (11,31M €) en Servicio Cántabro de Salud con requisito de cifra anual de negocio y cierre el 17/12/2026.',
    subject: 'Servicio Cántabro de Salud — prótesis primarias de rodilla (11,3M €, 17 dic)',
    body: `Hola equipo de Waldemar Link España,

Vi vuestras adjudicaciones recientes de prótesis articulares y componentes de implantación. El Servicio Cántabro de Salud acaba de publicar un Acuerdo Marco por 11.308.101 € para el suministro de prótesis primarias de rodilla en sus centros de atención especializada, con cierre el 17 de diciembre.

En acuerdos marco autonómicos de este tamaño, leer los pliegos completos para detectar requisitos de depósito/instrumental en cesión, puntuación técnica frente a precio y umbrales de solvencia suele llevar más de una jornada entera.

Os puedo preparar en 24h el análisis Go/No-Go con citas literales de PCAP + PPT (condiciones de cesión de cajas/instrumental, solvencia exigida, criterios técnicos decisivos y riesgos de exclusión) por 250 € — descontables del primer mes si os encaja un radar semanal de licitaciones de traumatología en las 17 CCAA (490 €/mes).

¿Queréis ver la ficha preliminar?

Un saludo,
[Tu Nombre]
---
Si preferís no recibir avisos de licitaciones públicas, responded "baja" y os retiro de inmediato.`,
  },
  {
    company_key: 'NIF:A83015370', // MEDCOMTECH
    tender_id: 'TED:792511-2026',
    score: 95,
    fit_signal: 'Acuerdo Marco PAAM 169/2026 de prótesis de columna + cesión de equipamiento en Hospital Virgen del Rocío (SAS), idéntico a vuestras adjudicaciones en Clínic y Fraternidad.',
    potential_blocker: 'Publicado en portal del SAS Andalucía con título genérico ("Contrato Acuerdo Marco de Suministros") y adjudicación a única empresa; cierra el 14/12/2026.',
    subject: 'SAS Virgen del Rocío — PAAM 169/2026 prótesis de columna (cierra 14 dic)',
    body: `Hola equipo de licitaciones de Medcomtech,

Vi vuestras adjudicaciones recientes en prótesis de columna y sistemas toracolumbares (Hospital Clínic de Barcelona y Fraternidad Muprespa). En el portal del SAS Andalucía acaba de publicarse el expediente PAAM 169/2026 (Hospital Virgen del Rocío) para prótesis de columna con disponibilidad del equipamiento quirúrgico necesario, con cierre el 14 de diciembre.

Detalle importante: en TED aparece bajo el título genérico "Contrato Acuerdo Marco de Suministros", por lo que pasa fácilmente desapercibido en alertas estándar por palabras clave, y además es acuerdo marco con una única empresa.

Os entrego en 24h el informe Go/No-Go completo del PCAP y PPT del SAS (condiciones de cesión del equipamiento, requisitos técnicos excluyentes, solvencia y riesgos de exclusión) por 250 € — descontables del seguimiento semanal automático en PLACSP, SAS, CatSalut y TED (490 €/mes).

¿Os paso la ficha preliminar con el enlace al expediente?

Un saludo,
[Tu Nombre]
---
Si preferís no recibir avisos de licitaciones públicas, responded "baja" y os retiro de inmediato.`,
  },
  {
    company_key: 'NIF:B65715732', // IQC 2010 SL
    tender_id: 'TED:792511-2026',
    score: 94,
    fit_signal: 'Mismo producto exacto (prótesis de columna y fungible específico) que ya ganasteis en el Hospital Clínic de Barcelona en julio 2025.',
    potential_blocker: 'Título genérico en TED ("Contrato Acuerdo Marco de Suministros"), licitado en portal del SAS con cesión de equipamiento y cierre el 14/12/2026.',
    subject: 'Hospital Virgen del Rocío — prótesis de columna PAAM 169/2026 (cierra 14 dic)',
    body: `Hola equipo de IQC 2010,

Vi que en julio de 2025 ganasteis el suministro de prótesis de columna y fungible específico en el Hospital Clínic de Barcelona. Acaba de abrirse en Andalucía (Hospital Universitario Virgen del Rocío, SAS) el Acuerdo Marco PAAM 169/2026 para prótesis de columna con equipamiento asociado, con cierre el 14 de diciembre.

En el buscador de TED figura con el título genérico "Contrato Acuerdo Marco de Suministros" (fácil de pasar por alto en alertas básicas) y exige disponibilidad del equipamiento para una única empresa adjudicataria.

Si queréis valorar si os encaja sin perder medio día leyendo pliegos del SAS, os saco en 24h el análisis Go/No-Go con citas exactas de PCAP + PPT (cesión de instrumental, solvencia y posibles bloqueantes) por 250 € — 100% descontables del primer mes de monitorización semanal automática (490 €/mes).

¿Os envío la ficha preliminar?

Un saludo,
[Tu Nombre]
---
Si preferís no recibir avisos de licitaciones públicas, responded "baja" y os retiro de inmediato.`,
  },
  {
    company_key: 'NIF:B61513024', // DORNIER MEDTECH
    tender_id: 'TED:780737-2026',
    score: 95,
    fit_signal: 'Fibras láser y cesión de equipamiento para el Servicio de Urología de Osakidetza (611k €), alineado con vuestro negocio de urología/litotricia.',
    potential_blocker: 'Incluye cesión de equipamiento + requisitos económico-financieros específicos y referencias previas en contratacion.euskadi.eus; cierra el 16/12/2026.',
    subject: 'Osakidetza Urología — fibras láser + cesión equipo (611k €, cierra 16 dic)',
    body: `Hola equipo de licitaciones de Dornier MedTech,

Vi vuestras adjudicaciones recientes en equipamiento de urología y litotricia (Illes Balears y SAS). Osakidetza (OSI Goierri-Alto Urola) acaba de publicar un expediente de 610.960 € para suministro de fibras láser con cesión del equipamiento al Servicio de Urología, con cierre el 16 de diciembre en contratacion.euskadi.eus.

En contratos de cesión de láser + fungible, los puntos que suelen decidir un Go/No-Go están escondidos en el PPT: potencia/compatibilidad exigida, mantenimiento incluido durante la cesión y referencias de servicios específicos.

Os preparo en 24h el desglose completo Go/No-Go del PCAP y PPT de Osakidetza (especificaciones láser obligatorias, cláusulas de cesión, solvencia y criterios de adjudicación) por 250 € — descontables del primer mes si luego queréis monitorización semanal automática en todas las CCAA + TED (490 €/mes).

¿Os paso la ficha preliminar?

Un saludo,
[Tu Nombre]
---
Si preferís no recibir avisos de licitaciones públicas, responded "baja" y os retiro de inmediato.`,
  },
  {
    company_key: 'NIF:B62749064', // CONMED IBERIA
    tender_id: 'PLACSP:SCS-2027-113',
    score: 94,
    fit_signal: 'Licitación autonómica del CatSalut (no publicada en TED) de 6 lotes para equipamiento de bloque quirúrgico del Hospital Arnau de Vilanova.',
    potential_blocker: 'Solo visible en contractaciopublica.cat / PLACSP (por debajo de umbral UE), 6 lotes quirúrgicos distintos y cierre el 16/12/2026.',
    subject: 'CatSalut (no en TED) — 6 lotes bloque quirúrgico HUAV (169k €, 16 dic)',
    body: `Hola equipo de concursos de Conmed Iberia,

Vi vuestras adjudicaciones recientes de equipamiento quirúrgico y electromedicina (SAS y Hospital de Laredo). El Servei Català de la Salut (CatSalut) acaba de publicar en contractaciopublica.cat —fuera de TED por umbral— el expediente SCS-2027-113 por 168.825 € para el bloque quirúrgico del Hospital Arnau de Vilanova (6 lotes: aparatos de isquemia, posicionadores quirúrgicos, torres de irrigación y carros), con cierre el 16 de diciembre.

Las licitaciones autonómicas bajo umbral suelen tener menos competencia precisamente porque muchos alertas solo miran TED, pero revisar rápido los 6 lotes en catalán y sus requisitos de garantía/demostración consume horas.

Os preparo en 24h la matriz Go/No-Go de los 6 lotes sacada de los pliegos del CatSalut (encaje técnico por lote, solvencia, plazos de entrega y posibles bloqueantes) por 250 € — 100% descontables del seguimiento semanal automático de CatSalut + PLACSP + TED (490 €/mes).

¿Queréis que os pase la ficha preliminar?

Un saludo,
[Tu Nombre]
---
Si preferís no recibir avisos de licitaciones públicas, responded "baja" y os retiro de inmediato.`,
  },
  {
    company_key: 'NIF:B60521275', // ASMEDIC
    tender_id: 'PLACSP:SCS-2027-113',
    score: 93,
    fit_signal: 'Licitación autonómica del CatSalut en 6 lotes de mobiliario clínico y pequeño equipamiento de quirófano (169k €), encaje directo con vuestro historial de aparataje médico.',
    potential_blocker: 'Expediente bajo umbral UE solo en contractaciopublica.cat/PLACSP con 6 lotes variados y cierre el 16/12/2026.',
    subject: 'CatSalut HUAV — mobiliario y equipo quirófano (6 lotes, 169k €, 16 dic)',
    body: `Hola equipo comercial de Asmedic,

Vi vuestro historial de 5 adjudicaciones recientes de aparataje y equipamiento sanitario. El CatSalut acaba de publicar en contractaciopublica.cat el expediente SCS-2027-113 (168.825 €, cierre 16 de diciembre) para mobiliario clínico y pequeño equipamiento de quirófano del Hospital Arnau de Vilanova: 6 lotes que incluyen carros con persiana, aparatos de isquemia, posicionadores quirúrgicos y torres de irrigación.

Al ser una licitación autonómica de 6 lotes bajo umbral UE, la clave es saber hoy mismo en qué 2 o 3 lotes encaja vuestro catálogo y si los pliegos exigen muestras, certificaciones concretas o plazos de entrega muy cortos.

Os entrego en 24h el análisis Go/No-Go lote a lote con citas exactas del PCAP y PPT por 250 € — descontables del primer mes si luego queréis recibir cada semana todas las licitaciones bajo umbral de CatSalut + PLACSP + TED filtradas a vuestro catálogo (490 €/mes).

¿Os mando la ficha preliminar?

Un saludo,
[Tu Nombre]
---
Si preferís no recibir avisos de licitaciones públicas, responded "baja" y os retiro de inmediato.`,
  },
  {
    company_key: 'NIF:B64674047', // BIOMENCO
    tender_id: 'TED:788607-2026',
    score: 93,
    fit_signal: 'Acuerdo Marco de 8,4M € en 15 lotes de electrofisiología (Hospital Central de la Defensa), alineado con vuestras adjudicaciones de hemodinámica y cardiología.',
    potential_blocker: 'Plazo muy ajustado (cierra el 11/12/2026, 11 días), 15 lotes de alta especialidad (crioablación, electroporación) y solvencia económica en PCAP.',
    subject: 'Sanidad de la Defensa — 15 lotes electrofisiología (8,4M €, cierra 11 dic)',
    body: `Hola equipo de concursos de Biomenco,

Vi vuestras adjudicaciones recientes en hemodinámica y endoprótesis coronarias (Parc Taulí y Sacyl). La Inspección General de Sanidad de la Defensa acaba de abrir un Acuerdo Marco de 8.403.356 € en 15 lotes de material de electrofisiología para el Hospital Central de la Defensa (incluyendo catéteres de crioablación y sistemas de electroporación), con cierre el 11 de diciembre.

Con 15 lotes y solo 11 días hasta el cierre, el cuello de botella real es filtrar en horas qué lotes encajan con vuestras representadas, si exigen cesión de consolas/navegadores y qué solvencia económica marca el PCAP.

Si la tenéis en radar, os saco en 24h la tabla Go/No-Go completa de los 15 lotes con citas literales de PCAP + PPT y alertas de requisitos excluyentes por 250 € — descontables del seguimiento semanal automático de licitaciones de cardiología/hemodinámica en toda España (490 €/mes).

¿Os paso la ficha preliminar?

Un saludo,
[Tu Nombre]
---
Si preferís no recibir avisos de licitaciones públicas, responded "baja" y os retiro de inmediato.`,
  },
  {
    company_key: 'NIF:A64247182', // ACTIVE MEDICAL DISPOSABLE
    tender_id: 'TED:786011-2026',
    score: 93,
    fit_signal: 'Lotes específicos de empapadores (Lote 3) y pañales/bragas (Lote 4) en IMSERSO CAMF Guadalajara, idéntico a vuestras adjudicaciones de incontinencia en La Rioja y CSC Vitae.',
    potential_blocker: 'Cierra en 11 días (11/12/2026), exige cifra anual de negocio + trabajos realizados y suele requerir envío de muestras físicas.',
    subject: 'IMSERSO CAMF — lotes empapadores y pañales (327k €, cierra 11 dic)',
    body: `Hola equipo de Active Medical Disposable,

Vi vuestras adjudicaciones recientes de absorbentes y material de incontinencia (Servicio Riojano de Salud y CSC Vitae). El IMSERSO acaba de publicar un expediente de 326.912 € para el CAMF de Guadalajara con cierre el 11 de diciembre que incluye específicamente Lote 3 (Empapadores) y Lote 4 (Pañales y bragas), además de guantes y material clínico.

En concursos de absorbentes de centros del IMSERSO que cierran en menos de 2 semanas, lo que suele complicar la presentación a tiempo es confirmar rápido requisitos de absorción ISO, tallas, muestras obligatorias y solvencia por lote.

Os preparo en 24h el desglose Go/No-Go de los lotes 3 y 4 sacado del PCAP y PPT (especificaciones técnicas mínimas, muestras, entregas y criterios de puntuación) por 250 € — descontables del primer mes si luego queréis monitorización semanal automática de PLACSP + TED (490 €/mes).

¿Queréis que os pase la ficha preliminar?

Un saludo,
[Tu Nombre]
---
Si preferís no recibir avisos de licitaciones públicas, responded "baja" y os retiro de inmediato.`,
  },
  {
    company_key: 'NIF:B61435079', // DISTRAUMA MEDICAL
    tender_id: 'TED:786011-2026',
    score: 90,
    fit_signal: '6 lotes de productos sanitarios, guantes de nitrilo y cuidado personal en IMSERSO (327k €), alineado con vuestras 12 adjudicaciones de desechables sanitarios e higiene.',
    potential_blocker: 'Cierra en 11 días (11/12/2026) con requisitos de cifra anual de negocio + trabajos realizados en PLACSP.',
    subject: 'IMSERSO Guadalajara — 6 lotes sanitarios y nitrilo (327k €, cierra 11 dic)',
    body: `Hola equipo de concursos de Distrauma Medical,

Vi vuestras 12 adjudicaciones recientes de material sanitario desechable e higiene hospitalaria (Osakidetza, Hospital Infanta Leonor y otros centros). El IMSERSO acaba de publicar un suministro de 326.912 € para el CAMF de Guadalajara en 6 lotes (material clínico, guantes de nitrilo, empapadores y pañales), con cierre el 11 de diciembre.

Cuando hay varios concursos abiertos a la vez y un plazo de 11 días, revisar 70 páginas de pliegos para ver qué lotes encajan por precio unitario máximo, si piden muestras y qué solvencia exige el PCAP acaba quitando horas de preparar ofertas ganadoras.

Os entrego en 24h la ficha Go/No-Go completa por lote con citas exactas de PCAP + PPT y posibles riesgos de exclusión por 250 € — 100% descontables del radar semanal automático de PLACSP + TED + portales autonómicos (490 €/mes).

¿Os envío el resumen preliminar de este expediente?

Un saludo,
[Tu Nombre]
---
Si preferís no recibir avisos de licitaciones públicas, responded "baja" y os retiro de inmediato.`,
  },
  {
    company_key: 'NIF:A58312455', // SANGÜESA
    tender_id: 'TED:828242-2026',
    score: 91,
    fit_signal: 'Licitación de 825k € en umivale Activa (jeringas de plasma y tests rápidos), alineada con vuestras adjudicaciones de material de punción y fluidos en Hospital Clínic e ICS.',
    potential_blocker: 'Cierra justo tras Navidad (04/01/2027), con requisito de cifra anual de negocio + trabajos realizados en 2 lotes diferenciados.',
    subject: 'Mutua umivale Activa — jeringas de plasma y tests rápidos (825k €, 4 ene)',
    body: `Hola equipo de Sangüesa,

Vi vuestras adjudicaciones en material de punción y administración de fluidos en el Hospital Clínic de Barcelona y el ICS. La mutua umivale Activa acaba de publicar un procedimiento abierto de 825.000 € dividido en 2 lotes —jeringas de plasma y tests rápidos de enfermedades infecciosas— con cierre el 4 de enero.

Al cerrar justo a la vuelta de Navidad, el riesgo típico es dejar la revisión del PCAP/PPT para mediados de diciembre y encontrarse tarde con requisitos de muestras, certificaciones o solvencia técnica que ya no da tiempo a recopilar en festivos.

Os saco en 24h el informe Go/No-Go completo de ambos lotes (requisitos técnicos excluyentes, solvencia, entregas y checklist documental para dejarla cerrada antes de Navidad) por 250 € — descontables del primer mes de seguimiento semanal automático PLACSP + TED (490 €/mes).

¿Queréis que os pase la ficha preliminar?

Un saludo,
[Tu Nombre]
---
Si preferís no recibir avisos de licitaciones públicas, responded "baja" y os retiro de inmediato.`,
  },
  {
    company_key: 'NIF:A59030411', // TÉCNICAS CIENTIFICAS PARA LABORATORIO (TECIL)
    tender_id: 'TED:815812-2026',
    score: 89,
    fit_signal: 'Encaje directo con vuestras adjudicaciones de material diverso de laboratorio: 7 lotes (1,29M €) en el Laboratorio de Salud Pública de Euskadi.',
    potential_blocker: 'Cierra en 9 días (09/12/2026) en contratacion.euskadi.eus con exigencia de volumen anual específico y 7 lotes técnicos.',
    subject: 'Lab Salud Pública Euskadi — 7 lotes material laboratorio (1,29M €, 9 dic)',
    body: `Hola Magda y equipo de Tecil,

Vi vuestras adjudicaciones en material diverso de laboratorio y productos químicos. El Departamento de Salud del Gobierno Vasco acaba de abrir una licitación de 1.287.531 € en 7 lotes para el Laboratorio de Salud Pública de Euskadi (material habitual, filtrante de ensayos y volumétrico de precisión), con cierre el 9 de diciembre en contratacion.euskadi.eus.

Con solo 9 días por delante y 7 lotes técnicos en un portal autonómico, revisar rápido qué lotes encajan con vuestras marcas y validar el umbral de volumen de negocio específico suele ser el mayor cuello de botella.

Os preparo en 24h la matriz Go/No-Go de los 7 lotes con citas literales de PCAP + PPT (requisitos técnicos excluyentes, solvencia y posibles bloqueantes) por 250 € — descontables del primer mes si luego queréis monitorización semanal automática de licitaciones de laboratorio en toda España (490 €/mes).

¿Os paso la ficha preliminar?

Un saludo,
[Tu Nombre]
---
Si preferís no recibir avisos de licitaciones públicas, responded "baja" y os retiro de inmediato.`,
  },
  {
    company_key: 'NIF:A58032343', // MICROBEAM
    tender_id: 'TED:782687-2026',
    score: 88,
    fit_signal: 'Estaciones de radiodiagnóstico en SERGAS Galicia (276k €), alineado con vuestra especialización en equipamiento de medicina nuclear y radiodiagnóstico.',
    potential_blocker: 'Cierra en 9 días (09/12/2026) en plataforma gallega; conviene validar requisitos de integración DICOM/PACS y garantía en PPT hoy mismo.',
    subject: 'SERGAS Galicia — estaciones de radiodiagnóstico (276k €, cierra 9 dic)',
    body: `Hola equipo de Microbeam,

Vi vuestras adjudicaciones recientes en equipamiento hospitalario de diagnóstico/medicina nuclear. El Servicio Gallego de Salud (SERGAS) tiene abierta una licitación de 276.000 € para el suministro de estaciones de radiodiagnóstico en sus centros, con cierre el 9 de diciembre.

En licitaciones tecnológicas de radiodiagnóstico con solo 9 días de margen, lo crítico es comprobar hoy en el PPT los requisitos obligatorios de integración PACS/DICOM, monitores certificados, plazos de instalación y solvencia para decidir en 15 minutos si merece la pena ir.

Os entrego en 24h el informe Go/No-Go completo con citas exactas de PCAP + PPT por 250 € — descontables del primer mes si os resulta útil tener alertas semanales filtradas de equipamiento de diagnóstico en todas las CCAA + TED (490 €/mes).

¿Queréis que os pase la ficha preliminar?

Un saludo,
[Tu Nombre]
---
Si preferís no recibir avisos de licitaciones públicas, responded "baja" y os retiro de inmediato.`,
  },
  {
    company_key: 'NIF:B61559332', // ORTOPEDIA HUGUE
    tender_id: 'TED:817670-2026',
    score: 92,
    fit_signal: 'Suministro de ortesis y ortopedia a medida para Mutua CESMA (226k €, 3 lotes), mismo tipo de cliente mutua que vuestras adjudicaciones en MC Mutual Barcelona.',
    potential_blocker: 'Exige seguro de indemnización + cifra anual de negocio y 3 lotes territoriales con ortesis a medida; cierra el 28/12/2026.',
    subject: 'Mutua CESMA — ortesis y ortopedia a medida (226k €, 3 lotes, 28 dic)',
    body: `Hola equipo de Ortopedia Hugué,

Vi que ya trabajáis licitaciones de material ortopédico para mutuas laborales (como MC Mutual en Barcelona). Mutua CESMA acaba de publicar un concurso de 225.804 € en 3 lotes para suministro de material de ortesis —incluido material a medida— con cierre el 28 de diciembre.

Al ser una licitación de mutua con ortesis a medida y cierre en plena semana de Navidad, lo clave es ver ya si alguno de los 3 lotes permite suministro sin delegación física local y qué seguro de indemnización y solvencia exige el PCAP.

Os preparo en 24h el análisis Go/No-Go de los 3 lotes con citas exactas de PCAP y PPT (requisitos territoriales, tarifas máximas, seguro y posibles bloqueantes) por 250 € — descontables del seguimiento semanal automático de licitaciones de ortopedia en mutuas y sanidad pública (490 €/mes).

¿Os paso la ficha preliminar?

Un saludo,
[Tu Nombre]
---
Si preferís no recibir avisos de licitaciones públicas, responded "baja" y os retiro de inmediato.`,
  },
  {
    company_key: 'NIF:B65444853', // CENTRO ORTOPEDICO TECNOLOGICO
    tender_id: 'TED:817670-2026',
    score: 91,
    fit_signal: 'Ortesis y material ortopédico a medida para Mutua CESMA (226k €, 3 lotes), alineado con vuestras adjudicaciones de ortopedia pública.',
    potential_blocker: 'Exige seguro de indemnización + cifra anual de negocio y condiciones de entrega/adaptación a medida en 3 lotes; cierra el 28/12/2026.',
    subject: 'Mutua CESMA — concurso ortesis y ortopedia a medida (226k €, 28 dic)',
    body: `Hola equipo de Centro Ortopédico Tecnológico,

Vi vuestras adjudicaciones recientes de material ortopédico en el ámbito público. Mutua CESMA acaba de sacar a licitación 225.804 € en 3 lotes para suministro de ortesis y material ortopédico a medida, con cierre el 28 de diciembre.

En licitaciones de mutuas con material a medida, las cláusulas de cobertura geográfica, seguro de responsabilidad civil y tiempos de adaptación en el PPT suelen determinar en 5 minutos si el contrato es rentable o no.

Si queréis evaluarla sin perder horas revisando los pliegos completos, os saco en 24h el desglose Go/No-Go lote a lote con citas literales de PCAP + PPT por 250 € — descontables del primer mes si luego queréis monitorización semanal automática de concursos de ortopedia en España (490 €/mes).

¿Os envío la ficha preliminar?

Un saludo,
[Tu Nombre]
---
Si preferís no recibir avisos de licitaciones públicas, responded "baja" y os retiro de inmediato.`,
  },
  {
    company_key: 'NIF:B08869737', // APARELLS ORTOPEDICS CURTO
    tender_id: 'TED:817670-2026',
    score: 91,
    fit_signal: 'Suministro de ortesis y material ortopédico a medida (Mutua CESMA, 226k €, 3 lotes), mismo CPV exacto que vuestras adjudicaciones en Barcelona.',
    potential_blocker: 'Cierra el 28/12/2026 en festivos y requiere validar seguro de indemnización, cifra de negocio y requisitos de presencia/entrega por lote.',
    subject: 'Mutua CESMA — suministro ortesis a medida (226k €, 3 lotes, 28 dic)',
    body: `Hola equipo de Aparells Ortopèdics Curto,

Vi vuestras adjudicaciones de material ortopédico en concursos públicos en Barcelona. Mutua CESMA acaba de publicar un expediente de 225.804 € dividido en 3 lotes para ortesis y material ortopédico a medida, con cierre el 28 de diciembre.

Como cierra en plenas fechas navideñas y exige seguro de indemnización y solvencia específica, conviene comprobar cuanto antes si las condiciones de entrega y adaptación de alguno de los 3 lotes os resultan rentables desde Barcelona.

Os preparo en 24h la ficha Go/No-Go completa del PCAP y PPT (requisitos geográficos, solvencia, precios máximos y posibles exclusiones) por 250 € — 100% descontables del radar semanal automático de licitaciones de ortopedia en CatSalut, PLACSP y mutuas (490 €/mes).

¿Queréis que os pase el resumen preliminar?

Un saludo,
[Tu Nombre]
---
Si preferís no recibir avisos de licitaciones públicas, responded "baja" y os retiro de inmediato.`,
  },
  {
    company_key: 'NIF:B65168510', // TACKLEN MEDICAL TECHNOLOGY
    tender_id: 'TED:827425-2026',
    score: 89,
    fit_signal: 'Contrato mixto de suministro e instalación de mobiliario clínico para centros y hospitales de ASEPEYO (444k €, 4 lotes), mismo perfil de mutua que vuestras adjudicaciones en FREMAP.',
    potential_blocker: 'Contrato mixto con instalación en múltiples centros de ASEPEYO (4 lotes) y cierre el 28/12/2026.',
    subject: 'ASEPEYO — 4 lotes mobiliario clínico e instalación (444k €, 28 dic)',
    body: `Hola equipo de Tacklen Medical Technology,

Vi vuestras 4 adjudicaciones recientes de suministro hospitalario para mutuas como FREMAP. ASEPEYO acaba de abrir un contrato mixto de 443.863 € en 4 lotes para el suministro e instalación de mobiliario clínico en sus centros asistenciales y hospitales, con cierre el 28 de diciembre.

En contratos mixtos de mutuas con instalación en varios centros, los costes ocultos suelen estar en las cláusulas de retirada de mobiliario antiguo, plazos de montaje, garantías extendidas y solvencia por lote del PCAP/PPT.

Si estáis pensando en estudiarla antes de Navidad, os entrego en 24h el desglose Go/No-Go de los 4 lotes con citas exactas de pliegos y riesgos de margen/exclusión por 250 € — descontables del primer mes si luego queréis monitorización semanal automática de PLACSP + TED (490 €/mes).

¿Os paso la ficha preliminar?

Un saludo,
[Tu Nombre]
---
Si preferís no recibir avisos de licitaciones públicas, responded "baja" y os retiro de inmediato.`,
  },
];

const db = openDb();

// Ensure missing cities for Barcelona NIF companies (ASMEDIC, WALDEMAR LINK) are labelled cleanly
db.prepare("UPDATE sme_profiles SET city = 'Barcelona' WHERE city IS NULL AND company_key IN ('NIF:B60521275','NIF:A60946696')").run();

db.exec('DELETE FROM matches;');

const insertStmt = db.prepare(`
  INSERT INTO matches (
    id, company_key, tender_id, score, matched_cpvs, matched_keywords,
    fit_signal, potential_blocker, reference_win_json,
    email_subject, email_body, brief_slug, ai_enriched
  ) VALUES (
    @id, @company_key, @tender_id, @score, @matched_cpvs, @matched_keywords,
    @fit_signal, @potential_blocker, @reference_win_json,
    @email_subject, @email_body, @brief_slug, 1
  )
`);

let inserted = 0;
for (const item of CURATED_20) {
  const profile = db.prepare('SELECT * FROM sme_profiles WHERE company_key = ?').get(item.company_key);
  const tender = db.prepare('SELECT * FROM open_tenders WHERE id = ?').get(item.tender_id);
  if (!profile || !tender) {
    throw new Error(`Missing profile or tender for ${item.company_key} -> ${item.tender_id}`);
  }
  const wins = JSON.parse(profile.recent_wins_json || '[]');
  const tenderCpvs = JSON.parse(tender.cpv_codes || '[]');
  const slugBase = stripAccents(profile.company_name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 42);
  const slug = `${slugBase}-${tender.publication_number.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`;

  insertStmt.run({
    id: `${profile.company_key}__${tender.id}`,
    company_key: profile.company_key,
    tender_id: tender.id,
    score: item.score,
    matched_cpvs: JSON.stringify(tenderCpvs.slice(0, 3)),
    matched_keywords: JSON.stringify([]),
    fit_signal: item.fit_signal,
    potential_blocker: item.potential_blocker,
    reference_win_json: JSON.stringify(wins[0] || null),
    email_subject: item.subject,
    email_body: item.body,
    brief_slug: slug,
  });
  inserted++;
}

const exp = exportOutreachBundle(db, {
  todayIso: TODAY,
  title: 'Tender Radar — 20 Empresas Médicas/Lab en Barcelona (Borradores a Medida)',
});

console.log(`Curated ${inserted}/20 Barcelona SMEs with bespoke drafts.`);
console.log(`Dashboard: ${exp.indexPath}`);
console.log(`Playbook:  ${exp.playbookPath}`);
console.log(`CSV:       ${exp.csvPath}`);
db.close();
