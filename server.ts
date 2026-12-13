import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { researchDb } from './server/db.ts';
import {
  type ResearchStage,
  runLiveResearchPipeline,
} from './server/researchWorkflow.ts';
import type { EngineHealthStatus, LiveResearchAnswer } from './server/types.ts';

interface ResearchJobRecord {
  jobId: string;
  question: string;
  normalizedQuestion: string;
  status: 'running' | 'completed' | 'failed';
  stage: ResearchStage;
  createdAt: number;
  updatedAt: number;
  result?: LiveResearchAnswer;
  error?: string;
}

const researchJobs = new Map<string, ResearchJobRecord>();

function cleanupExpiredJobs(): void {
  const cutoff = Date.now() - 15 * 60 * 1000;
  for (const [id, job] of researchJobs.entries()) {
    if (job.status !== 'running' && job.updatedAt < cutoff) {
      researchJobs.delete(id);
    }
  }
}

function formatResearchError(err: unknown): { status: number; error: string } {
  const rawMessage =
    err instanceof Error ? err.message : 'Unexpected research engine error.';
  if (
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('API_KEY_INVALID')
  ) {
    return {
      status: 403,
      error:
        'GEMINI_API_KEY was rejected by the provider. Verify the secret in Settings > Secrets.',
    };
  }
  if (
    rawMessage.includes('RESOURCE_EXHAUSTED') ||
    rawMessage.includes('429')
  ) {
    return {
      status: 429,
      error:
        'Gemini API rate limit or quota was temporarily reached. Please retry shortly.',
    };
  }
  return { status: 500, error: rawMessage };
}

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.use(express.json({ limit: '64kb' }));

function buildHealthStatus(): EngineHealthStatus {
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const databaseReady = researchDb.isHealthy();

  return {
    ok: geminiConfigured && databaseReady,
    geminiConfigured,
    databaseReady,
    connectors: [
      {
        name: 'Web Search (Gemini Grounding)',
        configured: geminiConfigured,
        authMode: 'api_key',
        note: geminiConfigured
          ? 'Connected via server-side GEMINI_API_KEY (plus optional TAVILY_API_KEY)'
          : 'Requires GEMINI_API_KEY in Settings > Secrets',
      },
      {
        name: 'Crossref',
        configured: true,
        authMode: 'public_api',
        note: 'Documented public REST API active',
      },
      {
        name: 'PubMed',
        configured: true,
        authMode: 'optional_key',
        note: process.env.NCBI_API_KEY
          ? 'NCBI E-utilities active with NCBI_API_KEY'
          : 'NCBI E-utilities public tier active (optional NCBI_API_KEY for higher rate limit)',
      },
      {
        name: 'arXiv',
        configured: true,
        authMode: 'public_api',
        note: 'Documented arXiv Atom API active',
      },
      {
        name: 'Stanford Encyclopedia of Philosophy',
        configured: true,
        authMode: 'public_api',
        note: 'Public SEP entry index & metadata lookup active',
      },
      {
        name: 'Project Gutenberg',
        configured: true,
        authMode: 'public_api',
        note: 'Public Gutenberg catalog search active',
      },
      {
        name: 'Religious Texts (Quran.com & Bible)',
        configured: true,
        authMode: 'public_api',
        note: 'Quran.com API v4 & Biblical primary text search active',
      },
      {
        name: 'Historical & Government Archives',
        configured: true,
        authMode: 'public_api',
        note: 'Wikisource, Internet Archive & U.S. Federal Register APIs active',
      },
      {
        name: 'OpenAlex',
        configured: Boolean(process.env.OPENALEX_API_KEY),
        authMode: 'optional_key',
        note: process.env.OPENALEX_API_KEY
          ? 'OpenAlex authenticated with OPENALEX_API_KEY'
          : 'OpenAlex public tier active (may rate-limit shared IPs without OPENALEX_API_KEY)',
      },
      {
        name: 'Semantic Scholar',
        configured: Boolean(process.env.SEMANTIC_SCHOLAR_API_KEY),
        authMode: 'optional_key',
        note: process.env.SEMANTIC_SCHOLAR_API_KEY
          ? 'Semantic Scholar authenticated with SEMANTIC_SCHOLAR_API_KEY'
          : 'Semantic Scholar public tier active (may rate-limit shared IPs without SEMANTIC_SCHOLAR_API_KEY)',
      },
    ],
  };
}

app.get('/api/health', (_req, res) => {
  res.json(buildHealthStatus());
});

