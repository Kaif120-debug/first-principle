import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { SavedQuestionRecord } from '../src/types/inquiry.ts';
import type { LiveResearchAnswer } from './types.ts';

function getDbPathCandidates(explicitPath?: string): string[] {
  const candidates: string[] = [];
  const envPath =
    explicitPath?.trim() ||
    process.env.DB_PATH?.trim() ||
    process.env['DB-PATH']?.trim();

  if (envPath) {
    candidates.push(path.resolve(envPath));
  }

  candidates.push(path.resolve(process.cwd(), 'data', 'first_principles.db'));
  candidates.push(path.join(os.tmpdir(), 'first_principles', 'first_principles.db'));

  return [...new Set(candidates)];
}

class ResearchDatabase {
  private db: DatabaseSync;
  public readonly dbPath: string;

  constructor(explicitPath?: string) {
    const candidates = getDbPathCandidates(explicitPath);
    let openedDb: DatabaseSync | null = null;
    let chosenPath = '';
    let lastError: unknown;

    for (const candidate of candidates) {
      let tempDb: DatabaseSync | null = null;
      try {
        const dir = path.dirname(candidate);
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        tempDb = new DatabaseSync(candidate);
        tempDb.exec('PRAGMA busy_timeout = 5000;');
        tempDb.exec('PRAGMA journal_mode = WAL;');
        this.initSchema(tempDb);
        openedDb = tempDb;
        chosenPath = candidate;
        break;
      } catch (err) {
        lastError = err;
        try {
          tempDb?.close();
        } catch {
          // Ignore close cleanup failure
        }
      }
    }

    if (!openedDb) {
      throw new Error(
        `Unable to initialize SQLite database at any writable path: ${
          lastError instanceof Error ? lastError.message : 'unknown error'
        }`
      );
    }

    this.db = openedDb;
    this.dbPath = chosenPath;
  }

  private initSchema(targetDb: DatabaseSync): void {
    targetDb.exec(`
      CREATE TABLE IF NOT EXISTS researched_inquiries (
        slug TEXT PRIMARY KEY,
        question TEXT NOT NULL,
        normalized_question TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_researched_norm
        ON researched_inquiries (normalized_question);

      CREATE TABLE IF NOT EXISTS saved_questions (
        id TEXT PRIMARY KEY,
        slug TEXT,
        question TEXT NOT NULL,
        category TEXT,
        is_custom_pending INTEGER NOT NULL DEFAULT 0,
        personal_note TEXT,
        saved_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS research_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        question TEXT NOT NULL,
        disciplines_json TEXT NOT NULL,
        sources_queried INTEGER NOT NULL,
        sources_succeeded INTEGER NOT NULL,
        verified_citations INTEGER NOT NULL,
        duration_ms INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );
    `);
  }

  isHealthy(): boolean {
    try {
      const row = this.db.prepare('SELECT 1 AS ok').get() as { ok: number } | undefined;
      return row?.ok === 1;
    } catch {
      return false;
    }
  }

  saveResearchedInquiry(answer: LiveResearchAnswer): void {
    const now = new Date().toISOString();
    const normalized = answer.question.trim().toLowerCase();
    const stmt = this.db.prepare(`
      INSERT INTO researched_inquiries (slug, question, normalized_question, payload_json, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(slug) DO UPDATE SET
        question = excluded.question,
        normalized_question = excluded.normalized_question,
        payload_json = excluded.payload_json,
        updated_at = excluded.updated_at
    `);
    stmt.run(answer.slug, answer.question, normalized, JSON.stringify(answer), now, now);
  }

  getResearchedBySlug(slug: string): LiveResearchAnswer | undefined {
    const row = this.db
      .prepare('SELECT payload_json FROM researched_inquiries WHERE slug = ? LIMIT 1')
      .get(slug) as { payload_json: string } | undefined;
    if (!row) return undefined;
    try {
      return JSON.parse(row.payload_json) as LiveResearchAnswer;
    } catch {
      return undefined;
    }
  }

