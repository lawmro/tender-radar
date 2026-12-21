// Exports outreach-ready CSV, interactive per-lead review/mailto dashboard (index.html),
// standalone Spanish Go/No-Go HTML briefs, and a complete Markdown sales & delivery playbook.
import fs from 'node:fs';
import path from 'node:path';
import { daysUntil, formatEur } from './matcher.mjs';

export function csvEscape(val) {
  const s = val == null ? '' : String(val);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function htmlEscape(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanTitle(raw) {
  return String(raw || '')
    .replace(/^España\s*[–-]\s*[^–-]+\s*[–-]\s*/i, '')
    .trim();
}

function renderBriefHtml(row, todayIso) {
  const daysLeft = daysUntil(row.deadline_date, todayIso);
  const cpvs = JSON.parse(row.matched_cpvs || '[]');
  const lots = JSON.parse(row.lots_json || '[]');
  const selection = JSON.parse(row.selection_criteria || '[]');
  const awardCrit = JSON.parse(row.award_criteria || '[]');
  const refWin = JSON.parse(row.reference_win_json || 'null');
  const officialUrl = row.document_url || row.notice_url;

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Ficha Go/No-Go — ${htmlEscape(row.company_name)}</title>
  <style>
    :root { --bg:#0b1020; --card:#121933; --border:#243056; --text:#e8eefc; --muted:#97a6cc; --accent:#38bdf8; --warn:#f59e0b; --ok:#22c55e; }
    * { box-sizing: border-box; }
    body { margin:0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background:var(--bg); color:var(--text); line-height:1.55; padding:28px 16px; }
    .wrap { max-width: 820px; margin: 0 auto; }
    .badge { display:inline-block; padding:4px 10px; border-radius:999px; font-size:12px; font-weight:600; background:rgba(56,189,248,.15); color:var(--accent); border:1px solid rgba(56,189,248,.35); margin-right:6px; }
    .badge.warn { background:rgba(245,158,11,.15); color:var(--warn); border-color:rgba(245,158,11,.35); }
    h1 { font-size:24px; margin:12px 0 6px; line-height:1.25; }
    h2 { font-size:15px; text-transform:uppercase; letter-spacing:.06em; color:var(--muted); margin:0 0 10px; }
    .sub { color:var(--muted); font-size:14px; margin-bottom:22px; }
    .card { background:var(--card); border:1px solid var(--border); border-radius:12px; padding:18px 20px; margin-bottom:16px; }
    .grid { display:grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap:12px; }
    .metric { background:rgba(255,255,255,.03); border:1px solid var(--border); border-radius:8px; padding:12px; }
    .metric .k { font-size:11px; text-transform:uppercase; color:var(--muted); }
    .metric .v { font-size:18px; font-weight:700; margin-top:4px; }
    .callout { border-left:3px solid var(--ok); padding:10px 14px; background:rgba(34,197,94,.08); border-radius:0 8px 8px 0; margin-bottom:12px; }
    .callout.warn { border-left-color: var(--warn); background:rgba(245,158,11,.08); }
    ul { margin:6px 0 0 18px; padding:0; }
    li { margin-bottom:6px; }
    a { color:var(--accent); text-decoration:none; }
    a:hover { text-decoration:underline; }
    pre { white-space:pre-wrap; font-family:inherit; background:rgba(255,255,255,.03); border:1px solid var(--border); border-radius:8px; padding:14px; font-size:13.5px; color:#d7e2ff; }
    .cta { text-align:center; padding:20px; background:linear-gradient(135deg, rgba(56,189,248,.14), rgba(34,197,94,.12)); border:1px solid rgba(56,189,248,.35); border-radius:12px; }
  </style>
</head>
<body>
  <div class="wrap">
    <span class="badge">Ficha Preliminar Go/No-Go · ${htmlEscape(row.tender_source)}</span>
    <span class="badge warn">Cierra en ${daysLeft} días (${htmlEscape(row.deadline_date)})</span>
    <h1>${htmlEscape(cleanTitle(row.tender_title))}</h1>
    <div class="sub">Preparada para <strong>${htmlEscape(row.company_name)}</strong>${row.nif ? ` (NIF ${htmlEscape(row.nif)})` : ''} · Órgano: ${htmlEscape(row.buyer_name || 'Sector Público')}</div>

    <div class="card grid">
      <div class="metric"><div class="k">Valor Estimado</div><div class="v">${htmlEscape(formatEur(row.estimated_value))}</div></div>
      <div class="metric"><div class="k">Cierre Ofertas</div><div class="v">${htmlEscape(row.deadline_date)}</div></div>
      <div class="metric"><div class="k">CPV Coincidente</div><div class="v">${htmlEscape(cpvs.slice(0, 2).join(', '))}</div></div>
      <div class="metric"><div class="k">Encaje Score</div><div class="v">${row.score}/100</div></div>
    </div>

    <div class="card">
      <h2>Diagnóstico Preliminar</h2>
      <div class="callout"><strong>Señal de encaje:</strong> ${htmlEscape(row.fit_signal)}</div>
      <div class="callout warn"><strong>Punto crítico / Posible bloqueante:</strong> ${htmlEscape(row.potential_blocker)}</div>
      ${
        refWin
          ? `<p style="font-size:13.5px;color:var(--muted);margin:8px 0 0;">Referencia histórica detectada: <strong>${htmlEscape(refWin.buyer_name)}</strong> (${htmlEscape(refWin.publication_date || '')}, ${htmlEscape(formatEur(refWin.total_value))}) — <a href="${htmlEscape(refWin.notice_url)}" target="_blank" rel="noopener">Ver adjudicación oficial</a></p>`
          : ''
      }
    </div>

    ${
      lots.length
        ? `<div class="card"><h2>Lotes Declarados (${lots.length})</h2><ul>${lots
            .slice(0, 10)
            .map((l) => `<li>${htmlEscape(l)}</li>`)
            .join('')}</ul></div>`
        : ''
    }

    ${
      selection.length || awardCrit.length
        ? `<div class="card"><h2>Criterios Detectados en Anuncio</h2>
            ${selection.length ? `<p><strong>Solvencia:</strong> ${htmlEscape(selection.join(' · '))}</p>` : ''}
            ${awardCrit.length ? `<p><strong>Adjudicación:</strong> ${htmlEscape(awardCrit.join(' · '))}</p>` : ''}
          </div>`
        : ''
    }

    <div class="card">
      <h2>Fuente Oficial</h2>
      <p>
        Expediente <strong>${htmlEscape(row.tender_pub)}</strong> (${htmlEscape(row.tender_source)}):
        <a href="${htmlEscape(officialUrl)}" target="_blank" rel="noopener">Abrir licitación y pliegos oficiales →</a>
      </p>
    </div>

    <div class="cta">
      <strong>¿Queréis la calificación completa Go/No-Go en 24h?</strong>
      <p style="color:var(--muted);margin:8px 0 0;font-size:14px;">
        Extracción línea a línea de PCAP + PPT (solvencia económica/técnica, lotes viables, muestras/visitas obligatorias y checklist documental) por <strong>250 €</strong> — 100% descontables del seguimiento semanal automático PLACSP + TED (<strong>490 €/mes</strong>).
      </p>
    </div>
  </div>
</body>
</html>`;
}

function renderPlaybookMarkdown(rows, todayIso) {
  const lines = [
    `# Playbook de Prospección — ${rows.length} Empresas Médicas/Laboratorio en Barcelona (CPV 33)`,
    ``,
    `Generado: **${todayIso}** · Fuentes oficiales: **EU TED API v3 + PLACSP España**`,
    ``,
    `## Qué vendes exactamente (Oferta de 2 pasos)`,
    `1. **Piloto pagado Go/No-Go en 24h — 250 €** (100% descontables del primer mes): análisis con citas exactas del PCAP + PPT de la licitación abierta (solvencia económica/técnica, lotes viables para su catálogo, muestras/visitas obligatorias, criterios de valoración y riesgos de exclusión).`,
    `2. **Suscripción mensual — 490 €/mes:** monitorización automática semanal de **PLACSP + TED + plataformas autonómicas (Contratación Pública Generalitat)**, alertas de enmiendas/prórrogas y calificación Go/No-Go de sus lotes clave.`,
    ``,
    `## Guion de llamada (10 min) cuando respondan "sí, pásame la ficha"`,
    `1. Envíales el enlace o PDF de su ficha preliminar (\`output/briefs/<slug>.html\`).`,
    `2. Pregunta 1: *"¿Quién revisa hoy los pliegos de PLACSP y Generalitat en vuestro equipo y cuántas horas os lleva decidir si un expediente merece la pena?"*`,
    `3. Pregunta 2: *"¿Os ha pasado alguna vez descubrir tarde una cláusula técnica o visita obligatoria después de empezar a preparar oferta?"*`,
    `4. Cierre: *"Hacemos esta licitación concreta como piloto cerrado por 250 € en 24h. Si os ahorra tiempo y os sirve, los 250 € se descuentan del primer mes de 490 €/mes."*`,
    ``,
    `---`,
    ``,
    `## Las ${rows.length} Empresas Investigadas (Ordenadas por Encaje y Email Verificado)`,
    ``,
  ];

  rows.forEach((r, i) => {
    const daysLeft = daysUntil(r.deadline_date, todayIso);
    const cpvs = JSON.parse(r.matched_cpvs || '[]');
    const refWin = JSON.parse(r.reference_win_json || 'null');
    const officialUrl = r.document_url || r.notice_url;
    lines.push(
      `### ${i + 1}. ${r.company_name} (${r.city || 'Barcelona'}${r.nif ? ` · NIF ${r.nif}` : ''}) — Score ${r.score}/100`,
      `- **Contacto verificado (TED):** ${r.email ? `\`${r.email}\`` : '_Buscar email en web corporativa_'}${r.website ? ` · Web: ${r.website}` : ''}`,
      `- **Historial público:** ${r.win_count} adjudicaciones CPV 33 (media ${formatEur(r.avg_won_value)})${refWin ? ` · Ref: ${refWin.buyer_name} (${refWin.publication_date})` : ''}`,
      `- **Licitación abierta emparejada:** **${cleanTitle(r.tender_title)}** (${r.buyer_name})`,
      `- **Valor / Cierre / CPV:** ${formatEur(r.estimated_value)} · Cierra **${r.deadline_date}** (${daysLeft} días) · CPV \`${cpvs.join(', ')}\``,
      `- **Señal de encaje:** ${r.fit_signal}`,
      `- **Punto crítico / Bloqueante:** ${r.potential_blocker}`,
      `- **Enlace oficial:** ${officialUrl}`,
      `- **Asunto sugerido:** \`${r.email_subject}\``,
      ``,
      '```text',
      r.email_body,
      '```',
      ``
    );
  });

  return lines.join('\n');
}

export function exportOutreachBundle(
  db,
  {
    outputDir = path.resolve(import.meta.dirname, '../output'),
    todayIso = new Date().toISOString().slice(0, 10),
    title = 'Tender Radar — Barcelona Medical & Lab (CPV 33)',
  } = {}
) {
  const briefsDir = path.join(outputDir, 'briefs');
  fs.mkdirSync(briefsDir, { recursive: true });

  const rows = db
    .prepare(
      `SELECT m.*,
              p.company_name, p.nif, p.email, p.website, p.city, p.is_sme, p.win_count,
              p.avg_won_value, p.max_won_value, p.recent_wins_json,
              t.source AS tender_source, t.publication_number AS tender_pub,
              t.title AS tender_title, t.lots_json,
              t.buyer_name, t.buyer_city, t.deadline_date, t.estimated_value,
              t.selection_criteria, t.award_criteria, t.document_url, t.notice_url
       FROM matches m
       JOIN sme_profiles p ON p.company_key = m.company_key
       JOIN open_tenders t ON t.id = m.tender_id
       ORDER BY (p.email IS NOT NULL) DESC, m.score DESC, p.win_count DESC`
    )
    .all();

  const headers = [
    'priority_rank', 'company_name', 'nif', 'email', 'email_status', 'website', 'city',
    'is_sme', 'past_wins_count', 'past_avg_eur', 'match_score', 'tender_source',
    'tender_id', 'tender_title', 'buyer_name', 'estimated_eur', 'deadline_date',
    'days_left', 'matched_cpvs', 'reference_past_win', 'fit_signal', 'potential_blocker',
    'official_tender_url', 'brief_file', 'email_subject', 'email_body',
  ];

  const csvLines = [headers.join(',')];
  const clientLeads = [];

  rows.forEach((row, idx) => {
    const rank = idx + 1;
    const daysLeft = daysUntil(row.deadline_date, todayIso);
    const cpvs = JSON.parse(row.matched_cpvs || '[]');
    const lots = JSON.parse(row.lots_json || '[]');
    const refWin = JSON.parse(row.reference_win_json || 'null');
    const recentWins = JSON.parse(row.recent_wins_json || '[]');
    const briefFile = `briefs/${row.brief_slug}.html`;

    fs.writeFileSync(path.join(outputDir, briefFile), renderBriefHtml(row, todayIso), 'utf8');

    const line = [
      rank,
      row.company_name,
      row.nif || '',
      row.email || '',
      row.email ? 'OFFICIAL_TED_VERIFIED' : 'FIND_ON_WEBSITE',
      row.website || '',
      row.city || '',
      row.is_sme ? 'YES' : 'LIKELY_SME',
      row.win_count,
      row.avg_won_value || '',
      row.score,
      row.tender_source,
      row.tender_pub,
      cleanTitle(row.tender_title),
      row.buyer_name || '',
      row.estimated_value || '',
      row.deadline_date,
      daysLeft,
      cpvs.join(';'),
      refWin ? `${refWin.buyer_name || ''} (${refWin.publication_date || ''})` : '',
      row.fit_signal,
      row.potential_blocker,
      row.document_url || row.notice_url || '',
      briefFile,
      row.email_subject || '',
      row.email_body || '',
    ].map(csvEscape);

    csvLines.push(line.join(','));

    clientLeads.push({
      rank,
      id: row.id,
      company_name: row.company_name,
      nif: row.nif || '',
      email: row.email || '',
      website: row.website || '',
      city: row.city || 'Barcelona',
      win_count: row.win_count,
      avg_won_fmt: formatEur(row.avg_won_value),
      score: row.score,
      tender_source: row.tender_source,
      tender_pub: row.tender_pub,
      tender_title: cleanTitle(row.tender_title),
      buyer_name: row.buyer_name || '',
      estimated_fmt: formatEur(row.estimated_value),
      deadline_date: row.deadline_date,
      days_left: daysLeft,
      cpvs,
      lots: lots.slice(0, 8),
      recent_wins: recentWins.slice(0, 3),
      fit_signal: row.fit_signal,
      potential_blocker: row.potential_blocker,
      official_url: row.document_url || row.notice_url || '',
      brief_file: briefFile,
      email_subject: row.email_subject || '',
      email_body: row.email_body || '',
    });
  });

  const csvPath = path.join(outputDir, 'outreach.csv');
  fs.writeFileSync(csvPath, '\uFEFF' + csvLines.join('\n'), 'utf8');

  const playbookPath = path.join(outputDir, 'playbook.md');
  fs.writeFileSync(playbookPath, renderPlaybookMarkdown(rows, todayIso), 'utf8');

  const withEmailCount = rows.filter((r) => Boolean(r.email)).length;
  const leadsJsonSafe = JSON.stringify(clientLeads).replace(/</g, '\\u003c');

  const indexHtml = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${htmlEscape(title)}</title>
  <style>
    :root { --bg:#0b1020; --card:#121933; --card2:#172042; --border:#243056; --text:#e8eefc; --muted:#97a6cc; --accent:#38bdf8; --ok:#22c55e; --warn:#f59e0b; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background:var(--bg); color:var(--text); padding:24px 18px 60px; line-height:1.5; }
    .wrap { max-width:1180px; margin:0 auto; }
    h1 { margin:0 0 6px; font-size:24px; }
    .muted { color:var(--muted); font-size:13px; }
    .toolbar { display:flex; flex-wrap:wrap; gap:12px; align-items:end; background:var(--card); border:1px solid var(--border); border-radius:12px; padding:14px 16px; margin:16px 0 20px; }
    .field { display:flex; flex-direction:column; gap:4px; flex:1; min-width:200px; }
    .field label { font-size:11px; text-transform:uppercase; letter-spacing:.05em; color:var(--muted); }
    .field input { background:#0b1020; border:1px solid var(--border); color:var(--text); border-radius:8px; padding:8px 10px; font-size:14px; }
    .stats { display:flex; gap:12px; flex-wrap:wrap; margin-bottom:18px; }
    .stat { background:var(--card); border:1px solid var(--border); border-radius:10px; padding:10px 16px; min-width:140px; }
    .stat .v { font-size:20px; font-weight:700; color:var(--accent); }
    .lead { background:var(--card); border:1px solid var(--border); border-radius:12px; padding:18px 20px; margin-bottom:16px; }
    .lead.sent { opacity:.58; border-color:rgba(34,197,94,.45); }
    .lead-head { display:flex; justify-content:space-between; gap:12px; flex-wrap:wrap; align-items:flex-start; }
    .lead-title { font-size:17px; font-weight:700; }
    .pills { display:flex; gap:6px; flex-wrap:wrap; margin-top:6px; }
    .pill { display:inline-block; padding:3px 9px; border-radius:999px; font-size:12px; font-weight:600; background:rgba(56,189,248,.14); color:#7dd3fc; border:1px solid rgba(56,189,248,.3); }
    .pill.warn { background:rgba(245,158,11,.14); color:#fbbf24; border-color:rgba(245,158,11,.3); }
    .pill.ok { background:rgba(34,197,94,.14); color:#4ade80; border-color:rgba(34,197,94,.3); }
    .grid { display:grid; grid-template-columns: 1fr 1fr; gap:14px; margin-top:14px; }
    @media (max-width: 860px) { .grid { grid-template-columns: 1fr; } }
    .box { background:rgba(255,255,255,.025); border:1px solid var(--border); border-radius:10px; padding:12px 14px; }
    .box h3 { margin:0 0 8px; font-size:12px; text-transform:uppercase; letter-spacing:.05em; color:var(--muted); }
    pre.email { white-space:pre-wrap; font-family:inherit; font-size:13px; color:#d8e3ff; margin:6px 0 0; background:#0b1020; border:1px solid var(--border); border-radius:8px; padding:10px 12px; max-height:260px; overflow:auto; }
    .actions { display:flex; flex-wrap:wrap; gap:8px; margin-top:14px; align-items:center; }
    button, a.btn { cursor:pointer; display:inline-flex; align-items:center; gap:6px; padding:8px 13px; border-radius:8px; font-size:13px; font-weight:600; border:1px solid var(--border); background:var(--card2); color:var(--text); text-decoration:none; }
    button.primary, a.btn.primary { background:#0284c7; border-color:#38bdf8; color:#fff; }
    button:hover, a.btn:hover { filter:brightness(1.12); }
    a { color:var(--accent); }
    .wins { margin:6px 0 0 16px; padding:0; font-size:12.5px; color:#cbd5f5; }
    .wins li { margin-bottom:4px; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>${htmlEscape(title)}</h1>
    <div class="muted">Generado el ${htmlEscape(todayIso)} · Revisión y envío manual 1 a 1 desde tu propio correo (cero spam masivo).</div>

    <div class="toolbar">
      <div class="field">
        <label for="senderName">Tu Nombre (rellena todos los borradores al instante)</label>
        <input id="senderName" type="text" placeholder="Ej: Robert" />
      </div>
      <div class="field">
        <label for="senderExtra">Firma / Teléfono / Web opcional</label>
        <input id="senderExtra" type="text" placeholder="Ej: Tel. 6XX XXX XXX · tudominio.es" />
      </div>
      <a class="btn" href="outreach.csv" download>⬇ Descargar CSV</a>
      <a class="btn" href="playbook.md" target="_blank">📄 Ver Playbook</a>
    </div>

    <div class="stats">
      <div class="stat"><div class="muted">Empresas BCN</div><div class="v">${rows.length}</div></div>
      <div class="stat"><div class="muted">Con Email Verificado</div><div class="v">${withEmailCount}</div></div>
      <div class="stat"><div class="muted">Enviadas (Manual)</div><div class="v" id="sentCounter">0 / ${rows.length}</div></div>
    </div>

    <div id="list"></div>
  </div>

  <script>
    const LEADS = ${leadsJsonSafe};
    const STORAGE_KEY = 'tender_radar_bcn_state_v1';
    const state = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{"name":"","extra":"","sent":{}}');

    const nameEl = document.getElementById('senderName');
    const extraEl = document.getElementById('senderExtra');
    nameEl.value = state.name || '';
    extraEl.value = state.extra || '';

    function saveState() {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }

    function personalizeBody(raw) {
      const sig = [state.name || '[Tu Nombre]', state.extra].filter(Boolean).join('\\n');
      return raw.replace('[Tu Nombre]', sig);
    }

    function esc(s) {
      return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    function updateCounter() {
      const n = Object.values(state.sent || {}).filter(Boolean).length;
      document.getElementById('sentCounter').textContent = n + ' / ' + LEADS.length;
    }

    function render() {
      updateCounter();
      const root = document.getElementById('list');
      root.innerHTML = LEADS.map((lead) => {
        const isSent = Boolean(state.sent && state.sent[lead.id]);
        const body = personalizeBody(lead.email_body);
        const mailtoHref = lead.email
          ? 'mailto:' + encodeURIComponent(lead.email) +
            '?subject=' + encodeURIComponent(lead.email_subject) +
            '&body=' + encodeURIComponent(body)
          : '';
        return \`
          <div class="lead \${isSent ? 'sent' : ''}" data-id="\${esc(lead.id)}">
            <div class="lead-head">
              <div>
                <div class="lead-title">#\${lead.rank} · \${esc(lead.company_name)}</div>
                <div class="muted">\${esc(lead.city)}\${lead.nif ? ' · NIF ' + esc(lead.nif) : ''} · \${lead.win_count} adjudicaciones públicas (media \${esc(lead.avg_won_fmt)})\${lead.website ? ' · <a href="' + esc(lead.website) + '" target="_blank" rel="noopener">Web</a>' : ''}</div>
                <div class="pills">
                  <span class="pill">Score \${lead.score}/100</span>
                  <span class="pill ok">\${lead.email ? esc(lead.email) : 'Sin email en TED'}</span>
                  <span class="pill warn">Cierra \${esc(lead.deadline_date)} (\${lead.days_left} días)</span>
                  <span class="pill">\${esc(lead.estimated_fmt)}</span>
                </div>
              </div>
              <a class="btn" href="\${esc(lead.brief_file)}" target="_blank">Abrir Ficha HTML →</a>
            </div>

            <div class="grid">
              <div class="box">
                <h3>Investigación &amp; Licitación Emparejada (\${esc(lead.tender_source)})</h3>
                <div><strong>\${esc(lead.tender_title)}</strong></div>
                <div class="muted" style="margin:4px 0 8px;">Órgano: \${esc(lead.buyer_name)} · CPV \${esc(lead.cpvs.join(', '))} · <a href="\${esc(lead.official_url)}" target="_blank" rel="noopener">Pliegos oficiales →</a></div>
                <div style="font-size:13px;margin-bottom:6px;"><strong style="color:#4ade80;">Encaje:</strong> \${esc(lead.fit_signal)}</div>
                <div style="font-size:13px;margin-bottom:8px;"><strong style="color:#fbbf24;">Bloqueante:</strong> \${esc(lead.potential_blocker)}</div>
                <div class="muted"><strong>Adjudicaciones previas verificadas:</strong></div>
                <ul class="wins">
                  \${lead.recent_wins.map((w) => '<li>' + esc(w.publication_date || '') + ' — ' + esc(w.buyer_name || '') + ' (' + esc(w.publication_number || '') + ')</li>').join('')}
                </ul>
              </div>

              <div class="box">
                <h3>Borrador de Correo (Listo para Enviar)</h3>
                <div class="muted"><strong>Asunto:</strong> \${esc(lead.email_subject)}</div>
                <pre class="email">\${esc(body)}</pre>
              </div>
            </div>

            <div class="actions">
              \${mailtoHref ? '<a class="btn primary" href="' + mailtoHref + '">✉ Abrir Borrador en Mail</a>' : ''}
              <button type="button" onclick="copyText('\${esc(lead.id)}', 'subject', this)">Copiar Asunto</button>
              <button type="button" onclick="copyText('\${esc(lead.id)}', 'body', this)">Copiar Correo</button>
              \${lead.email ? '<button type="button" onclick="copyText(\\'' + esc(lead.id) + '\\', \\'email\\', this)">Copiar Email</button>' : ''}
              <button type="button" onclick="toggleSent('\${esc(lead.id)}')">\${isSent ? '✓ Enviado (Desmarcar)' : 'Marcar como Enviado'}</button>
            </div>
          </div>
        \`;
      }).join('');
    }

    window.copyText = async (id, field, btn) => {
      const lead = LEADS.find((l) => l.id === id);
      if (!lead) return;
      const text = field === 'body' ? personalizeBody(lead.email_body)
        : field === 'subject' ? lead.email_subject
        : lead.email;
      await navigator.clipboard.writeText(text);
      const old = btn.textContent;
      btn.textContent = '✓ Copiado';
      setTimeout(() => { btn.textContent = old; }, 1200);
    };

    window.toggleSent = (id) => {
      state.sent = state.sent || {};
      state.sent[id] = !state.sent[id];
      saveState();
      render();
    };

    nameEl.addEventListener('input', () => { state.name = nameEl.value; saveState(); render(); });
    extraEl.addEventListener('input', () => { state.extra = extraEl.value; saveState(); render(); });
    render();
  </script>
</body>
</html>`;

  const indexPath = path.join(outputDir, 'index.html');
  fs.writeFileSync(indexPath, indexHtml, 'utf8');

  return { csvPath, indexPath, playbookPath, count: rows.length, withEmailCount };
}
