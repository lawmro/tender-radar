import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb, upsertAward, upsertOpenTender } from '../src/db.mjs';
import { isTargetMedicalCpv } from '../src/ted.mjs';
import { parsePlacspFeedXml } from '../src/placsp.mjs';
import {
  buildSmeProfiles,
  isBarcelonaLocation,
  isExcludedLargeCorp,
  normalizeNif,
} from '../src/profiler.mjs';
import { matchProfilesToTenders, scoreMatch } from '../src/matcher.mjs';
import { buildDeterministicDraft } from '../src/briefs.mjs';
import { csvEscape } from '../src/exporter.mjs';

test('isTargetMedicalCpv accepts 331/337/339 and rejects 336 pharma', () => {
  assert.equal(isTargetMedicalCpv('33191000'), true);
  assert.equal(isTargetMedicalCpv('33141125'), true);
  assert.equal(isTargetMedicalCpv('33700000'), true);
  assert.equal(isTargetMedicalCpv('33600000'), false);
  assert.equal(isTargetMedicalCpv('33690000'), false);
  assert.equal(isTargetMedicalCpv('72000000'), false);
});

test('normalizeNif strips ES prefixes and punctuation cleanly', () => {
  assert.equal(normalizeNif('ES-B87871422'), 'B87871422');
  assert.equal(normalizeNif(' b-87871422 '), 'B87871422');
  assert.equal(normalizeNif(''), null);
});

test('isExcludedLargeCorp filters multinationals and large flag', () => {
  assert.equal(isExcludedLargeCorp('Siemens Healthcare S.L.U.', 'sme'), true);
  assert.equal(isExcludedLargeCorp('Medtronic Iberica S.A.', null), true);
  assert.equal(isExcludedLargeCorp('Acme MedTech S.L.', 'large'), true);
  assert.equal(isExcludedLargeCorp('Steelco España Soluciones Integrales en Esterilización S.L.', 'sme'), false);
});

test('end-to-end profiling, matching, and Spanish email draft generation on in-memory SQLite', () => {
  const db = openDb(':memory:');

  upsertAward(db, {
    id: 'TED:100-2025:0',
    source: 'TED',
    publication_number: '100-2025',
    publication_date: '2025-03-10',
    buyer_name: 'Hospital Universitario La Paz',
    buyer_city: 'Madrid',
    title: 'Suministro de equipos de esterilización y desinfectacuñas',
    description: 'Autoclaves y lavadoras desinfectadoras para quirófano',
    cpv_codes: ['33191000'],
    total_value: 250000,
    winner_name: 'Iberia Esterilización Médica S.L.',
    winner_nif: 'B87871422',
    winner_email: 'licitaciones@iberiaesterilizacion.es',
    winner_website: 'https://iberiaesterilizacion.es',
    winner_city: 'Madrid',
    winner_country: 'ESP',
    winner_size: 'sme',
    notice_url: 'https://ted.europa.eu/es/notice/-/detail/100-2025',
  });

  upsertAward(db, {
    id: 'TED:200-2026:0',
    source: 'TED',
    publication_number: '200-2026',
    publication_date: '2026-06-15',
    buyer_name: 'Hospital Clínico San Carlos',
    buyer_city: 'Madrid',
    title: 'Suministro de autoclaves de esterilización hospitalaria',
    description: 'Esterilizadores de vapor y validación de ciclos',
    cpv_codes: ['33191000'],
    total_value: 310000,
    winner_name: 'Iberia Esterilización Médica SL',
    winner_nif: 'ESB87871422',
    winner_email: null,
    winner_website: null,
    winner_city: 'Madrid',
    winner_country: 'ESP',
    winner_size: 'sme',
    notice_url: 'https://ted.europa.eu/es/notice/-/detail/200-2026',
  });

  // Excluded multinational should not appear in SME profiles
  upsertAward(db, {
    id: 'TED:300-2026:0',
    source: 'TED',
    publication_number: '300-2026',
    publication_date: '2026-07-01',
    buyer_name: 'Hospital General',
    buyer_city: 'Madrid',
    title: 'Autoclaves',
    description: 'Esterilización',
    cpv_codes: ['33191000'],
    total_value: 500000,
    winner_name: 'Siemens Healthcare S.L.',
    winner_nif: 'B11111111',
    winner_email: 'siemens@example.com',
    winner_website: null,
    winner_city: 'Madrid',
    winner_country: 'ESP',
    winner_size: 'large',
    notice_url: 'https://ted.europa.eu/es/notice/-/detail/300-2026',
  });

  upsertOpenTender(db, {
    id: 'TED:900-2026',
    source: 'TED',
    publication_number: '900-2026',
    publication_date: '2026-11-28',
    deadline_date: '2026-12-18',
    buyer_name: 'Hospital Universitario Ramón y Cajal',
    buyer_city: 'Madrid',
    title: 'España – Aparatos de esterilización – Suministro de autoclaves y desinfectacuñas',
    description: 'Suministro e instalación de equipos de esterilización para central',
    lots: ['Lote 1: Autoclaves de vapor', 'Lote 2: Lavadoras desinfectadoras'],
    cpv_codes: ['33191000'],
    estimated_value: 420000,
    selection_criteria: ['Cifra anual de negocio'],
    award_criteria: ['Precio', 'Calidad técnica'],
    document_url: 'https://contrataciondelestado.es/example',
    notice_url: 'https://ted.europa.eu/es/notice/-/detail/900-2026',
  });

  const profiles = buildSmeProfiles(db, { minWins: 2 });
  assert.equal(profiles.length, 1);
  assert.equal(profiles[0].nif, 'B87871422');
  assert.equal(profiles[0].win_count, 2);
  assert.equal(profiles[0].email, 'licitaciones@iberiaesterilizacion.es');

  const matches = matchProfilesToTenders(db, { todayIso: '2026-11-30', minScore: 45 });
  assert.equal(matches.length, 1);
  assert.ok(matches[0].score >= 70, `Expected high score, got ${matches[0].score}`);
  assert.match(matches[0].potential_blocker, /Cifra anual de negocio/);

  const draft = buildDeterministicDraft({
    profile: profiles[0],
    tender: matches[0].tender,
    match: matches[0],
    todayIso: '2026-11-30',
  });
  assert.match(draft.subject, /2026-12-18/);
  assert.match(draft.body, /250 €/);
  assert.match(draft.body, /baja/i);
  db.close();
});

