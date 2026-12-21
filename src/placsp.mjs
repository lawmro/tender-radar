// Official Spain PLACSP (Plataforma de Contratación del Sector Público) ATOM/XML parser
// Captures BELOW-THRESHOLD open tenders (Estado = PUB) and recent awards missed by EU TED

import { XMLParser } from 'fast-xml-parser';
import { isTargetMedicalCpv, parseIsoDate, parseNumber } from './ted.mjs';

export const PLACSP_FEEDS = [
  'https://contrataciondelsectorpublico.gob.es/sindicacion/sindicacion_643/licitacionesPerfilesContratanteCompleto3.atom',
  'https://contrataciondelsectorpublico.gob.es/sindicacion/sindicacion_1044/PlataformasAgregadasSinMenores.atom',
];

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  isArray: (name) =>
    [
      'entry',
      'link',
      'ProcurementProjectLot',
      'RequiredCommodityClassification',
      'TenderResult',
      'AwardingCriterion',
      'TechnicalEvaluationMeasure',
    ].includes(name),
});

function textOf(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (typeof node === 'object' && '#text' in node) return String(node['#text']);
  return '';
}

function asArray(v) {
  if (!v) return [];
  return Array.isArray(v) ? v : [v];
}

function extractCpvs(project, lots) {
  const codes = new Set();
  for (const c of asArray(project?.RequiredCommodityClassification)) {
    const code = textOf(c?.ItemClassificationCode).replace(/\D/g, '');
    if (code) codes.add(code);
  }
  for (const lot of asArray(lots)) {
    for (const c of asArray(lot?.ProcurementProject?.RequiredCommodityClassification)) {
      const code = textOf(c?.ItemClassificationCode).replace(/\D/g, '');
      if (code) codes.add(code);
    }
  }
  return [...codes].filter(isTargetMedicalCpv);
}

/**
 * Parse a single PLACSP ATOM XML document into open medical tenders (PUB) and awards (ADJ/RES).
 */
export function parsePlacspFeedXml(xmlText, todayIso = new Date().toISOString().slice(0, 10)) {
  const parsed = xmlParser.parse(xmlText);
  const feed = parsed?.feed;
  if (!feed) return { openTenders: [], awards: [], nextUrl: null };

  const links = asArray(feed.link);
  const nextLink = links.find((l) => l?.['@_rel'] === 'next');
  const nextUrl = nextLink?.['@_href'] ?? null;

  const openTenders = [];
  const awards = [];

  for (const entry of asArray(feed.entry)) {
    const cfs = entry?.ContractFolderStatus;
    if (!cfs) continue;

    const status = textOf(cfs.ContractFolderStatusCode).trim().toUpperCase();
    const project = cfs.ProcurementProject;
    const lots = asArray(cfs.ProcurementProjectLot);
    const cpvs = extractCpvs(project, lots);
    if (!cpvs.length) continue;

    const folderId = textOf(cfs.ContractFolderID) || textOf(entry.id);
    const title = textOf(entry.title) || textOf(project?.Name);
    const entryLinks = asArray(entry.link);
    const detailUrl = entryLinks[0]?.['@_href'] ?? null;
    const buyerParty = cfs.LocatedContractingParty?.Party;
    const buyerName = textOf(buyerParty?.PartyName?.Name);
    const buyerCity = textOf(buyerParty?.PostalAddress?.CityName);
    const estVal =
      parseNumber(textOf(project?.BudgetAmount?.EstimatedOverallContractAmount)) ??
      parseNumber(textOf(project?.BudgetAmount?.TaxExclusiveAmount)) ??
      parseNumber(textOf(project?.BudgetAmount?.TotalAmount));
    const updatedDate = parseIsoDate(textOf(entry.updated));

    if (status === 'PUB') {
      const endDate = parseIsoDate(
        textOf(cfs.TenderingProcess?.TenderSubmissionDeadlinePeriod?.EndDate)
      );
      if (!endDate || endDate < todayIso) continue;

      const lotTitles = lots
        .map((l) => textOf(l?.ProcurementProject?.Name))
        .filter(Boolean)
        .slice(0, 15);

      const awardCriteria = asArray(cfs.TenderingTerms?.AwardingTerms?.AwardingCriterion)
        .map((c) => textOf(c?.Description))
        .filter(Boolean);

      openTenders.push({
        id: `PLACSP:${folderId}`,
        source: 'PLACSP',
        publication_number: folderId,
        publication_date: updatedDate,
        deadline_date: endDate,
        buyer_name: buyerName,
        buyer_city: buyerCity,
        title,
        description: textOf(entry.summary).slice(0, 1500),
        lots: lotTitles,
        cpv_codes: cpvs,
        estimated_value: estVal,
        selection_criteria: [],
        award_criteria: [...new Set(awardCriteria)],
        document_url: detailUrl,
        notice_url: detailUrl,
      });
    } else if (status === 'ADJ' || status === 'RES') {
      const results = asArray(cfs.TenderResult);
      for (let i = 0; i < results.length; i++) {
        const tr = results[i];
        const party = tr?.WinningParty;
        const wName = textOf(party?.PartyName?.Name).trim();
        if (!wName) continue;

        const wNif = asArray(party?.PartyIdentification)
          .map((p) => textOf(p?.ID))
          .find(Boolean);
        const isSmeFlag = textOf(tr?.SMEAwardedIndicator).toLowerCase();
        const winVal =
          parseNumber(textOf(tr?.AwardedTenderedProject?.LegalMonetaryTotal?.TaxExclusiveAmount)) ??
          parseNumber(textOf(tr?.AwardedTenderedProject?.LegalMonetaryTotal?.PayableAmount)) ??
          estVal;

        awards.push({
          id: `PLACSP:${folderId}:${i}`,
          source: 'PLACSP',
          publication_number: folderId,
          publication_date: parseIsoDate(textOf(tr?.AwardDate)) ?? updatedDate,
          buyer_name: buyerName,
          buyer_city: buyerCity,
          title,
          description: textOf(entry.summary).slice(0, 1500),
          cpv_codes: cpvs,
          total_value: winVal,
          winner_name: wName,
          winner_nif: wNif ? wNif.trim().toUpperCase() : null,
          winner_email: null,
          winner_website: null,
          winner_city: null,
          winner_country: 'ESP',
          winner_size: isSmeFlag === 'true' ? 'sme' : null,
          notice_url: detailUrl,
        });
      }
    }
  }

  return { openTenders, awards, nextUrl };
}

/**
 * Walk recent pages of PLACSP ATOM feeds (most recent first) to capture live below-threshold Spanish medical tenders.
 */
export async function fetchPlacspRecent({
  todayIso = new Date().toISOString().slice(0, 10),
  maxPagesPerFeed = 3,
} = {}) {
  const allOpen = [];
  const allAwards = [];

  for (const startUrl of PLACSP_FEEDS) {
    let url = startUrl;
    for (let page = 0; page < maxPagesPerFeed && url; page++) {
      const res = await fetch(url, {
        headers: { Accept: 'application/atom+xml, application/xml, text/xml' },
      });
      if (!res.ok) break;
      const xml = await res.text();
      const { openTenders, awards, nextUrl } = parsePlacspFeedXml(xml, todayIso);
      allOpen.push(...openTenders);
      allAwards.push(...awards);
      url = nextUrl;
    }
  }

  return { openTenders: allOpen, awards: allAwards };
}
