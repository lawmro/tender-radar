// Deduplicates past award winners into clean repeat-bidding Spanish SME profiles

const LARGE_MULTINATIONAL_PATTERNS = [
  'SIEMENS', 'PHILIPS', 'MEDTRONIC', 'JOHNSON & JOHNSON', 'JOHNSON AND JOHNSON',
  'ROCHE', 'ABBOTT', 'BOSTON SCIENTIFIC', 'STRYKER', 'BECTON DICKINSON',
  'GE HEALTHCARE', 'GENERAL ELECTRIC', 'FRESENIUS', 'B. BRAUN', 'B BRAUN', 'BBRAUN',
  'BAXTER', 'DRAGER', 'DRAEGER', 'OLYMPUS', 'ALCON', 'ZIMMER', 'BIOMET',
  'NOVARTIS', 'PFIZER', 'SANOFI', 'MERCK', 'MSD', 'GSK', 'GLAXO', 'ASTRAZENECA',
  'CARDINAL HEALTH', 'SMITH & NEPHEW', 'SMITH AND NEPHEW', 'WERFEN', 'GRIFOLS',
  'HARTMANN', '3M ESPA', 'CANON MEDICAL', 'FUJIFILM', 'MINDRAY', 'TELEFLEX',
  'CONVATEC', 'COLOPLAST', 'BIOTRONIK', 'EDWARDS LIFESCIENCES', 'TERUMO',
  'GETINGE', 'MAQUET', 'HILL-ROM', 'HILLROM', 'KARL STORZ', 'CARL ZEISS',
  'ZEISS', 'LEICA', 'THERMO FISHER', 'BECKMAN COULTER', 'BIO-RAD', 'BIOMERIEUX',
  'SYSMEX', 'AGILENT', 'ILLUMINA', 'QIAGEN', 'PERKINELMER', 'HOLOGIC',
  'INTUITIVE SURGICAL', 'COVIDIEN', 'PALEX', 'IZASA', 'AIR LIQUIDE', 'LINDE',
  'NIPRO', 'MOLNLYCKE', 'ESSITY', 'MEDLINE', 'OWENS & MINOR', 'HALYARD',
  'VARIAN', 'ELEKTA', 'RADIOMETER', 'MASIMO', 'NIHON KOHDEN', 'BIONET',
  'SHIMADZU', 'PENTAX', 'COOK MEDICAL', 'W.L. GORE', 'WL GORE', 'SORIN',
  'LIVANOVA', 'ST. JUDE', 'ORTHO CLINICAL', 'DIASORIN', 'SEBIA', 'MENARINI',
  'CHIESI', 'TEVA', 'SANDOZ', 'ACCORD HEALTHCARE', 'JANSSEN', 'BAYER',
  'BOEHRINGER', 'ELI LILLY', 'AMGEN', 'BRISTOL MYERS', 'TAKEDA', 'ABBVIE',
  'ARJO', 'DEPUY', 'ETHICON', 'SYNTHES', 'CORDIS', 'C.R. BARD', 'BARD DE ESPA',
  'ECOLAB',
];

