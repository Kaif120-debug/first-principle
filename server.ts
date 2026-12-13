import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { researchDb } from './server/db.ts';
import { runLiveResearchPipeline } from './server/researchWorkflow.ts';
import type { EngineHealthStatus } from './server/types.ts';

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
    const rawMessage =
      err instanceof Error ? err.message : 'Unexpected research engine error.';
    if (
      rawMessage.includes('PERMISSION_DENIED') ||
      rawMessage.includes('API_KEY_INVALID')
    ) {
      res.status(403).json({
        error:
          'GEMINI_API_KEY was rejected by the provider. Verify the secret in Settings > Secrets.',
      });
      return;
    }
    if (
      rawMessage.includes('RESOURCE_EXHAUSTED') ||
      rawMessage.includes('429')
    ) {
      res.status(429).json({
        error:
          'Gemini API rate limit or quota was temporarily reached. Please retry shortly.',
      });
      return;
    }
    res.status(500).json({ error: rawMessage });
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
