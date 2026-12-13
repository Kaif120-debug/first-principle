import type { ConnectorBatchResult } from './academic.ts';
import type { RetrievedRecord } from '../types.ts';
import { fetchWithTimeout, stripMarkup, truncateText } from './utils.ts';

export async function searchStanfordEncyclopedia(
  query: string
): Promise<ConnectorBatchResult> {
  const started = Date.now();
  try {
    const params = new URLSearchParams({ query });
    const res = await fetchWithTimeout(
      `https://plato.stanford.edu/search/searcher.py?${params.toString()}`,
      { timeoutMs: 8500 }
    );

    if (!res.ok) {
      return {
        status: {
          name: 'Stanford Encyclopedia of Philosophy',
          status: 'unavailable',
          resultCount: 0,
          durationMs: Date.now() - started,
          message: `SEP returned HTTP ${res.status}`,
        },
        records: [],
      };
    }

    const html = await res.text();
    const seenSlugs = new Set<string>();
    const entryLinks: { slug: string; url: string; titleHint: string }[] = [];

    const matches = [
      ...html.matchAll(
        /href="[^"]*entry=\/entries\/([a-z0-9-]+)\/[^"]*"[^>]*>([^<]+)</gi
      ),
    ];

    for (const m of matches) {
      const slug = m[1];
      const text = stripMarkup(m[2]);
      if (!slug || seenSlugs.has(slug)) continue;
      if (text.startsWith('http')) continue;
      seenSlugs.add(slug);
      entryLinks.push({
        slug,
        url: `https://plato.stanford.edu/entries/${slug}/`,
        titleHint: text,
      });
      if (entryLinks.length >= 3) break;
    }

    // Fallback if link text was URL
    if (entryLinks.length === 0) {
      for (const m of matches) {
        const slug = m[1];
        if (!slug || seenSlugs.has(slug)) continue;
        seenSlugs.add(slug);
        entryLinks.push({
          slug,
          url: `https://plato.stanford.edu/entries/${slug}/`,
          titleHint: slug.replace(/-/g, ' '),
        });
        if (entryLinks.length >= 3) break;
      }
    }

    const records: Omit<RetrievedRecord, 'evidenceId'>[] = [];
    for (const entry of entryLinks.slice(0, 2)) {
      try {
        const entryRes = await fetchWithTimeout(entry.url, { timeoutMs: 6000 });
        if (!entryRes.ok) continue;
        const entryHtml = await entryRes.text();

        const h1Title =
          stripMarkup(entryHtml.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || '') ||
          entry.titleHint;
        const pubInfo = stripMarkup(
          entryHtml.match(/<div id="pubinfo"[^>]*>([\s\S]*?)<\/div>/i)?.[1] || ''
        );
        const yearMatch = pubInfo.match(/\b(19|20)\d{2}\b/g);
        const year = yearMatch ? yearMatch[yearMatch.length - 1] : 'SEP Archive';

        const preamble = stripMarkup(
          entryHtml.match(/<div id="preamble"[^>]*>([\s\S]*?)<\/div>/i)?.[1] || ''
        );
        const author = stripMarkup(
          entryHtml.match(/<meta name="citation_author" content="([^"]+)"/i)?.[1] ||
            entryHtml.match(/<div id="article-copyright"[\s\S]*?<a[^>]*>([^<]+)<\/a>/i)?.[1] ||
            'Stanford Encyclopedia of Philosophy Contributors'
        );

        records.push({
          connector: 'Stanford Encyclopedia of Philosophy',
          sourceType: 'philosophical_work',
          title: `${h1Title} (Stanford Encyclopedia of Philosophy)`,
          authors: author,
          year,
          venueOrCollection: 'Stanford Encyclopedia of Philosophy',
          snippet: truncateText(
            preamble || `Peer-reviewed philosophical reference entry on ${h1Title}.`
          ),
          url: entry.url,
        });
      } catch {
        records.push({
          connector: 'Stanford Encyclopedia of Philosophy',
          sourceType: 'philosophical_work',
          title: `${entry.titleHint} (Stanford Encyclopedia of Philosophy)`,
          authors: 'Stanford Encyclopedia of Philosophy',
          year: 'SEP Archive',
          venueOrCollection: 'Stanford Encyclopedia of Philosophy',
          snippet: `Stanford Encyclopedia of Philosophy entry matching "${query}".`,
          url: entry.url,
        });
      }
    }

    return {
      status: {
        name: 'Stanford Encyclopedia of Philosophy',
        status: records.length > 0 ? 'ok' : 'empty',
        resultCount: records.length,
        durationMs: Date.now() - started,
      },
      records,
    };
  } catch (err) {
    return {
      status: {
        name: 'Stanford Encyclopedia of Philosophy',
        status: 'unavailable',
        resultCount: 0,
        durationMs: Date.now() - started,
        message: err instanceof Error ? err.message : 'SEP request failed',
      },
      records: [],
    };
  }
}

