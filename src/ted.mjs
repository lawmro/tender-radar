// Official EU TED Search API v3 client (keyless, public open data)
// Targets Spain (ESP) Medical & Lab Equipment (CPV 331*, 337*, 339*, excluding 336* pharmaceuticals)

const TED_SEARCH_URL = 'https://api.ted.europa.eu/v3/notices/search';

export function isTargetMedicalCpv(cpv) {
  const code = String(cpv || '').replace(/\D/g, '');
  if (!code.startsWith('33')) return false;
  // Exclude 336xxxxx (pharmaceuticals / drugs dominated by Big Pharma)
  if (code.startsWith('336')) return false;
  return true;
}

export function pickSpa(field) {
  if (!field) return '';
  if (typeof field === 'string') return field;
  if (Array.isArray(field)) return String(field[0] ?? '');
  if (typeof field === 'object') {
    const val = field.spa ?? field.SPA ?? field.mul ?? field.eng ?? field.ENG ?? Object.values(field)[0];
    if (Array.isArray(val)) return val.map(String).join(' | ');
    return String(val ?? '');
  }
  return '';
}

export function pickSpaList(field) {
  if (!field) return [];
  if (typeof field === 'string') return [field];
  if (Array.isArray(field)) return field.map(String).filter(Boolean);
  if (typeof field === 'object') {
    const val = field.spa ?? field.SPA ?? field.mul ?? field.eng ?? field.ENG ?? Object.values(field)[0];
    if (Array.isArray(val)) return val.map(String).filter(Boolean);
    return val ? [String(val)] : [];
  }
  return [];
}

export function parseIsoDate(raw) {
  if (!raw) return null;
  const m = String(raw).match(/(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : null;
}

export function parseNumber(raw) {
  if (raw == null) return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (Array.isArray(raw)) {
    const nums = raw.map(parseNumber).filter((n) => n != null);
    return nums.length ? nums.reduce((a, b) => a + b, 0) : null;
  }
  const n = Number(String(raw).replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) ? n : null;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function tedSearchPage({ query, fields, page = 1, limit = 100, scope = 'ALL' }) {
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt > 0 || page > 1) {
      await sleep(attempt > 0 ? 1500 * attempt : 650);
    }
    const res = await fetch(TED_SEARCH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        query,
        fields,
        limit,
        page,
        scope,
        paginationMode: 'PAGE_NUMBER',
      }),
    });
    if (res.status === 429 && attempt < 3) {
      await sleep(2500 * (attempt + 1));
      continue;
    }
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`TED API HTTP ${res.status}: ${body.slice(0, 300)}`);
    }
    return res.json();
  }
  throw new Error('TED API HTTP 429 after retries');
}

/**
 * Fetch recent Spain Medical Equipment (non-pharma CPV 33*) award notices.
 * Pulls winner names, NIFs, emails, websites, SME flags, and contract values.
 */