  findResearchedByQuestion(question: string): LiveResearchAnswer | undefined {
    const normalized = question.trim().toLowerCase();
    const row = this.db
      .prepare('SELECT payload_json FROM researched_inquiries WHERE normalized_question = ? LIMIT 1')
      .get(normalized) as { payload_json: string } | undefined;
    if (!row) return undefined;
    try {
      return JSON.parse(row.payload_json) as LiveResearchAnswer;
    } catch {
      return undefined;
    }
  }

  listResearched(limit = 50): LiveResearchAnswer[] {
    const safeLimit = Math.min(Math.max(1, Number(limit) || 50), 100);
    const rows = this.db
      .prepare('SELECT payload_json FROM researched_inquiries ORDER BY updated_at DESC LIMIT ?')
      .all(safeLimit) as { payload_json: string }[];
    const items: LiveResearchAnswer[] = [];
    for (const row of rows) {
      try {
        items.push(JSON.parse(row.payload_json) as LiveResearchAnswer);
      } catch {
        // Skip malformed row
      }
    }
    return items;
  }

  logResearchRun(entry: {
    question: string;
    disciplines: string[];
    sourcesQueried: number;
    sourcesSucceeded: number;
    verifiedCitations: number;
    durationMs: number;
  }): void {
    this.db
      .prepare(`
        INSERT INTO research_logs (
          question, disciplines_json, sources_queried, sources_succeeded, verified_citations, duration_ms, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        entry.question,
        JSON.stringify(entry.disciplines),
        entry.sourcesQueried,
        entry.sourcesSucceeded,
        entry.verifiedCitations,
        entry.durationMs,
        new Date().toISOString()
      );
  }

  listSavedQuestions(): SavedQuestionRecord[] {
    const rows = this.db
      .prepare(`
        SELECT id, slug, question, category, is_custom_pending, personal_note, saved_at
        FROM saved_questions
        ORDER BY saved_at DESC
      `)
      .all() as {
        id: string;
        slug: string | null;
        question: string;
        category: string | null;
        is_custom_pending: number;
        personal_note: string | null;
        saved_at: string;
      }[];

    return rows.map((row) => ({
      id: row.id,
      slug: row.slug ?? undefined,
      question: row.question,
      category: row.category ?? undefined,
      isCustomPending: row.is_custom_pending === 1,
      personalNote: row.personal_note ?? undefined,
      savedAt: row.saved_at,
    }));
  }

  saveQuestion(input: {
    slug?: string;
    question: string;
    category?: string;
    isCustomPending?: boolean;
    personalNote?: string;
  }): SavedQuestionRecord[] {
    const cleanQuestion = input.question.trim();
    const existing = this.db
      .prepare(
        'SELECT id FROM saved_questions WHERE (? IS NOT NULL AND slug = ?) OR lower(trim(question)) = lower(?) LIMIT 1'
      )
      .get(input.slug ?? null, input.slug ?? null, cleanQuestion) as { id: string } | undefined;

    if (!existing) {
      const id = `saved-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      this.db
        .prepare(`
          INSERT INTO saved_questions (id, slug, question, category, is_custom_pending, personal_note, saved_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          id,
          input.slug ?? null,
          cleanQuestion,
          input.category ?? null,
          input.isCustomPending ? 1 : 0,
          input.personalNote ?? null,
          new Date().toISOString()
        );
    }

    return this.listSavedQuestions();
  }

  updateSavedNote(id: string, personalNote: string): SavedQuestionRecord[] {
    this.db
      .prepare('UPDATE saved_questions SET personal_note = ? WHERE id = ?')
      .run(personalNote, id);
    return this.listSavedQuestions();
  }

  removeSavedQuestion(id: string): SavedQuestionRecord[] {
    this.db.prepare('DELETE FROM saved_questions WHERE id = ?').run(id);
    return this.listSavedQuestions();
  }
}

export const researchDb = new ResearchDatabase();
