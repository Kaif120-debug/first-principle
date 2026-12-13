import type { ConnectorStatus, RetrievedRecord } from '../types.ts';
import {
  fetchWithTimeout,
  reconstructOpenAlexAbstract,
  stripMarkup,
  truncateText,
} from './utils.ts';

export interface ConnectorBatchResult {
  status: ConnectorStatus;
  records: Omit<RetrievedRecord, 'evidenceId'>[];
}

export async function searchOpenAlex(query: string): Promise<ConnectorBatchResult> {
  const started = Date.now();
  try {
    const params = new URLSearchParams({
      search: query,
      'per-page': '4',
      select: 'id,doi,title,publication_year,authorships,primary_location,abstract_inverted_index',
    });
    if (process.env.OPENALEX_API_KEY) {
      params.set('api_key', process.env.OPENALEX_API_KEY);
    }
    if (process.env.OPENALEX_MAILTO) {
      params.set('mailto', process.env.OPENALEX_MAILTO);
    }

    const res = await fetchWithTimeout(
      `https://api.openalex.org/works?${params.toString()}`,
      { timeoutMs: 7500 }
    );

    if (res.status === 429 || res.status === 401 || res.status === 403) {
      return {
        status: {
          name: 'OpenAlex',
          status: 'rate_limited',
          resultCount: 0,
          durationMs: Date.now() - started,
          message:
            'OpenAlex rate-limited shared requests (add optional OPENALEX_API_KEY for dedicated quota).',
        },
        records: [],
      };
    }

    if (!res.ok) {
      return {
        status: {
          name: 'OpenAlex',
          status: 'unavailable',
          resultCount: 0,
          durationMs: Date.now() - started,
          message: `OpenAlex returned HTTP ${res.status}`,
        },
        records: [],
      };
    }

    const data = (await res.json()) as {
      results?: {
        id?: string;
        doi?: string | null;
        title?: string;
        publication_year?: number;
        authorships?: { author?: { display_name?: string } }[];
        primary_location?: { source?: { display_name?: string } };
        abstract_inverted_index?: Record<string, number[]> | null;
      }[];
    };

    const records: Omit<RetrievedRecord, 'evidenceId'>[] = (data.results ?? [])
      .filter((w) => w.title)
      .map((w) => {
        const authors =
          (w.authorships ?? [])
            .map((a) => a.author?.display_name)
            .filter(Boolean)
            .slice(0, 4)
            .join(', ') || 'OpenAlex Indexed Author';
        const abstract = truncateText(
          reconstructOpenAlexAbstract(w.abstract_inverted_index) ||
            `Indexed scholarly work in ${w.primary_location?.source?.display_name || 'OpenAlex'}.`
        );
        const url = w.doi || w.id || 'https://openalex.org';
        return {
          connector: 'OpenAlex',
          sourceType: 'study',
          title: stripMarkup(w.title!),
          authors,
          year: w.publication_year ? String(w.publication_year) : 'n.d.',
          venueOrCollection:
            w.primary_location?.source?.display_name || 'OpenAlex Scholarly Index',
          snippet: abstract,
          url,
          doi: w.doi ?? undefined,
        };
      });

    return {
      status: {
        name: 'OpenAlex',
        status: records.length > 0 ? 'ok' : 'empty',
        resultCount: records.length,
        durationMs: Date.now() - started,
      },
      records,
    };
  } catch (err) {
    return {
      status: {
        name: 'OpenAlex',
        status: 'unavailable',
        resultCount: 0,
        durationMs: Date.now() - started,
        message: err instanceof Error ? err.message : 'OpenAlex request failed',
      },
      records: [],
    };
  }
}