export async function fetchTedSpainAwards({
  sinceDate = '20250101',
  maxPages = 8,
  pageSize = 100,
} = {}) {
  const query =
    `(classification-cpv = 331* OR classification-cpv = 337* OR classification-cpv = 339*)` +
    ` AND buyer-country = ESP AND form-type = result AND publication-date >= ${sinceDate}`;

  const fields = [
    'publication-number',
    'notice-title',
    'buyer-name',
    'buyer-city',
    'publication-date',
    'classification-cpv',
    'winner-name',
    'winner-size',
    'winner-country',
    'winner-city',
    'result-value-lot',
    'total-value',
    'organisation-name-tenderer',
    'organisation-identifier-tenderer',
    'organisation-internet-address-tenderer',
    'organisation-email-tenderer',
    'description-lot',
  ];

  const awards = [];
  let totalCount = 0;

  for (let page = 1; page <= maxPages; page++) {
    const data = await tedSearchPage({ query, fields, page, limit: pageSize, scope: 'ALL' });
    totalCount = data.totalNoticeCount ?? totalCount;
    const notices = data.notices ?? [];
    if (!notices.length) break;

    for (const n of notices) {
      const pubNum = n['publication-number'];
      if (!pubNum) continue;

      const cpvs = [...new Set((n['classification-cpv'] ?? []).map(String))].filter(isTargetMedicalCpv);
      if (!cpvs.length) continue;

      const winnerNames = pickSpaList(n['winner-name']);
      const orgNames = pickSpaList(n['organisation-name-tenderer']);
      const names = winnerNames.length ? winnerNames : orgNames;
      if (!names.length) continue;

      const nifs = Array.isArray(n['organisation-identifier-tenderer'])
        ? n['organisation-identifier-tenderer']
        : [];
      const emails = Array.isArray(n['organisation-email-tenderer'])
        ? n['organisation-email-tenderer']
        : [];
      const websites = Array.isArray(n['organisation-internet-address-tenderer'])
        ? n['organisation-internet-address-tenderer']
        : [];
      const cities = Array.isArray(n['winner-city']) ? n['winner-city'] : [];
      const countries = Array.isArray(n['winner-country']) ? n['winner-country'] : [];
      const sizes = Array.isArray(n['winner-size']) ? n['winner-size'] : [];
      const lotVals = Array.isArray(n['result-value-lot']) ? n['result-value-lot'] : [];
      const totalVal = parseNumber(n['total-value']);

      const title = pickSpa(n['notice-title']);
      const desc = pickSpaList(n['description-lot']).join(' | ');
      const buyerName = pickSpa(n['buyer-name']);
      const buyerCity = pickSpa(n['buyer-city']);
      const pubDate = parseIsoDate(n['publication-date']);
      const noticeUrl = `https://ted.europa.eu/es/notice/-/detail/${pubNum}`;

      // In multi-winner TED eForms notices, parallel arrays (winner-name, organisation-email-tenderer,
      // organisation-identifier-tenderer, winner-city) are NOT guaranteed to share the same ordering.
      // Only bind NIF/email/website/city/size directly when there is exactly 1 unique winner on the notice,
      // or when an email/website domain unmistakably matches the company name.
      const uniqueNames = [...new Set(names.map((s) => s.trim()).filter(Boolean))];
      const isSingleWinner = uniqueNames.length === 1;

      const nameTokens = (s) =>
        String(s || '')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .replace(/\b(s\.?l\.?u\.?|s\.?l\.?|s\.?a\.?u\.?|s\.?a\.?|espana|iberica|iberia|medical|medica|laboratorios|grupo|group|soluciones|comercial|productos|suministros|distribuciones|tecnologia|sistemas|internacional|europe|europa|healthcare)\b/g, ' ')
          .replace(/[^a-z0-9\s]/g, ' ')
          .split(/\s+/)
          .filter((t) => t.length >= 4);

      for (let i = 0; i < uniqueNames.length; i++) {
        const wName = uniqueNames[i];
        const tokens = nameTokens(wName);

        const matchedEmail = isSingleWinner
          ? emails[0] ?? null
          : emails.find((e) => {
              const domain = String(e || '').split('@')[1]?.toLowerCase() || '';
              const base = domain.split('.')[0] || '';
              return base.length >= 4 && tokens.some((t) => base.includes(t) || t.includes(base));
            }) ?? null;

        const matchedWeb = isSingleWinner
          ? websites[0] ?? null
          : websites.find((w) => {
              const host = String(w || '').toLowerCase();
              return tokens.some((t) => host.includes(t));
            }) ?? null;

        const alignedNif = isSingleWinner && nifs.length === 1 ? nifs[0] : null;
        const alignedSize = isSingleWinner && sizes.length === 1 ? sizes[0] : null;
        const alignedCity = isSingleWinner && cities.length === 1 ? cities[0] : null;
        const alignedCountry =
          isSingleWinner && countries.length === 1
            ? countries[0]
            : countries.length > 0 && countries.every((c) => c === countries[0])
              ? countries[0]
              : null;
        const val = isSingleWinner
          ? totalVal ?? parseNumber(lotVals)
          : totalVal
            ? Math.round(totalVal / uniqueNames.length)
            : null;

        awards.push({
          id: `TED:${pubNum}:${i}`,
          source: 'TED',
          publication_number: pubNum,
          publication_date: pubDate,
          buyer_name: buyerName,
          buyer_city: buyerCity,
          title,
          description: desc.slice(0, 1500),
          cpv_codes: cpvs,
          total_value: val,
          winner_name: wName,
          winner_nif: alignedNif ? String(alignedNif).trim().toUpperCase() : null,
          winner_email: matchedEmail ? String(matchedEmail).trim().toLowerCase() : null,
          winner_website: matchedWeb ? String(matchedWeb).trim() : null,
          winner_city: alignedCity ? String(alignedCity).trim() : null,
          winner_country: alignedCountry ? String(alignedCountry).trim().toUpperCase() : null,
          winner_size: alignedSize ? String(alignedSize).trim().toLowerCase() : null,
          notice_url: noticeUrl,
        });
      }
    }

    if (page * pageSize >= totalCount) break;
  }

  return { awards, totalCount };
}