export async function searchProjectGutenberg(
  query: string
): Promise<ConnectorBatchResult> {
  const started = Date.now();
  try {
    const params = new URLSearchParams({ query });
    const res = await fetchWithTimeout(
      `https://www.gutenberg.org/ebooks/search/?${params.toString()}`,
      { timeoutMs: 8500 }
    );

    if (!res.ok) {
      return {
        status: {
          name: 'Project Gutenberg',
          status: 'unavailable',
          resultCount: 0,
          durationMs: Date.now() - started,
          message: `Project Gutenberg returned HTTP ${res.status}`,
        },
        records: [],
      };
    }

    const html = await res.text();
    const bookMatches = [
      ...html.matchAll(
        /href="(\/ebooks\/\d+)"[\s\S]*?<span class="title">([^<]+)<\/span>(?:[\s\S]*?<span class="subtitle">([^<]+)<\/span>)?/g
      ),
    ];

    const records: Omit<RetrievedRecord, 'evidenceId'>[] = [];
    const seen = new Set<string>();

    for (const m of bookMatches) {
      const path = m[1];
      const title = stripMarkup(m[2]);
      const author = m[3] ? stripMarkup(m[3]) : 'Classical Primary Author';
      if (!path || !title || seen.has(path)) continue;
      seen.add(path);

      records.push({
        connector: 'Project Gutenberg',
        sourceType: 'book',
        title,
        authors: author,
        year: 'Public Domain Edition',
        venueOrCollection: 'Project Gutenberg Digital Library',
        snippet: `Full primary-text public domain volume "${title}" by ${author} available in Project Gutenberg.`,
        url: `https://www.gutenberg.org${path}`,
      });
      if (records.length >= 3) break;
    }

    return {
      status: {
        name: 'Project Gutenberg',
        status: records.length > 0 ? 'ok' : 'empty',
        resultCount: records.length,
        durationMs: Date.now() - started,
      },
      records,
    };
  } catch (err) {
    return {
      status: {
        name: 'Project Gutenberg',
        status: 'unavailable',
        resultCount: 0,
        durationMs: Date.now() - started,
        message: err instanceof Error ? err.message : 'Project Gutenberg request failed',
      },
      records: [],
    };
  }
}

