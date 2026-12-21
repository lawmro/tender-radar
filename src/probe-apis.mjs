// Focused live API schema probe: recent 2025-2026 TED v3 + first 25KB of PLACSP ATOM

const TED_URL = 'https://api.ted.europa.eu/v3/notices/search';
const PLACSP_URL =
  'https://contrataciondelsectorpublico.gob.es/sindicacion/sindicacion_643/licitacionesPerfilesContratanteCompleto3.atom';

async function probeTed(label, body) {
  const res = await fetch(TED_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  console.log(`\n=== TED ${label} (HTTP ${res.status}, total=${data.totalNoticeCount}) ===`);
  if (data.notices) {
    console.log(JSON.stringify(data.notices.slice(0, 2), null, 2));
  } else {
    console.log(JSON.stringify(data, null, 2));
  }
}

async function probePlacspSample() {
  const controller = new AbortController();
  const res = await fetch(PLACSP_URL, {
    headers: { Accept: 'application/atom+xml, application/xml, text/xml' },
    signal: controller.signal,
  });
  console.log(`\n=== PLACSP ATOM (HTTP ${res.status}) ===`);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  while (buf.length < 15000) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
  }
  controller.abort();
  console.log(buf.slice(0, 3500));
}

await probeTed('RECENT AWARDS (2025-2026)', {
  query: 'classification-cpv = 33* AND buyer-country = ESP AND form-type = result AND publication-date >= 20250101',
  fields: [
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
  ],
  limit: 3,
  page: 1,
  scope: 'ALL',
});

await probeTed('LIVE OPEN TENDERS (deadline >= today)', {
  query: 'classification-cpv = 33* AND buyer-country = ESP AND form-type = competition AND publication-date >= 20260901',
  fields: [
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
    'contract-duration-period-lot',
  ],
  limit: 3,
  page: 1,
  scope: 'ACTIVE',
});

try {
  await probePlacspSample();
} catch (err) {
  if (err.name !== 'AbortError') console.error('PLACSP err:', err.message);
}