/**
 * Fetch currently OPEN Spain Medical Equipment (non-pharma CPV 33*) tenders
 * whose submission deadline is strictly in the future (>= todayIso).
 */
export async function fetchTedSpainOpenTenders({
  todayIso = new Date().toISOString().slice(0, 10),
  maxPages = 5,
  pageSize = 100,
} = {}) {
  const todayCompact = todayIso.replace(/-/g, '');
  const query =
    `(classification-cpv = 331* OR classification-cpv = 337* OR classification-cpv = 339*)` +
    ` AND buyer-country = ESP AND form-type = competition` +
    ` AND deadline-receipt-tender-date-lot >= ${todayCompact}`;

  const fields = [
    'publication-number',
    'notice-title',
    'buyer-name',
    'buyer-city',
    'publication-date',
    'deadline-receipt-tender-date-lot',
    'classification-cpv',
    'estimated-value-lot',
    'estimated-value-proc',
    'document-url-lot',
    'description-lot',
    'description-proc',
    'selection-criterion-description-lot',
    'award-criterion-name-lot',
  ];

  const tenders = [];
  let totalCount = 0;

  for (let page = 1; page <= maxPages; page++) {
    const data = await tedSearchPage({ query, fields, page, limit: pageSize, scope: 'ACTIVE' });
    totalCount = data.totalNoticeCount ?? totalCount;
    const notices = data.notices ?? [];
    if (!notices.length) break;

    for (const n of notices) {
      const pubNum = n['publication-number'];
      if (!pubNum) continue;

      const cpvs = [...new Set((n['classification-cpv'] ?? []).map(String))].filter(isTargetMedicalCpv);
      if (!cpvs.length) continue;

      const deadlines = (Array.isArray(n['deadline-receipt-tender-date-lot'])
        ? n['deadline-receipt-tender-date-lot']
        : [n['deadline-receipt-tender-date-lot']]
      )
        .map(parseIsoDate)
        .filter((d) => d && d >= todayIso)
        .sort();

      if (!deadlines.length) continue;

      const lots = pickSpaList(n['description-lot']).slice(0, 15);
      const docUrls = Array.isArray(n['document-url-lot'])
        ? n['document-url-lot'].filter(Boolean)
        : n['document-url-lot']
          ? [n['document-url-lot']]
          : [];
      const estVal = parseNumber(n['estimated-value-proc']) ?? parseNumber(n['estimated-value-lot']);
      const selection = [...new Set(pickSpaList(n['selection-criterion-description-lot']))];
      const awardCrit = [...new Set(pickSpaList(n['award-criterion-name-lot']))];

      tenders.push({
        id: `TED:${pubNum}`,
        source: 'TED',
        publication_number: pubNum,
        publication_date: parseIsoDate(n['publication-date']),
        deadline_date: deadlines[0],
        buyer_name: pickSpa(n['buyer-name']),
        buyer_city: pickSpa(n['buyer-city']),
        title: pickSpa(n['notice-title']),
        description: pickSpa(n['description-proc']).slice(0, 1500),
        lots,
        cpv_codes: cpvs,
        estimated_value: estVal,
        selection_criteria: selection,
        award_criteria: awardCrit,
        document_url: docUrls[0] ? String(docUrls[0]) : null,
        notice_url: `https://ted.europa.eu/es/notice/-/detail/${pubNum}`,
      });
    }

    if (page * pageSize >= totalCount) break;
  }

  return { tenders, totalCount };
}