export async function searchReligiousTexts(
  query: string
): Promise<ConnectorBatchResult> {
  const started = Date.now();
  const records: Omit<RetrievedRecord, 'evidenceId'>[] = [];
  const errors: string[] = [];

  const [quranOutcome, bibleOutcome] = await Promise.allSettled([
    (async () => {
      const params = new URLSearchParams({
        q: query,
        size: '2',
        language: 'en',
      });
      const res = await fetchWithTimeout(
        `https://api.quran.com/api/v4/search?${params.toString()}`,
        { timeoutMs: 7000 }
      );
      if (!res.ok) throw new Error(`Quran.com HTTP ${res.status}`);
      const data = (await res.json()) as {
        search?: {
          results?: {
            verse_key?: string;
            text?: string;
            translations?: { text?: string; name?: string }[];
          }[];
        };
      };
      for (const item of data.search?.results ?? []) {
        if (!item.verse_key) continue;
        const [surah, ayah] = item.verse_key.split(':');
        const translationText = stripMarkup(
          item.translations?.[0]?.text || item.text || ''
        );
        const translator = item.translations?.[0]?.name || 'English Translation';
        if (!translationText) continue;
        records.push({
          connector: 'Religious Texts (Quran.com & Bible)',
          sourceType: 'religious_text',
          title: `The Qur’an — Surah ${surah}, Verse ${ayah} (${item.verse_key})`,
          authors: `Islamic Primary Scripture (${translator})`,
          year: '7th Century CE',
          venueOrCollection: 'Quran.com API v4',
          snippet: truncateText(translationText, 500),
          url: `https://quran.com/${surah}/${ayah}`,
        });
      }
    })(),
    (async () => {
      const params = new URLSearchParams({ search: query });
      const res = await fetchWithTimeout(
        `https://bolls.life/find/YLT/?${params.toString()}`,
        { timeoutMs: 7000 }
      );
      if (!res.ok) throw new Error(`Bible text API HTTP ${res.status}`);
      const data = (await res.json()) as {
        book?: number;
        chapter?: number;
        verse?: number;
        text?: string;
      }[];
      const bookNames: Record<number, string> = {
        1: 'Genesis', 2: 'Exodus', 19: 'Psalms', 20: 'Proverbs', 21: 'Ecclesiastes',
        23: 'Isaiah', 40: 'Matthew', 41: 'Mark', 42: 'Luke', 43: 'John',
        45: 'Romans', 46: '1 Corinthians', 48: 'Galatians', 49: 'Ephesians', 59: 'James',
      };
      for (const v of (Array.isArray(data) ? data : []).slice(0, 2)) {
        if (!v.book || !v.chapter || !v.verse || !v.text) continue;
        const bookLabel = bookNames[v.book] || `Book ${v.book}`;
        records.push({
          connector: 'Religious Texts (Quran.com & Bible)',
          sourceType: 'religious_text',
          title: `The Bible — ${bookLabel} ${v.chapter}:${v.verse} (YLT)`,
          authors: 'Biblical Primary Scripture (Young’s Literal Translation)',
          year: 'Canonical Scripture',
          venueOrCollection: 'Bolls Biblical Text Archive',
          snippet: truncateText(stripMarkup(v.text), 500),
          url: `https://bolls.life/YLT/${v.book}/${v.chapter}/`,
        });
      }
    })(),
  ]);

  if (quranOutcome.status === 'rejected') {
    errors.push(
      quranOutcome.reason instanceof Error ? quranOutcome.reason.message : 'Quran API error'
    );
  }
  if (bibleOutcome.status === 'rejected') {
    errors.push(
      bibleOutcome.reason instanceof Error ? bibleOutcome.reason.message : 'Bible API error'
    );
  }

  return {
    status: {
      name: 'Religious Texts (Quran.com & Bible)',
      status:
        records.length > 0
          ? 'ok'
          : errors.length === 2
          ? 'unavailable'
          : 'empty',
      resultCount: records.length,
      durationMs: Date.now() - started,
      message: errors.length > 0 && records.length === 0 ? errors.join('; ') : undefined,
    },
    records,
  };
}