app.post('/api/research/jobs', async (req, res) => {
  try {
    cleanupExpiredJobs();
    const rawQuestion = req.body?.question;
    const forceRefresh = Boolean(req.body?.forceRefresh);

    if (typeof rawQuestion !== 'string') {
      res.status(400).json({ error: 'A valid question string is required.' });
      return;
    }

    const question = rawQuestion.trim();
    if (question.length < 3 || question.length > 400) {
      res.status(400).json({
        error: 'Questions must be between 3 and 400 characters.',
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured in Settings > Secrets. Live research cannot run without it.',
      });
      return;
    }

    if (!forceRefresh) {
      const cached = researchDb.findResearchedByQuestion(question);
      if (cached) {
        const cachedJobId = `job-cached-${Date.now()}`;
        res.status(200).json({
          jobId: cachedJobId,
          status: 'completed',
          stage: 'completed',
          result: cached,
        });
        return;
      }

      const normalized = question.toLowerCase();
      for (const existing of researchJobs.values()) {
        if (
          existing.normalizedQuestion === normalized &&
          existing.status === 'running'
        ) {
          res.status(202).json({
            jobId: existing.jobId,
            status: existing.status,
            stage: existing.stage,
          });
          return;
        }
      }
    }

    const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const record: ResearchJobRecord = {
      jobId,
      question,
      normalizedQuestion: question.toLowerCase(),
      status: 'running',
      stage: 'planning',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    researchJobs.set(jobId, record);

    void runLiveResearchPipeline(question, {
      forceRefresh,
      onStageChange: (stage) => {
        record.stage = stage;
        record.updatedAt = Date.now();
      },
    })
      .then((result) => {
        record.status = 'completed';
        record.stage = 'completed';
        record.result = result;
        record.updatedAt = Date.now();
      })
      .catch((err) => {
        const formatted = formatResearchError(err);
        record.status = 'failed';
        record.error = formatted.error;
        record.updatedAt = Date.now();
      });

    res.status(202).json({
      jobId: record.jobId,
      status: record.status,
      stage: record.stage,
    });
  } catch (err) {
    const formatted = formatResearchError(err);
    res.status(formatted.status).json({ error: formatted.error });
  }
});

app.get('/api/research/jobs/:jobId', (req, res) => {
  const jobId = String(req.params.jobId || '').trim();
  const job = researchJobs.get(jobId);
  if (!job) {
    res.status(404).json({
      error: 'Research job was not found or expired. Please retry your search.',
    });
    return;
  }

  res.json({
    jobId: job.jobId,
    status: job.status,
    stage: job.stage,
    result: job.status === 'completed' ? job.result : undefined,
    error: job.status === 'failed' ? job.error : undefined,
  });
});

app.post('/api/research', async (req, res) => {
  try {
    const rawQuestion = req.body?.question;
    const forceRefresh = Boolean(req.body?.forceRefresh);

    if (typeof rawQuestion !== 'string') {
      res.status(400).json({ error: 'A valid question string is required.' });
      return;
    }

    const question = rawQuestion.trim();
    if (question.length < 3 || question.length > 400) {
      res.status(400).json({
        error: 'Questions must be between 3 and 400 characters.',
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured in Settings > Secrets. Live research cannot run without it.',
      });
      return;
    }

    const result = await runLiveResearchPipeline(question, { forceRefresh });
    res.json(result);
  } catch (err) {
    const formatted = formatResearchError(err);
    res.status(formatted.status).json({ error: formatted.error });
  }
});

app.get('/api/inquiries/researched', (_req, res) => {
  try {
    res.json({ items: researchDb.listResearched(50) });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load researched inquiries.',
    });
  }
});

app.get('/api/inquiries/researched/:slug', (req, res) => {
  try {
    const slug = String(req.params.slug || '').trim();
    const item = researchDb.getResearchedBySlug(slug);
    if (!item) {
      res.status(404).json({ error: 'Researched inquiry not found.' });
      return;
    }
    res.json(item);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Database lookup failed.',
    });
  }
});

app.get('/api/saved', (_req, res) => {
  try {
    res.json({ items: researchDb.listSavedQuestions() });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load saved questions.',
    });
  }
});

app.post('/api/saved', (req, res) => {
  try {
    const question = req.body?.question;
    if (typeof question !== 'string' || !question.trim()) {
      res.status(400).json({ error: 'Question is required.' });
      return;
    }
    const items = researchDb.saveQuestion({
      slug: typeof req.body?.slug === 'string' ? req.body.slug.slice(0, 120) : undefined,
      question: question.trim().slice(0, 400),
      category:
        typeof req.body?.category === 'string'
          ? req.body.category.slice(0, 80)
          : undefined,
      isCustomPending: Boolean(req.body?.isCustomPending),
      personalNote:
        typeof req.body?.personalNote === 'string'
          ? req.body.personalNote.slice(0, 4000)
          : undefined,
    });
    res.json({ items });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to save question.',
    });
  }
});

app.patch('/api/saved/:id', (req, res) => {
  try {
    const id = String(req.params.id || '').trim();
    const personalNote =
      typeof req.body?.personalNote === 'string'
        ? req.body.personalNote.slice(0, 4000)
        : '';
    const items = researchDb.updateSavedNote(id, personalNote);
    res.json({ items });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to update note.',
    });
  }
});

app.delete('/api/saved/:id', (req, res) => {
  try {
    const id = String(req.params.id || '').trim();
    const items = researchDb.removeSavedQuestion(id);
    res.json({ items });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to delete saved question.',
    });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FIRST PRINCIPLES server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
