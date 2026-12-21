# Tender Radar España — Medical & Lab Equipment (CPV 33)

Automated public-tender qualification and proof-first B2B outreach engine built on official, keyless open data:

- **EU TED Search API v3** (`api.ted.europa.eu/v3/notices/search`): pulls 2025–2026 Spanish medical/lab equipment (`CPV 331*`, `337*`, `339*`, excluding `336*` pharma) past award notices (including official SME flags, Spanish NIFs, and procurement contact emails) + currently open tenders.
- **Spain PLACSP ATOM Feeds** (`contrataciondelsectorpublico.gob.es`): pulls below-threshold open Spanish medical tenders (`Estado = PUB`) missed by EU TED.

## Quick Start

```bash
npm install
npm test
npm run run-all
```

Outputs generated in `output/`:
- `output/outreach.csv` — Ranked repeat-winning Spanish medical SMEs matched to live open tenders, with exact past win, fit signal, potential blocker, official tender URL, and ready-to-send Spanish email subject/body (ready to import into Instantly, Smartlead, or Apollo).
- `output/index.html` — Visual overview table of all matched SMEs and links to each brief.
- `output/briefs/*.html` — Standalone, dark-mode Spanish **Go/No-Go** preliminary brief pages ready to deploy directly to Vercel.

## Optional Flags

```bash
# Run with Gemini 2.5 Flash email sharpening (requires GEMINI_API_KEY in env)
node src/cli.mjs run-all --ai

# Deeper scan (more historical award pages & PLACSP pages)
node src/cli.mjs run-all --award-pages 15 --open-pages 6 --placsp-pages 5 --max-companies 80
```