export async function searchHistoricalAndGovernment(
  query: string,
  includeGov: boolean
): Promise<ConnectorBatchResult> {
  const started = Date.now();
  const records: Omit<RetrievedRecord, 'evidenceId'>[] = [];
  const errors: string[] = [];

  const tasks: Promise<void>[] = [
    (async () => {
      const params = new URLSearchParams({
        action: 'query',
        list: 'search',
        srsearch: query,
        format: 'json',
        srlimit: '2',
      });
      const res = await fetchWithTimeout(
        `https://en.wikisource.org/w/api.php?${params.toString()}`,
        { timeoutMs: 7000 }
      );
      if (!res.ok) throw new Error(`Wikisource HTTP ${res.status}`);
      const data = (await res.json()) as {
        query?: {
          search?: { title?: string; snippet?: string; timestamp?: string }[];
        };
      };
      for (const hit of data.query?.search ?? []) {
        if (!hit.title) continue;
        records.push({
          connector: 'Historical & Government Archives',
          sourceType: 'historical_document',
          title: `${hit.title} (Wikisource Primary Text)`,
          authors: 'Wikisource Historical Document Collection',
          year: 'Historical Archive',
          venueOrCollection: 'Wikisource Primary Source Library',
          snippet: truncateText(stripMarkup(hit.snippet || hit.title)),
          url: `https://en.wikisource.org/wiki/${encodeURIComponent(
            hit.title.replace(/ /g, '_')
          )}`,
        });
      }
    })(),
    (async () => {
      const params = new URLSearchParams({
        q: `${query} AND mediatype:(texts)`,
        output: 'json',
        rows: '2',
      });
      const res = await fetchWithTimeout(
        `https://archive.org/advancedsearch.php?${params.toString()}`,
        { timeoutMs: 7500 }
      );
      if (!res.ok) throw new Error(`Internet Archive HTTP ${res.status}`);
      const data = (await res.json()) as {
        response?: {
          docs?: {
            identifier?: string;
            title?: string;
            creator?: string | string[];
            year?: string;
            description?: string | string[];
          }[];
        };
      };
      for (const doc of data.response?.docs ?? []) {
        if (!doc.identifier || !doc.title) continue;
        const creator = Array.isArray(doc.creator)
          ? doc.creator.join(', ')
          : doc.creator || 'Internet Archive Contributor';
        const desc = Array.isArray(doc.description)
          ? doc.description[0]
          : doc.description || '';
        records.push({
          connector: 'Historical & Government Archives',
          sourceType: 'historical_document',
          title: stripMarkup(doc.title),
          authors: stripMarkup(creator),
          year: doc.year ? String(doc.year) : 'Archival Text',
          venueOrCollection: 'Internet Archive Text Collection',
          snippet: truncateText(stripMarkup(desc || doc.title)),
          url: `https://archive.org/details/${encodeURIComponent(doc.identifier)}`,
        });
      }
    })(),
  ];

  if (includeGov) {
    tasks.push(
      (async () => {
        const params = new URLSearchParams({
          'conditions[term]': query,
          per_page: '2',
        });
        const res = await fetchWithTimeout(
          `https://www.federalregister.gov/api/v1/documents.json?${params.toString()}`,
          { timeoutMs: 7000 }
        );
        if (!res.ok) throw new Error(`Federal Register HTTP ${res.status}`);
        const data = (await res.json()) as {
          results?: {
            title?: string;
            publication_date?: string;
            html_url?: string;
            abstract?: string;
            agencies?: { name?: string }[];
          }[];
        };
        for (const doc of data.results ?? []) {
          if (!doc.title || !doc.html_url) continue;
          const agencies =
            (doc.agencies ?? []).map((a) => a.name).filter(Boolean).join(', ') ||
            'U.S. Federal Government';
          records.push({
            connector: 'Historical & Government Archives',
            sourceType: 'institution',
            title: stripMarkup(doc.title),
            authors: agencies,
            year: doc.publication_date?.slice(0, 4) || 'Official Record',
            venueOrCollection: 'U.S. Federal Register (federalregister.gov)',
            snippet: truncateText(stripMarkup(doc.abstract || doc.title)),
            url: doc.html_url,
          });
        }
      })()
    );
  }

  const settled = await Promise.allSettled(tasks);
  for (const outcome of settled) {
    if (outcome.status === 'rejected') {
      errors.push(
        outcome.reason instanceof Error ? outcome.reason.message : 'Archive error'
      );
    }
  }

  return {
    status: {
      name: 'Historical & Government Archives',
      status:
        records.length > 0
          ? 'ok'
          : errors.length === tasks.length
          ? 'unavailable'
          : 'empty',
      resultCount: records.length,
      durationMs: Date.now() - started,
      message: errors.length > 0 && records.length === 0 ? errors.join('; ') : undefined,
    },
    records,
  };
}