export async function searchCrossref(query: string): Promise<ConnectorBatchResult> {
  const started = Date.now();
  try {
    const params = new URLSearchParams({
      query,
      rows: '4',
      select: 'DOI,title,author,published,container-title,abstract,URL',
    });
    if (process.env.OPENALEX_MAILTO) {
      params.set('mailto', process.env.OPENALEX_MAILTO);
    }

    const res = await fetchWithTimeout(
      `https://api.crossref.org/works?${params.toString()}`,
      { timeoutMs: 8000 }
    );

    if (res.status === 429) {
      return {
        status: {
          name: 'Crossref',
          status: 'rate_limited',
          resultCount: 0,
          durationMs: Date.now() - started,
          message: 'Crossref rate limit reached',
        },
        records: [],
      };
    }

    if (!res.ok) {
      return {
        status: {
          name: 'Crossref',
          status: 'unavailable',
          resultCount: 0,
          durationMs: Date.now() - started,
          message: `Crossref returned HTTP ${res.status}`,
        },
        records: [],
      };
    }

    const data = (await res.json()) as {
      message?: {
        items?: {
          DOI?: string;
          title?: string[];
          author?: { given?: string; family?: string }[];
          published?: { 'date-parts'?: number[][] };
          'container-title'?: string[];
          abstract?: string;
          URL?: string;
        }[];
      };
    };

    const records: Omit<RetrievedRecord, 'evidenceId'>[] = (data.message?.items ?? [])
      .filter((item) => item.title?.[0] && (item.URL || item.DOI))
      .map((item) => {
        const authors =
          (item.author ?? [])
            .slice(0, 4)
            .map((a) => [a.given, a.family].filter(Boolean).join(' '))
            .filter(Boolean)
            .join(', ') || 'Crossref Registered Author';
        const year = item.published?.['date-parts']?.[0]?.[0]
          ? String(item.published['date-parts'][0][0])
          : 'n.d.';
        const venue = item['container-title']?.[0] || 'Crossref DOI Registry';
        const cleanAbstract = item.abstract ? stripMarkup(item.abstract) : '';
        const url = item.URL || `https://doi.org/${item.DOI}`;
        return {
          connector: 'Crossref',
          sourceType: 'study',
          title: stripMarkup(item.title![0]),
          authors,
          year,
          venueOrCollection: venue,
          snippet: truncateText(
            cleanAbstract || `Published in ${venue} (${year}). DOI: ${item.DOI ?? 'registered'}.`
          ),
          url,
          doi: item.DOI,
        };
      });

    return {
      status: {
        name: 'Crossref',
        status: records.length > 0 ? 'ok' : 'empty',
        resultCount: records.length,
        durationMs: Date.now() - started,
      },
      records,
    };
  } catch (err) {
    return {
      status: {
        name: 'Crossref',
        status: 'unavailable',
        resultCount: 0,
        durationMs: Date.now() - started,
        message: err instanceof Error ? err.message : 'Crossref request failed',
      },
      records: [],
    };
  }
}

