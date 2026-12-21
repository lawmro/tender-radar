// Matches repeat-bidding Spanish medical SMEs to currently OPEN public tenders
// Produces deterministic fit signals, potential disqualifying blockers, and match scores

import { extractDomainKeywords, stripAccents } from './profiler.mjs';

export function daysUntil(dateIso, todayIso = new Date().toISOString().slice(0, 10)) {
  const a = new Date(`${todayIso}T00:00:00Z`).getTime();
  const b = new Date(`${dateIso}T00:00:00Z`).getTime();
  return Math.round((b - a) / 86400000);
}

export function formatEur(amount) {
  if (amount == null || !Number.isFinite(amount) || amount <= 0) return 'N/D';
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Score how strongly an open tender fits a repeat-bidding SME profile.
 */
export function scoreMatch(profile, tender, todayIso = new Date().toISOString().slice(0, 10)) {
  const profileCpvs = (Array.isArray(profile.top_cpvs)
    ? profile.top_cpvs
    : JSON.parse(profile.top_cpvs || '[]')
  ).map((x) => x.cpv);
  const tenderCpvs = Array.isArray(tender.cpv_codes)
    ? tender.cpv_codes
    : JSON.parse(tender.cpv_codes || '[]');

  const profileCpvSet = new Set(profileCpvs);
  const profileCpv6 = new Set(profileCpvs.map((c) => c.slice(0, 6)));

  const exactCpvs = tenderCpvs.filter((c) => profileCpvSet.has(c));
  const family6Cpvs = tenderCpvs.filter((c) => !profileCpvSet.has(c) && profileCpv6.has(c.slice(0, 6)));

  const profileKeywords = new Set(
    Array.isArray(profile.keywords) ? profile.keywords : JSON.parse(profile.keywords || '[]')
  );
  const lots = Array.isArray(tender.lots) ? tender.lots : JSON.parse(tender.lots_json || '[]');
  const tenderKeywords = extractDomainKeywords(
    [tender.title, tender.description, ...lots],
    25
  );
  const matchedKeywords = tenderKeywords.filter((k) => profileKeywords.has(k));

  // Hard precision gate: must share an exact 8-digit CPV OR (6-digit CPV family + >=2 specific medical terms)
  if (exactCpvs.length === 0 && !(family6Cpvs.length > 0 && matchedKeywords.length >= 2)) {
    return null;
  }

  // Skip non-medical municipal catering/cleaning/uniform tenders that casually include a 337* personal-care CPV
  const normTitle = stripAccents(`${tender.title || ''} ${tender.description || ''}`).toLowerCase();
  if (/(alimentacion|comedor|limpieza centro de dia|productos de limpieza|vestuario laboral)/.test(normTitle)) {
    return null;
  }

  // Avoid matching broad parent/catch-all CPVs unless specific medical keywords also overlap
  const GENERIC_CPVS = new Set([
    '33000000', '33100000', '33140000', '33190000', '33141000', '33184100',
  ]);
  const hasSpecificCpv = exactCpvs.some((c) => !GENERIC_CPVS.has(c));
  if (!hasSpecificCpv && matchedKeywords.length < 1) {
    return null;
  }

  let score = 0;
  if (hasSpecificCpv) score += 45 + Math.min(10, (exactCpvs.length - 1) * 5);
  else if (exactCpvs.length > 0) score += 30;
  else if (family6Cpvs.length > 0) score += 22;

  score += Math.min(32, matchedKeywords.length * 8);

  // Value-band fit
  const estVal = tender.estimated_value;
  if (estVal && profile.max_won_value > 0) {
    if (estVal >= profile.min_won_value * 0.25 && estVal <= profile.max_won_value * 3.5) {
      score += 10;
    } else if (estVal > profile.max_won_value * 10) {
      score -= 10; // Likely too large for their solvency threshold
    }
  }

  // Geographic affinity
  if (
    profile.city &&
    tender.buyer_city &&
    stripAccents(profile.city).toLowerCase() === stripAccents(tender.buyer_city).toLowerCase()
  ) {
    score += 5;
  }

  // Deadline usability: sweet spot is 7–45 days remaining (urgent but actionable)
  const daysLeft = daysUntil(tender.deadline_date, todayIso);
  if (daysLeft < 4) return null; // Too late to realistically bid
  if (daysLeft >= 7 && daysLeft <= 35) score += 5;

  // Pick the most relevant past award to cite in the cold email
  const recentWins = Array.isArray(profile.recent_wins)
    ? profile.recent_wins
    : JSON.parse(profile.recent_wins_json || '[]');
  const refWin =
    recentWins.find((w) => (w.cpv_codes || []).some((c) => exactCpvs.includes(c))) ??
    recentWins[0] ??
    null;

  // Build deterministic fit signal
  const cpvLabel = exactCpvs.length ? exactCpvs.slice(0, 2).join(', ') : family6Cpvs.slice(0, 2).join(', ');
  const kwSnippet = matchedKeywords.length
    ? ` y términos técnicos coincidentes (${matchedKeywords.slice(0, 3).join(', ')})`
    : '';
  const refSnippet = refWin
    ? `Coincide en CPV ${cpvLabel}${kwSnippet} con vuestra adjudicación previa en ${refWin.buyer_name || 'sector público'} (${refWin.publication_date || 'reciente'}).`
    : `Coincide directamente con vuestro historial de adjudicaciones en CPV ${cpvLabel}${kwSnippet}.`;

  // Extract concrete potential blocker / risk flag (skip meaningless boilerplate like "Otros")
  const GENERIC_CRITERIA = new Set(['otros', 'otras', 'other', 'ninguno', 'no aplica', 'ver pliegos']);
  const selection = (Array.isArray(tender.selection_criteria)
    ? tender.selection_criteria
    : JSON.parse(tender.selection_criteria || '[]')
  ).filter((s) => {
    const clean = stripAccents(s).toLowerCase().trim();
    return clean.length >= 6 && !GENERIC_CRITERIA.has(clean);
  });
  const awardCrit = (Array.isArray(tender.award_criteria)
    ? tender.award_criteria
    : JSON.parse(tender.award_criteria || '[]')
  ).filter((s) => {
    const clean = stripAccents(s).toLowerCase().trim();
    return clean.length >= 6 && !GENERIC_CRITERIA.has(clean);
  });

  const blockers = [];
  if (daysLeft <= 14) {
    blockers.push(`Plazo ajustado: cierra en ${daysLeft} días (${tender.deadline_date}).`);
  }
  if (selection.length > 0) {
    blockers.push(`Criterio obligatorio de solvencia declarado: "${selection[0]}" — conviene validar umbrales en el PCAP.`);
  }
  if (estVal && profile.max_won_value > 0 && estVal > profile.max_won_value * 3) {
    blockers.push(
      `Importe estimado (${formatEur(estVal)}) superior a vuestra adjudicación máxima reciente (${formatEur(profile.max_won_value)}): revisar solvencia económica o concurrencia por lotes.`
    );
  }
  if (lots.length >= 3) {
    blockers.push(`Dividida en ${lots.length} lotes: hay que filtrar qué lotes encajan con vuestro catálogo para no perder tiempo.`);
  }
  if (!blockers.length) {
    if (awardCrit.length > 0) {
      blockers.push(`Criterios de adjudicación incluyen "${awardCrit[0]}" — conviene verificar ponderación técnica vs. precio en los pliegos.`);
    } else {
      blockers.push(
        `Requiere verificación del PCAP/PPT en plataforma (${tender.source}) para confirmar solvencia técnica, muestras o plazos de entrega.`
      );
    }
  }

  return {
    score: Math.min(100, Math.max(0, Math.round(score))),
    matchedCpvs: exactCpvs.length ? exactCpvs : family6Cpvs,
    matchedKeywords: matchedKeywords.slice(0, 6),
    fitSignal: refSnippet,
    potentialBlocker: blockers[0],
    referenceWin: refWin,
    daysLeft,
  };
}

export function matchProfilesToTenders(
  db,
  { todayIso = new Date().toISOString().slice(0, 10), minScore = 45, maxCompanies = 60 } = {}
) {
  const profiles = db
    .prepare(
      `SELECT * FROM sme_profiles
       ORDER BY (email IS NOT NULL) DESC, is_sme DESC, win_count DESC`
    )
    .all();

  const tenders = db
    .prepare(
      `SELECT * FROM open_tenders
       WHERE deadline_date >= ?
       ORDER BY deadline_date ASC`
    )
    .all(todayIso);

  db.exec('DELETE FROM matches;');
  const insertStmt = db.prepare(`
    INSERT INTO matches (
      id, company_key, tender_id, score, matched_cpvs, matched_keywords,
      fit_signal, potential_blocker, reference_win_json, brief_slug
    ) VALUES (
      @id, @company_key, @tender_id, @score, @matched_cpvs, @matched_keywords,
      @fit_signal, @potential_blocker, @reference_win_json, @brief_slug
    )
  `);

  const topMatches = [];

  for (const profile of profiles) {
    if (topMatches.length >= maxCompanies) break;

    let best = null;
    for (const tender of tenders) {
      const m = scoreMatch(profile, tender, todayIso);
      if (!m || m.score < minScore) continue;
      if (!best || m.score > best.score) {
        best = { ...m, tender };
      }
    }

    if (!best) continue;

    const slugBase = stripAccents(profile.company_name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 42);
    const slug = `${slugBase}-${best.tender.publication_number.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`;

    const record = {
      id: `${profile.company_key}__${best.tender.id}`,
      company_key: profile.company_key,
      tender_id: best.tender.id,
      score: best.score,
      matched_cpvs: JSON.stringify(best.matchedCpvs),
      matched_keywords: JSON.stringify(best.matchedKeywords),
      fit_signal: best.fitSignal,
      potential_blocker: best.potentialBlocker,
      reference_win_json: JSON.stringify(best.referenceWin),
      brief_slug: slug,
    };

    insertStmt.run(record);
    topMatches.push({
      ...record,
      profile,
      tender: best.tender,
      daysLeft: best.daysLeft,
      referenceWin: best.referenceWin,
    });
  }

  return topMatches.sort(
    (a, b) =>
      Number(Boolean(b.profile.email)) - Number(Boolean(a.profile.email)) ||
      b.score - a.score
  );
}
