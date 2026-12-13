import type { GoogleGenAI } from '@google/genai';
import type { ConnectorBatchResult } from './academic.ts';
import type { RetrievedRecord } from '../types.ts';
import { fetchWithTimeout, isSafePublicHttpUrl, stripMarkup, truncateText } from './utils.ts';

export async function searchWebWithGrounding(
  ai: GoogleGenAI,
  question: string
): Promise<ConnectorBatchResult> {
  const started = Date.now();
  const records: Omit<RetrievedRecord, 'evidenceId'>[] = [];
  const errors: string[] = [];

  let isRateLimited = false;

  // 1. Primary Web Search via Gemini Google Search Grounding (built-in with GEMINI_API_KEY)
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Conduct an objective, multi-perspective web and scholarly fact search for the question: "${question}". Summarize key established facts, scholarly consensus, institutional data, and major disagreements concisely in plain text.`,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const summaryText = (response.text ?? '').trim();
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const seenUrls = new Set<string>();

    for (const chunk of chunks) {
      const uri = chunk.web?.uri;
      const title = chunk.web?.title;
      if (!uri || !isSafePublicHttpUrl(uri) || seenUrls.has(uri)) continue;
      seenUrls.add(uri);
      records.push({
        connector: 'Web Search (Gemini Grounding)',
        sourceType: 'institution',
        title: stripMarkup(title || uri),
        authors: 'Web Source via Google Search Grounding',
        year: 'Current Web',
        venueOrCollection: new URL(uri).hostname.replace(/^www\./, ''),
        snippet: truncateText(
          summaryText || `Grounded web source retrieved for "${question}".`,
          480
        ),
        url: uri,
      });
      if (records.length >= 4) break;
    }
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'Gemini Google Search grounding failed';
    if (rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED')) {
      isRateLimited = true;
      errors.push('Google Search Grounding rate-limited on current quota (optional TAVILY_API_KEY can supplement web search).');
    } else {
      errors.push('Gemini Google Search grounding unavailable for this request.');
    }
  }

  // 2. Optional Tavily Search API enrichment if TAVILY_API_KEY is configured
  if (process.env.TAVILY_API_KEY) {
    try {
      const tavilyRes = await fetchWithTimeout('https://api.tavily.com/search', {
        method: 'POST',
        timeoutMs: 7000,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: process.env.TAVILY_API_KEY,
          query: question,
          search_depth: 'basic',
          max_results: 3,
        }),
      });
      if (tavilyRes.ok) {
        const tavilyData = (await tavilyRes.json()) as {
          results?: { title?: string; url?: string; content?: string }[];
        };
        for (const r of tavilyData.results ?? []) {
          if (!r.url || !r.title || !isSafePublicHttpUrl(r.url)) continue;
          records.push({
            connector: 'Web Search (Gemini Grounding)',
            sourceType: 'institution',
            title: stripMarkup(r.title),
            authors: 'Tavily Web Search',
            year: 'Current Web',
            venueOrCollection: new URL(r.url).hostname.replace(/^www\./, ''),
            snippet: truncateText(stripMarkup(r.content || r.title), 480),
            url: r.url,
          });
        }
      }
    } catch (err) {
      errors.push(err instanceof Error ? err.message : 'Tavily search error');
    }
  }

  return {
    status: {
      name: 'Web Search (Gemini Grounding)',
      status:
        records.length > 0
          ? 'ok'
          : isRateLimited
          ? 'rate_limited'
          : errors.length > 0
          ? 'unavailable'
          : 'empty',
      resultCount: records.length,
      durationMs: Date.now() - started,
      message: errors.length > 0 && records.length === 0 ? errors.join('; ') : undefined,
    },
    records,
  };
}