export async function searchPubMed(query: string): Promise<ConnectorBatchResult> {
  const started = Date.now();
  try {
    const searchParams = new URLSearchParams({
      db: 'pubmed',
      term: query,
      retmax: '4',
      retmode: 'json',
      sort: 'relevance',
    });
    if (process.env.NCBI_API_KEY) {
      searchParams.set('api_key', process.env.NCBI_API_KEY);
    }

    const searchRes = await fetchWithTimeout(
      `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?${searchParams.toString()}`,
      { timeoutMs: 7500 }
    );
    if (!searchRes.ok) {
      return {
        status: {
          name: 'PubMed',
          status: 'unavailable',
          resultCount: 0,
          durationMs: Date.now() - started,
          message: `PubMed search returned HTTP ${searchRes.status}`,
        },
        records: [],
      };
    }

    const searchData = (await searchRes.json()) as {
      esearchresult?: { idlist?: string[] };
    };
    const ids = searchData.esearchresult?.idlist ?? [];
    if (ids.length === 0) {
      return {
        status: {
          name: 'PubMed',
          status: 'empty',
          resultCount: 0,
          durationMs: Date.now() - started,
        },
        records: [],
      };
    }

    const fetchParams = new URLSearchParams({
      db: 'pubmed',
      id: ids.join(','),
      retmode: 'xml',
    });
    if (process.env.NCBI_API_KEY) {
      fetchParams.set('api_key', process.env.NCBI_API_KEY);
    }

    const fetchRes = await fetchWithTimeout(
      `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?${fetchParams.toString()}`,
      { timeoutMs: 8000 }
    );
    if (!fetchRes.ok) {
      return {
        status: {
          name: 'PubMed',
          status: 'unavailable',
          resultCount: 0,
          durationMs: Date.now() - started,
          message: `PubMed efetch returned HTTP ${fetchRes.status}`,
        },
        records: [],
      };
    }

    const xml = await fetchRes.text();
    const articleMatches = [...xml.matchAll(/<PubmedArticle>([\s\S]*?)<\/PubmedArticle>/g)];
    const records: Omit<RetrievedRecord, 'evidenceId'>[] = [];

    for (const match of articleMatches) {
      const block = match[1];
      const pmid = block.match(/<PMID[^>]*>(\d+)<\/PMID>/)?.[1];
      const rawTitle = block.match(/<ArticleTitle>([\s\S]*?)<\/ArticleTitle>/)?.[1];
      if (!pmid || !rawTitle) continue;

      const journal =
        stripMarkup(block.match(/<Title>([\s\S]*?)<\/Title>/)?.[1] || '') ||
        'PubMed / MEDLINE';
      const year =
        block.match(/<PubDate>[\s\S]*?<Year>(\d{4})<\/Year>/)?.[1] ||
        block.match(/<MedlineDate>(\d{4})/)?.[1] ||
        'n.d.';

      const authorMatches = [...block.matchAll(/<Author[^>]*>([\s\S]*?)<\/Author>/g)]
        .slice(0, 4)
        .map((am) => {
          const fore = am[1].match(/<ForeName>([\s\S]*?)<\/ForeName>/)?.[1] || '';
          const last = am[1].match(/<LastName>([\s\S]*?)<\/LastName>/)?.[1] || '';
          return `${stripMarkup(fore)} ${stripMarkup(last)}`.trim();
        })
        .filter(Boolean);

      const abstractTexts = [...block.matchAll(/<AbstractText[^>]*>([\s\S]*?)<\/AbstractText>/g)]
        .map((ab) => stripMarkup(ab[1]))
        .filter(Boolean)
        .join(' ');

      records.push({
        connector: 'PubMed',
        sourceType: 'study',
        title: stripMarkup(rawTitle),
        authors: authorMatches.join(', ') || 'PubMed Indexed Authors',
        year,
        venueOrCollection: journal,
        snippet: truncateText(
          abstractTexts || `Indexed biomedical/psychological record in ${journal} (PMID: ${pmid}).`
        ),
        url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
      });
    }

    return {
      status: {
        name: 'PubMed',
        status: records.length > 0 ? 'ok' : 'empty',
        resultCount: records.length,
        durationMs: Date.now() - started,
      },
      records,
    };
  } catch (err) {
    return {
      status: {
        name: 'PubMed',
        status: 'unavailable',
        resultCount: 0,
        durationMs: Date.now() - started,
        message: err instanceof Error ? err.message : 'PubMed request failed',
      },
      records: [],
    };
  }
}