test('scoreMatch rejects tenders closing in fewer than 4 days', () => {
  const res = scoreMatch(
    {
      top_cpvs: JSON.stringify([{ cpv: '33191000', count: 2 }]),
      keywords: JSON.stringify(['esterilizacion']),
      min_won_value: 100000,
      max_won_value: 300000,
      city: 'Madrid',
      recent_wins_json: '[]',
    },
    {
      cpv_codes: JSON.stringify(['33191000']),
      title: 'Esterilización',
      description: 'Autoclaves',
      lots_json: '[]',
      estimated_value: 200000,
      buyer_city: 'Madrid',
      deadline_date: '2026-12-02',
      selection_criteria: '[]',
      award_criteria: '[]',
      source: 'TED',
    },
    '2026-11-30'
  );
  assert.equal(res, null);
});

test('parsePlacspFeedXml extracts PUB medical tender and skips non-medical/pharma', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
  <feed xmlns="http://www.w3.org/2005/Atom">
    <link rel="next" href="https://contrataciondelestado.es/next.atom"/>
    <entry>
      <id>entry-1</id>
      <title>Suministro de ecógrafos portátiles</title>
      <summary>Importe: 85000 EUR; Estado: PUB</summary>
      <updated>2026-11-30T10:00:00+01:00</updated>
      <link href="https://contrataciondelestado.es/wps/poc?id=123"/>
      <ContractFolderStatus>
        <ContractFolderID>EXP-2026-01</ContractFolderID>
        <ContractFolderStatusCode>PUB</ContractFolderStatusCode>
        <LocatedContractingParty>
          <Party>
            <PartyName><Name>Servicio Andaluz de Salud</Name></PartyName>
            <PostalAddress><CityName>Sevilla</CityName></PostalAddress>
          </Party>
        </LocatedContractingParty>
        <ProcurementProject>
          <Name>Suministro de ecógrafos portátiles</Name>
          <BudgetAmount><EstimatedOverallContractAmount>85000</EstimatedOverallContractAmount></BudgetAmount>
          <RequiredCommodityClassification><ItemClassificationCode>33112200</ItemClassificationCode></RequiredCommodityClassification>
        </ProcurementProject>
        <TenderingProcess>
          <TenderSubmissionDeadlinePeriod><EndDate>2026-12-20</EndDate></TenderSubmissionDeadlinePeriod>
        </TenderingProcess>
      </ContractFolderStatus>
    </entry>
  </feed>`;
  const parsed = parsePlacspFeedXml(xml, '2026-11-30');
  assert.equal(parsed.nextUrl, 'https://contrataciondelestado.es/next.atom');
  assert.equal(parsed.openTenders.length, 1);
  assert.equal(parsed.openTenders[0].publication_number, 'EXP-2026-01');
  assert.equal(parsed.openTenders[0].estimated_value, 85000);
});

test('csvEscape quotes commas, quotes, and newlines properly', () => {
  assert.equal(csvEscape('simple'), 'simple');
  assert.equal(csvEscape('a, "b"\nc'), '"a, ""b""\nc"');
});

test('isBarcelonaLocation matches Barcelona province cities & NIFs without false Madrid hits', () => {
  assert.equal(isBarcelonaLocation('Sant Cugat del Vallès', 'B12345678'), true);
  assert.equal(isBarcelonaLocation('Manresa', 'A08564502'), true);
  assert.equal(isBarcelonaLocation(null, 'B62989264'), true);
  assert.equal(isBarcelonaLocation('San Sebastián de los Reyes', 'B59078071'), false);
  assert.equal(isBarcelonaLocation('San Vicente del Raspeig', 'B53123456'), false);
  assert.equal(isBarcelonaLocation('Vic', 'B59000001'), true);
  assert.equal(isBarcelonaLocation('Madrid', 'B87871422'), false);
});
