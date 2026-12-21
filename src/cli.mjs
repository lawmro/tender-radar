#!/usr/bin/env node
// Tender Radar CLI — Automated Spain CPV 33 Medical/Lab Tender Qualification & Outreach Engine

import { openDb, upsertAward, upsertOpenTender } from './db.mjs';
import { fetchTedSpainAwards, fetchTedSpainOpenTenders } from './ted.mjs';
import { fetchPlacspRecent } from './placsp.mjs';
import { buildSmeProfiles } from './profiler.mjs';
import { matchProfilesToTenders } from './matcher.mjs';
import { generateDraftsForMatches } from './briefs.mjs';
import { exportOutreachBundle } from './exporter.mjs';

const args = process.argv.slice(2);
const cmd = args[0] || 'run-all';

function getFlag(name, fallback) {
  const idx = args.indexOf(`--${name}`);
  if (idx === -1) return fallback;
  return args[idx + 1] ?? true;
}

const todayIso = String(getFlag('today', new Date().toISOString().slice(0, 10)));
const awardPages = Number(getFlag('award-pages', 8));
const openPages = Number(getFlag('open-pages', 4));
const placspPages = Number(getFlag('placsp-pages', 2));
const minWins = Number(getFlag('min-wins', 2));
const minScore = Number(getFlag('min-score', 45));
const maxCompanies = Number(getFlag('max-companies', 50));
const region = getFlag('region', null);
const fresh = args.includes('--fresh');
const useAi = args.includes('--ai');
const skipPlacsp = args.includes('--skip-placsp');

const db = openDb();

async function runIngest() {
  if (fresh) {
    db.exec('DELETE FROM awards; DELETE FROM open_tenders;');
  }
  console.log(`[1/4] Fetching Spain CPV 33 (non-pharma) past awards from EU TED API v3 (up to ${awardPages} pages)...`);
  const { awards: tedAwards, totalCount: totalAwards } = await fetchTedSpainAwards({
    sinceDate: '20250101',
    maxPages: awardPages,
  });
  for (const a of tedAwards) upsertAward(db, a);
  console.log(`      Saved ${tedAwards.length} TED award records (API reports ${totalAwards} total notices since 2025-01-01).`);

  console.log(`[1/4] Fetching currently OPEN Spain CPV 33 tenders from EU TED API v3 (deadline >= ${todayIso})...`);
  const { tenders: tedOpen, totalCount: totalOpen } = await fetchTedSpainOpenTenders({
    todayIso,
    maxPages: openPages,
  });
  for (const t of tedOpen) upsertOpenTender(db, t);
  console.log(`      Saved ${tedOpen.length} open TED tenders (API reports ${totalOpen} active notices).`);

  if (!skipPlacsp) {
    console.log(`[1/4] Fetching below-threshold Spain CPV 33 notices from official PLACSP ATOM feeds (${placspPages} pages/feed)...`);
    try {
      const { openTenders: pOpen, awards: pAwards } = await fetchPlacspRecent({
        todayIso,
        maxPagesPerFeed: placspPages,
      });
      for (const t of pOpen) upsertOpenTender(db, t);
      for (const a of pAwards) upsertAward(db, a);
      console.log(`      Saved ${pOpen.length} open PLACSP tenders + ${pAwards.length} PLACSP award records.`);
    } catch (err) {
      console.warn(`      PLACSP feed warning (continuing with TED data): ${err.message}`);
    }
  }
}

function runProfile() {
  console.log(`[2/4] Profiling repeat-winning Spanish medical SMEs (minWins=${minWins}, region=${region || 'ALL'}, excluding multinationals)...`);
  const profiles = buildSmeProfiles(db, { minWins, excludeLarge: true, region });
  const withEmail = profiles.filter((p) => Boolean(p.email)).length;
  console.log(`      Built ${profiles.length} repeat-winning SME profiles (${withEmail} already include an official TED procurement email).`);
  return profiles;
}

function runMatch() {
  console.log(`[3/4] Matching profiled SMEs to currently OPEN tenders (minScore=${minScore}, maxCompanies=${maxCompanies})...`);
  const matches = matchProfilesToTenders(db, { todayIso, minScore, maxCompanies });
  const withEmail = matches.filter((m) => Boolean(m.profile.email)).length;
  console.log(`      Matched ${matches.length} repeat SMEs to live open tenders (${withEmail} with official email ready).`);
  return matches;
}

async function runExport() {
  console.log(`[4/4] Generating Spanish Go/No-Go briefs & outreach drafts (AI=${useAi ? 'Gemini' : 'deterministic'})...`);
  const draftStats = await generateDraftsForMatches(db, { todayIso, useAi });
  const exp = exportOutreachBundle(db, {
    todayIso,
    title: region
      ? `Tender Radar — ${region.toUpperCase()} Medical & Lab (CPV 33)`
      : 'Tender Radar España — Medical & Lab (CPV 33)',
  });
  console.log(`      Exported ${exp.count} briefs & outreach rows (${exp.withEmailCount} with official email, ${draftStats.aiEnriched} Gemini-enriched).`);
  console.log(`      CSV:       ${exp.csvPath}`);
  console.log(`      Dashboard: ${exp.indexPath}`);
  console.log(`      Playbook:  ${exp.playbookPath}`);
}

try {
  if (cmd === 'ingest') {
    await runIngest();
  } else if (cmd === 'profile') {
    runProfile();
  } else if (cmd === 'match') {
    runMatch();
  } else if (cmd === 'export') {
    await runExport();
  } else if (cmd === 'run-all') {
    await runIngest();
    runProfile();
    runMatch();
    await runExport();
  } else {
    console.error(`Unknown command: ${cmd}. Use: ingest | profile | match | export | run-all`);
    process.exit(1);
  }
} finally {
  db.close();
}