const SPANISH_STOP_WORDS = new Set([
  'para', 'como', 'entre', 'sobre', 'desde', 'hasta', 'donde', 'cuando', 'mediante',
  'segun', 'cada', 'todo', 'toda', 'todos', 'todas', 'otro', 'otra', 'otros', 'otras',
  'este', 'esta', 'estos', 'estas', 'unos', 'unas', 'unos', 'del', 'las', 'los', 'con',
  'sin', 'por', 'que', 'una', 'uno', 'sus', 'mas', 'menos', 'muy', 'bien',
  // Generic procurement boilerplate words
  'espana', 'spain', 'suministro', 'suministros', 'adquisicion', 'contratacion',
  'contrato', 'contratos', 'acuerdo', 'marco', 'expediente', 'procedimiento',
  'abierto', 'lote', 'lotes', 'servicio', 'servicios', 'hospital', 'hospitalario',
  'hospitalaria', 'universitario', 'universitaria', 'clinico', 'clinica', 'centro',
  'centros', 'sanitario', 'sanitaria', 'sanitarios', 'sanitarias', 'salud', 'gerencia',
  'area', 'sector', 'direccion', 'general', 'consorcio', 'consorci', 'instituto',
  'fundacion', 'agencia', 'junta', 'comunidad', 'gobierno', 'ayuntamiento',
  'diputacion', 'universidad', 'destino', 'destinado', 'destinados', 'necesarios',
  'necesarias', 'material', 'materiales', 'producto', 'productos', 'equipo', 'equipos',
  'equipamiento', 'aparatos', 'instrumentos', 'dispositivos', 'elementos', 'diversos',
  'diversas', 'varios', 'varias', 'medico', 'medica', 'medicos', 'medicas',
  'sanitario', 'general', 'anual', 'meses', 'anos', 'garantia', 'mantenimiento',
  'instalacion', 'formacion', 'puesta', 'marcha', 'retirada', 'antiguos', 'uso',
  'unico', 'unicos', 'desechable', 'desechables', 'fungible', 'fungibles',
  'consumible', 'consumibles', 'articulo', 'lcsp', 'sujeto', 'regulacion', 'armonizada',
  'asistencia', 'atencion', 'primaria', 'especializada', 'dependientes', 'integrados',
  'red', 'publica', 'publico', 'andaluz', 'catala', 'valenciana', 'madrid', 'barcelona',
  'sevilla', 'valencia', 'zaragoza', 'malaga', 'bilbao', 'murcia', 'alicante',
  'coruna', 'granada', 'tenerife', 'palma', 'oviedo', 'santander', 'vigo', 'cadiz',
  // PLACSP XML summary labels & regional admin boilerplate
  'importe', 'licitacion', 'organo', 'estado', 'salut', 'servei', 'sergas', 'osakidetza',
  'sescam', 'sermas', 'sacyl', 'sespa', 'ibsalut', 'anterior', 'posterior', 'otros',
  'otras', 'generalitat', 'diputacio', 'conselleria', 'departamento', 'provincia',
  'implante', 'implantes', 'quirurgico', 'quirurgica', 'quirurgicos', 'quirurgicas',
  'adjudicacion', 'licitador', 'pliego', 'tecnico', 'tecnica', 'tecnicos', 'tecnicas',
]);

