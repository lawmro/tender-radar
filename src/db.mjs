// Local SQLite storage using Node 24's built-in node:sqlite
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_DB_PATH = path.resolve(
  import.meta.dirname,
  '../data/tender-radar.sqlite'
);

export function openDb(dbPath = DEFAULT_DB_PATH) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS awards (
      id TEXT PRIMARY KEY,
      source TEXT NOT NULL,
      publication_number TEXT NOT NULL,
      publication_date TEXT,
      buyer_name TEXT,
      buyer_city TEXT,
      title TEXT,
      description TEXT,
      cpv_codes TEXT,            -- JSON array of 8-digit CPV strings
      total_value REAL,
      winner_name TEXT NOT NULL,
      winner_nif TEXT,
      winner_email TEXT,
      winner_website TEXT,
      winner_city TEXT,
      winner_country TEXT,
      winner_size TEXT,
      notice_url TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS open_tenders (
      id TEXT PRIMARY KEY,
      source TEXT NOT NULL,      -- 'TED' | 'PLACSP'
      publication_number TEXT NOT NULL,
      publication_date TEXT,
      deadline_date TEXT,        -- YYYY-MM-DD (earliest future deadline)
      buyer_name TEXT,
      buyer_city TEXT,
      title TEXT NOT NULL,
      description TEXT,
      lots_json TEXT,            -- JSON array of lot descriptions
      cpv_codes TEXT,            -- JSON array of 8-digit CPV strings
      estimated_value REAL,
      selection_criteria TEXT,   -- JSON array of selection/solvency criteria
      award_criteria TEXT,       -- JSON array of award criteria
      document_url TEXT,
      notice_url TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sme_profiles (
      company_key TEXT PRIMARY KEY,
      company_name TEXT NOT NULL,
      nif TEXT,
      email TEXT,
      website TEXT,
      city TEXT,
      is_sme INTEGER DEFAULT 0,
      win_count INTEGER NOT NULL,
      total_won_value REAL DEFAULT 0,
      avg_won_value REAL DEFAULT 0,
      min_won_value REAL DEFAULT 0,
      max_won_value REAL DEFAULT 0,
      top_cpvs TEXT,             -- JSON array of { cpv, count }
      keywords TEXT,             -- JSON array of extracted domain terms
      recent_wins_json TEXT,     -- JSON array of recent award summaries
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY,
      company_key TEXT NOT NULL,
      tender_id TEXT NOT NULL,
      score REAL NOT NULL,
      matched_cpvs TEXT,         -- JSON array
      matched_keywords TEXT,     -- JSON array
      fit_signal TEXT,
      potential_blocker TEXT,
      reference_win_json TEXT,
      email_subject TEXT,
      email_body TEXT,
      brief_slug TEXT,
      ai_enriched INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(company_key, tender_id)
    );
  `);
  return db;
}

export function upsertAward(db, award) {
  const stmt = db.prepare(`
    INSERT INTO awards (
      id, source, publication_number, publication_date, buyer_name, buyer_city,
      title, description, cpv_codes, total_value, winner_name, winner_nif,
      winner_email, winner_website, winner_city, winner_country, winner_size, notice_url
    ) VALUES (
      @id, @source, @publication_number, @publication_date, @buyer_name, @buyer_city,
      @title, @description, @cpv_codes, @total_value, @winner_name, @winner_nif,
      @winner_email, @winner_website, @winner_city, @winner_country, @winner_size, @notice_url
    )
    ON CONFLICT(id) DO UPDATE SET
      winner_email = COALESCE(excluded.winner_email, awards.winner_email),
      winner_website = COALESCE(excluded.winner_website, awards.winner_website),
      winner_size = COALESCE(excluded.winner_size, awards.winner_size),
      total_value = COALESCE(excluded.total_value, awards.total_value)
  `);
  stmt.run({
    id: award.id,
    source: award.source,
    publication_number: award.publication_number,
    publication_date: award.publication_date ?? null,
    buyer_name: award.buyer_name ?? null,
    buyer_city: award.buyer_city ?? null,
    title: award.title ?? null,
    description: award.description ?? null,
    cpv_codes: JSON.stringify(award.cpv_codes ?? []),
    total_value: award.total_value ?? null,
    winner_name: award.winner_name,
    winner_nif: award.winner_nif ?? null,
    winner_email: award.winner_email ?? null,
    winner_website: award.winner_website ?? null,
    winner_city: award.winner_city ?? null,
    winner_country: award.winner_country ?? null,
    winner_size: award.winner_size ?? null,
    notice_url: award.notice_url ?? null,
  });
}

export function upsertOpenTender(db, tender) {
  const stmt = db.prepare(`
    INSERT INTO open_tenders (
      id, source, publication_number, publication_date, deadline_date,
      buyer_name, buyer_city, title, description, lots_json, cpv_codes,
      estimated_value, selection_criteria, award_criteria, document_url, notice_url
    ) VALUES (
      @id, @source, @publication_number, @publication_date, @deadline_date,
      @buyer_name, @buyer_city, @title, @description, @lots_json, @cpv_codes,
      @estimated_value, @selection_criteria, @award_criteria, @document_url, @notice_url
    )
    ON CONFLICT(id) DO UPDATE SET
      deadline_date = excluded.deadline_date,
      estimated_value = COALESCE(excluded.estimated_value, open_tenders.estimated_value),
      document_url = COALESCE(excluded.document_url, open_tenders.document_url),
      selection_criteria = excluded.selection_criteria,
      award_criteria = excluded.award_criteria
  `);
  stmt.run({
    id: tender.id,
    source: tender.source,
    publication_number: tender.publication_number,
    publication_date: tender.publication_date ?? null,
    deadline_date: tender.deadline_date ?? null,
    buyer_name: tender.buyer_name ?? null,
    buyer_city: tender.buyer_city ?? null,
    title: tender.title,
    description: tender.description ?? null,
    lots_json: JSON.stringify(tender.lots ?? []),
    cpv_codes: JSON.stringify(tender.cpv_codes ?? []),
    estimated_value: tender.estimated_value ?? null,
    selection_criteria: JSON.stringify(tender.selection_criteria ?? []),
    award_criteria: JSON.stringify(tender.award_criteria ?? []),
    document_url: tender.document_url ?? null,
    notice_url: tender.notice_url ?? null,
  });
}