export async function searchSemanticScholar(query: string): Promise<ConnectorBatchResult> {
  const started = Date.now();
  try {
    const params = new URLSearchParams({
      query,
      limit: '4',
      fields: 'title,authors,year,abstract,url,externalIds,venue',
    });
    const headers: Record<string, string> = {};
    if (process.env.SEMANTIC_SCHOLAR_API_KEY) {
      headers['x-api-key'] = process.env.SEMANTIC_SCHOLAR_API_KEY;
    }

    const res = await fetchWithTimeout(
      `https://api.semanticscholar.org/graph/v1/paper/search?${params.toString()}`,
      { timeoutMs: 7000, headers }
    );

    if (res.status === 429 || res.status === 403) {
      return {
        status: {
          name: 'Semantic Scholar',
          status: 'rate_limited',
          resultCount: 0,
          durationMs: Date.now() - started,
          message:
            'Semantic Scholar public tier rate-limited (add optional SEMANTIC_SCHOLAR_API_KEY for dedicated quota).',
        },
        records: [],
      };
    }

    if (!res.ok) {
      return {
        status: {
          name: 'Semantic Scholar',
          status: 'unavailable',
          resultCount: 0,
          durationMs: Date.now() - started,
          message: `Semantic Scholar returned HTTP ${res.status}`,
        },
        records: [],
      };
    }

    const data = (await res.json()) as {
      data?: {
        title?: string;
        authors?: { name?: string }[];
        year?: number;
        abstract?: string | null;
        url?: string;
        venue?: string;
        externalIds?: { DOI?: string };
      }[];
    };

    const records: Omit<RetrievedRecord, 'evidenceId'>[] = (data.data ?? [])
      .filter((p) => p.title && p.url)
      .map((p) => ({
        connector: 'Semantic Scholar',
        sourceType: 'study',
        title: stripMarkup(p.title!),
        authors:
          (p.authors ?? [])
            .map((a) => a.name)
            .filter(Boolean)
            .slice(0, 4)
            .join(', ') || 'Semantic Scholar Indexed Author',
        year: p.year ? String(p.year) : 'n.d.',
        venueOrCollection: p.venue || 'Semantic Scholar Graph',
        snippet: truncateText(
          p.abstract || `Indexed scholarly paper in ${p.venue || 'Semantic Scholar'}.`
        ),
        url: p.url!,
        doi: p.externalIds?.DOI,
      }));

    return {
      status: {
        name: 'Semantic Scholar',
        status: records.length > 0 ? 'ok' : 'empty',
        resultCount: records.length,
        durationMs: Date.now() - started,
      },
      records,
    };
  } catch (err) {
    return {
      status: {
        name: 'Semantic Scholar',
        status: 'unavailable',
        resultCount: 0,
        durationMs: Date.now() - started,
        message: err instanceof Error ? err.message : 'Semantic Scholar request failed',
      },
      records: [],
    };
  }
}

export async function searchArxiv(query: string): Promise<ConnectorBatchResult> {
  const started = Date.now();
  try {
    const params = new URLSearchParams({
      search_query: `all:${query}`,
      start: '0',
      max_results: '3',
    });

    const res = await fetchWithTimeout(
      `https://export.arxiv.org/api/query?${params.toString()}`,
      { timeoutMs: 9500 }
    );
    if (!res.ok) {
      return {
        status: {
          name: 'arXiv',
          status: 'unavailable',
          resultCount: 0,
          durationMs: Date.now() - started,
          message: `arXiv returned HTTP ${res.status}`,
        },
        records: [],
      };
    }

    const xml = await res.text();
    const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
    const records: Omit<RetrievedRecord, 'evidenceId'>[] = [];

    for (const entry of entries) {
      const block = entry[1];
      const rawId = block.match(/<id>([\s\S]*?)<\/id>/)?.[1]?.trim();
      const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/)?.[1];
      if (!rawId || !rawTitle) continue;

      const summary = stripMarkup(
        block.match(/<summary>([\s\S]*?)<\/summary>/)?.[1] || ''
      );
      const publishedYear =
        block.match(/<published>(\d{4})/)?.[1] || 'n.d.';
      const authors = [...block.matchAll(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>[\s\S]*?<\/author>/g)]
        .slice(0, 4)
        .map((m) => stripMarkup(m[1]))
        .filter(Boolean)
        .join(', ');

      const canonicalUrl = rawId.replace(/^http:\/\//, 'https://');
      records.push({
        connector: 'arXiv',
        sourceType: 'study',
        title: stripMarkup(rawTitle),
        authors: authors || 'arXiv Preprint Authors',
        year: publishedYear,
        venueOrCollection: 'arXiv Preprint Archive',
        snippet: truncateText(summary || 'arXiv technical preprint.'),
        url: canonicalUrl,
      });
    }

    return {
      status: {
        name: 'arXiv',
        status: records.length > 0 ? 'ok' : 'empty',
        resultCount: records.length,
        durationMs: Date.now() - started,
      },
      records,
    };
  } catch (err) {
    return {
      status: {
        name: 'arXiv',
        status: 'unavailable',
        resultCount: 0,
        durationMs: Date.now() - started,
        message: err instanceof Error ? err.message : 'arXiv request failed',
      },
      records: [],
    };
  }
}