export function stripAccents(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function normalizeNif(raw) {
  if (!raw) return null;
  const cleaned = stripAccents(raw)
    .toUpperCase()
    .replace(/^ES[-_\s]?/, '')
    .replace(/[^A-Z0-9]/g, '');
  // Standard Spanish CIF/NIF is 9 chars (e.g. B87871422, A28123456)
  if (/^[A-HJ-NP-SUVW]\d{7}[0-9A-J]$/.test(cleaned) || /^\d{8}[A-Z]$/.test(cleaned)) {
    return cleaned;
  }
  return cleaned.length >= 8 && cleaned.length <= 12 ? cleaned : null;
}

export function normalizeCompanyName(raw) {
  return stripAccents(raw)
    .toUpperCase()
    .replace(/\b(S\.?L\.?U\.?|S\.?L\.?|S\.?A\.?U\.?|S\.?A\.?|S\.?L\.?L\.?|SOCIEDAD LIMITADA|SOCIEDAD ANONIMA|UNIPERSONAL|S\.?COOP\.?|ESPAÑA|ESPANA|IBERIA|IBERICA)\b/g, ' ')
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isExcludedLargeCorp(companyName, winnerSize) {
  if (winnerSize === 'large') return true;
  const upper = stripAccents(companyName).toUpperCase();
  return LARGE_MULTINATIONAL_PATTERNS.some((pat) => upper.includes(pat));
}

export function extractDomainKeywords(texts, limit = 15) {
  const counts = new Map();
  for (const t of texts) {
    const tokens = stripAccents(t)
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/);
    for (const tok of tokens) {
      if (tok.length < 4 || /^\d+$/.test(tok)) continue;
      if (SPANISH_STOP_WORDS.has(tok)) continue;
      counts.set(tok, (counts.get(tok) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([word]) => word);
}

const BARCELONA_MUNICIPALITIES = [
  'barcelona', 'hospitalet', 'badalona', 'sabadell', 'terrassa', 'sant cugat',
  'cornella', 'esplugues', 'rubi', 'cerdanyola', 'granollers', 'mataro',
  'sant joan despi', 'sant just', 'sant boi', 'barbera', 'mollet', 'martorell',
  'igualada', 'manresa', 'el prat', 'prat de llobregat', 'molins de rei',
  'sant feliu', 'montcada', 'parets', 'ripollet', 'santa perpetua', 'viladecans',
  'gava', 'castelldefels', 'llica', 'vic', 'palau-solita', 'palau solita',
  'sant quirze', 'sentmenat', 'la roca', 'roca del valles', 'sant fruitos',
  'abrera', 'olesa', 'cardedeu', 'caldes de montbui', 'arenys', 'premia',
  'masnou', 'sitges', 'vilanova i la geltru', 'vilafranca', 'canovelles',
  'franqueses', 'sant andreu de la barca', 'palleja', 'polinya', 'castellar del valles',
  'santa coloma', 'vilassar', 'argentona', 'cabrera de mar', 'alella', 'tiana', 'montgat',
  'sallent', 'esparguera', 'esparreguera', 'vallirana', 'corbera', 'cervello',
];

const BARCELONA_NIF_PREFIXES = new Set([
  '08', '58', '59', '60', '61', '62', '63', '64', '65', '66', '67',
]);

export function isBarcelonaLocation(city, nif) {
  const normCity = stripAccents(city || '').toLowerCase().trim();
  if (normCity) {
    return BARCELONA_MUNICIPALITIES.some((m) =>
      new RegExp(`(^|[^a-z])${m.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}([^a-z]|$)`).test(normCity)
    );
  }
  const cleanNif = normalizeNif(nif);
  if (cleanNif && BARCELONA_NIF_PREFIXES.has(cleanNif.slice(1, 3))) {
    return true;
  }
  return false;
}

export function buildSmeProfiles(db, { minWins = 2, excludeLarge = true, region = null } = {}) {
  const rows = db.prepare('SELECT * FROM awards ORDER BY publication_date DESC').all();

  // Pass 1: learn verified NIFs per normalized company name from single-winner notices
  const nameToNif = new Map();
  for (const row of rows) {
    const nif = normalizeNif(row.winner_nif);
    const normName = normalizeCompanyName(row.winner_name);
    if (nif && normName && !nameToNif.has(normName)) {
      nameToNif.set(normName, nif);
    }
  }

  const groups = new Map();

  for (const row of rows) {
    // Skip non-Spanish companies if winner_country is explicitly foreign
    if (row.winner_country && row.winner_country !== 'ESP') continue;
    if (excludeLarge && isExcludedLargeCorp(row.winner_name, row.winner_size)) continue;

    const normName = normalizeCompanyName(row.winner_name);
    const nif = normalizeNif(row.winner_nif) ?? (normName ? nameToNif.get(normName) ?? null : null);
    if (!nif && !normName) continue;

    const key = nif ? `NIF:${nif}` : `NAME:${normName}`;
    let g = groups.get(key);
    if (!g) {
      g = {
        company_key: key,
        company_name: row.winner_name,
        nif: nif ?? null,
        email: null,
        website: null,
        city: null,
        is_sme: 0,
        pubNumbers: new Set(),
        values: [],
        cpvCounts: new Map(),
        texts: [],
        recentWins: [],
      };
      groups.set(key, g);
    }

    // Prefer longer, cleaner display name and fill missing contact fields
    if (row.winner_name.length > g.company_name.length && g.company_name.length < 10) {
      g.company_name = row.winner_name;
    }
    if (!g.email && row.winner_email && row.winner_email.includes('@')) {
      g.email = row.winner_email.replace(/\.coom$/i, '.com').replace(/\.eess$/i, '.es');
    }
    if (!g.website && row.winner_website) {
      g.website = row.winner_website;
    }
    if (!g.city && row.winner_city) {
      g.city = row.winner_city;
    }
    if (row.winner_size === 'sme' || row.winner_size === 'micro' || row.winner_size === 'small' || row.winner_size === 'medium') {
      g.is_sme = 1;
    }

    // Count distinct publication numbers so multi-lot wins on one tender don't inflate repeat count
    if (!g.pubNumbers.has(row.publication_number)) {
      g.pubNumbers.add(row.publication_number);
      if (row.total_value != null && row.total_value > 0) {
        g.values.push(row.total_value);
      }
      g.recentWins.push({
        publication_number: row.publication_number,
        publication_date: row.publication_date,
        buyer_name: row.buyer_name,
        buyer_city: row.buyer_city,
        title: row.title,
        description: (row.description || '').slice(0, 300),
        total_value: row.total_value,
        cpv_codes: JSON.parse(row.cpv_codes || '[]'),
        notice_url: row.notice_url,
      });
    }

    const cpvs = JSON.parse(row.cpv_codes || '[]');
    for (const c of cpvs) {
      g.cpvCounts.set(c, (g.cpvCounts.get(c) ?? 0) + 1);
    }
    if (row.title) g.texts.push(row.title);
    if (row.description) g.texts.push(row.description);
  }

  db.exec('DELETE FROM sme_profiles;');
  const insertStmt = db.prepare(`
    INSERT INTO sme_profiles (
      company_key, company_name, nif, email, website, city, is_sme,
      win_count, total_won_value, avg_won_value, min_won_value, max_won_value,
      top_cpvs, keywords, recent_wins_json
    ) VALUES (
      @company_key, @company_name, @nif, @email, @website, @city, @is_sme,
      @win_count, @total_won_value, @avg_won_value, @min_won_value, @max_won_value,
      @top_cpvs, @keywords, @recent_wins_json
    )
  `);

  const profiles = [];
  for (const g of groups.values()) {
    const winCount = g.pubNumbers.size;
    if (winCount < minWins) continue;
    if (region && region.toLowerCase() === 'barcelona' && !isBarcelonaLocation(g.city, g.nif)) {
      continue;
    }

    const totalVal = g.values.reduce((a, b) => a + b, 0);
    const avgVal = g.values.length ? Math.round(totalVal / g.values.length) : 0;
    const minVal = g.values.length ? Math.min(...g.values) : 0;
    const maxVal = g.values.length ? Math.max(...g.values) : 0;
    const topCpvs = [...g.cpvCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([cpv, count]) => ({ cpv, count }));
    const keywords = extractDomainKeywords(g.texts, 18);

    const profile = {
      company_key: g.company_key,
      company_name: g.company_name,
      nif: g.nif,
      email: g.email,
      website: g.website,
      city: g.city,
      is_sme: g.is_sme,
      win_count: winCount,
      total_won_value: Math.round(totalVal),
      avg_won_value: avgVal,
      min_won_value: Math.round(minVal),
      max_won_value: Math.round(maxVal),
      top_cpvs: JSON.stringify(topCpvs),
      keywords: JSON.stringify(keywords),
      recent_wins_json: JSON.stringify(g.recentWins.slice(0, 5)),
    };

    insertStmt.run(profile);
    profiles.push(profile);
  }

  return profiles.sort(
    (a, b) =>
      Number(Boolean(b.email)) - Number(Boolean(a.email)) ||
      b.is_sme - a.is_sme ||
      b.win_count - a.win_count
  );
}
