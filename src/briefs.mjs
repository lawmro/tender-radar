// Generates source-linked Spanish outreach emails and optional Gemini-enriched Go/No-Go summaries
import { GoogleGenAI } from '@google/genai';
import { daysUntil, formatEur } from './matcher.mjs';

function cleanTitle(raw) {
  return String(raw || '')
    .replace(/^España\s*[–-]\s*[^–-]+\s*[–-]\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function shortText(str, max = 110) {
  const s = String(str || '').replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 1).trim()}…` : s;
}

export function buildDeterministicDraft({ profile, tender, match, todayIso }) {
  const cleanTenderTitle = cleanTitle(tender.title);
  const daysLeft = daysUntil(tender.deadline_date, todayIso);
  const cpvs = JSON.parse(match.matched_cpvs || '[]');
  const primaryCpv = cpvs[0] || '33';
  const refWin = JSON.parse(match.reference_win_json || 'null');
  const buyerShort = shortText(tender.buyer_name || 'Sector Público', 48);
  const budgetText = tender.estimated_value
    ? ` (valor estimado: ${formatEur(tender.estimated_value)})`
    : '';

  const pastWinLine = refWin
    ? `Vi vuestra adjudicación en ${shortText(refWin.buyer_name || 'sector público', 60)} (${refWin.publication_date || 'reciente'}) en CPV ${primaryCpv}.`
    : `Vi vuestro historial de ${profile.win_count} adjudicaciones públicas recientes en CPV ${primaryCpv}.`;

  const subject = `Licitación abierta (${buyerShort}) — cierra ${tender.deadline_date} [CPV ${primaryCpv}]`;

  const body = [
    `Hola equipo de ${profile.company_name},`,
    ``,
    pastWinLine,
    ``,
    `Acaba de abrirse una licitación alineada con vuestro perfil en ${tender.buyer_name || 'administración pública'}${budgetText} con cierre el ${tender.deadline_date} (quedan ${daysLeft} días):`,
    `"${shortText(cleanTenderTitle, 140)}"`,
    ``,
    `• Señal de encaje: ${match.fit_signal}`,
    `• Punto crítico a validar: ${match.potential_blocker}`,
    `• Referencia oficial (${tender.source}): ${tender.document_url || tender.notice_url}`,
    ``,
    `Si estáis valorando presentaros, os entrego en 24h el informe Go/No-Go completo con citas exactas de los pliegos (solvencia, lotes aplicables, requisitos técnicos bloqueantes y preguntas clave) por 250 € — descontables del primer mes si luego queréis monitorización semanal automática de PLACSP + TED (490 €/mes).`,
    ``,
    `¿Queréis que os pase la ficha preliminar de esta licitación?`,
    ``,
    `Un saludo,`,
    `[Tu Nombre]`,
    `---`,
    `Si preferís no recibir avisos de licitaciones públicas, responded "baja" y os retiro de inmediato.`,
  ].join('\n');

  return { subject, body, fit_signal: match.fit_signal, potential_blocker: match.potential_blocker };
}

/**
 * Optionally enrich top N matches with Gemini (strictly grounded in provided notice JSON — zero fabrication).
 */
export async function generateDraftsForMatches(
  db,
  {
    todayIso = new Date().toISOString().slice(0, 10),
    useAi = false,
    aiLimit = 10,
    model = 'gemini-2.5-flash',
  } = {}
) {
  const rows = db
    .prepare(
      `SELECT m.*,
              p.company_name, p.nif, p.email, p.website, p.city, p.is_sme, p.win_count,
              p.avg_won_value, p.max_won_value,
              t.source AS tender_source, t.publication_number AS tender_pub,
              t.title AS tender_title, t.description AS tender_desc, t.lots_json,
              t.buyer_name, t.buyer_city, t.deadline_date, t.estimated_value,
              t.selection_criteria, t.award_criteria, t.document_url, t.notice_url
       FROM matches m
       JOIN sme_profiles p ON p.company_key = m.company_key
       JOIN open_tenders t ON t.id = m.tender_id
       ORDER BY (p.email IS NOT NULL) DESC, m.score DESC`
    )
    .all();

  const updateStmt = db.prepare(`
    UPDATE matches
    SET email_subject = @email_subject,
        email_body = @email_body,
        fit_signal = @fit_signal,
        potential_blocker = @potential_blocker,
        ai_enriched = @ai_enriched
    WHERE id = @id
  `);

  const apiKey = process.env.GEMINI_API_KEY;
  const ai = useAi && apiKey ? new GoogleGenAI({ apiKey }) : null;
  let aiCount = 0;

  for (const row of rows) {
    const profile = {
      company_name: row.company_name,
      win_count: row.win_count,
      avg_won_value: row.avg_won_value,
      max_won_value: row.max_won_value,
    };
    const tender = {
      source: row.tender_source,
      publication_number: row.tender_pub,
      title: row.tender_title,
      description: row.tender_desc,
      lots: JSON.parse(row.lots_json || '[]'),
      buyer_name: row.buyer_name,
      buyer_city: row.buyer_city,
      deadline_date: row.deadline_date,
      estimated_value: row.estimated_value,
      document_url: row.document_url,
      notice_url: row.notice_url,
    };

    const base = buildDeterministicDraft({ profile, tender, match: row, todayIso });
    let final = { ...base, ai_enriched: 0 };

    if (ai && aiCount < aiLimit) {
      try {
        const prompt = `Eres un analista de licitaciones públicas médicas en España.
Redacta un correo B2B ultra-breve (máximo 110 palabras), directo, sin humo ni clichés ("espero que estés bien"), en español de España.
REGLA ESTRICTA: Usa SOLO los hechos proporcionados abajo. NO inventes cláusulas, requisitos ni precios que no aparezcan en el JSON.

Datos reales:
${JSON.stringify(
  {
    empresa: row.company_name,
    adjudicacion_previa: JSON.parse(row.reference_win_json || 'null'),
    licitacion_abierta: {
      fuente: tender.source,
      organo: tender.buyer_name,
      titulo: cleanTitle(tender.title),
      lotes: tender.lots.slice(0, 5),
      cierre: tender.deadline_date,
      importe_eur: tender.estimated_value,
      url: tender.document_url || tender.notice_url,
      solvencia: JSON.parse(row.selection_criteria || '[]'),
    },
    fit_inicial: row.fit_signal,
    riesgo_inicial: row.potential_blocker,
    oferta: 'Informe Go/No-Go completo en 24h por 250 EUR (descontables del plan mensual de 490 EUR/mes de seguimiento PLACSP+TED).',
  },
  null,
  2
)}

Devuelve SOLO JSON válido con las claves:
{ "subject": "...", "fit_signal": "...", "potential_blocker": "...", "body": "..." }
Incluye al final del body la línea de baja LSSI/RGPD.`;

        const resp = await ai.models.generateContent({
          model,
          contents: prompt,
          config: { responseMimeType: 'application/json' },
        });
        const parsed = JSON.parse(resp.text || '{}');
        if (parsed.subject && parsed.body) {
          final = {
            subject: String(parsed.subject).trim(),
            body: String(parsed.body).trim(),
            fit_signal: String(parsed.fit_signal || base.fit_signal).trim(),
            potential_blocker: String(parsed.potential_blocker || base.potential_blocker).trim(),
            ai_enriched: 1,
          };
          aiCount++;
        }
      } catch {
        // Fall back gracefully to deterministic draft
      }
    }

    updateStmt.run({
      id: row.id,
      email_subject: final.subject,
      email_body: final.body,
      fit_signal: final.fit_signal,
      potential_blocker: final.potential_blocker,
      ai_enriched: final.ai_enriched,
    });
  }

  return { totalDrafts: rows.length, aiEnriched: aiCount };
}
