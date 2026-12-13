import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  KNOWLEDGE_DISCIPLINES,
  type KnowledgeFieldId,
} from '../src/types/inquiry.ts';
import { executeAllConnectors } from './connectors/index.ts';
import { fetchWithTimeout, isSafePublicHttpUrl } from './connectors/utils.ts';
import { researchDb } from './db.ts';
import type {
  FieldInvestigation,
  LiveResearchAnswer,
  ResearchPlanFromAI,
  RetrievedRecord,
  SourceReference,
} from './types.ts';

export type ResearchStage =
  | 'planning'
  | 'searching_sources'
  | 'synthesizing'
  | 'verifying_citations'
  | 'completed';

function safeParseModelJson<T>(rawText: string | undefined, label: string): T {
  const cleaned = (rawText ?? '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) {
    throw new Error(`Research synthesis (${label}) returned an empty response.`);
  }
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    throw new Error(`Research synthesis (${label}) returned unreadable structured output.`);
  }
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured in the server environment.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function slugifyQuestion(question: string): string {
  const base = question
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 72);
  return base || `inquiry-${Date.now()}`;
}

function getDisciplineOrder(fieldId: KnowledgeFieldId): number {
  return KNOWLEDGE_DISCIPLINES.find((d) => d.id === fieldId)?.order ?? 99;
}

function getDisciplineLabel(fieldId: KnowledgeFieldId): string {
  return (
    KNOWLEDGE_DISCIPLINES.find((d) => d.id === fieldId)?.label ?? 'Philosophy'
  );
}

const VALID_FIELD_IDS = new Set<KnowledgeFieldId>(
  KNOWLEDGE_DISCIPLINES.map((d) => d.id)
);

const VALID_CATEGORIES = [
  'Relationships & Family',
  'Human Nature & Mind',
  'Society, Law & Politics',
  'Religion & Meaning',
  'Economics & Life',
] as const;

async function planQuestionResearch(
  ai: GoogleGenAI,
  question: string
): Promise<ResearchPlanFromAI> {
  const disciplineCatalog = KNOWLEDGE_DISCIPLINES.map((d) =>
    d.subfields
      ? `- ${d.id} (${d.label}): ${d.summary} Subfields: ${d.subfields.join(', ')}`
      : `- ${d.id} (${d.label}): ${d.summary}`
  ).join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Analyze this user question for FIRST PRINCIPLES: "${question}"

Evaluate ALL 12 core disciplines below:
${disciplineCatalog}

Rules:
1. Select ONLY the 2 to 8 disciplines that genuinely contribute substantive evidence or reasoning to this specific question. Do NOT force irrelevant disciplines.
2. Never exclude "philosophy" when philosophical reasoning (ethics, epistemology, metaphysics, logic, political philosophy, existentialism, philosophy of human nature, philosophy of religion, or aesthetics) is relevant.
3. Never exclude "nature_biology" (Nature and Biology) when evolutionary biology, human nature, instincts, kinship/family, gender, cooperation, morality/altruism, neurobiology, physiology, ecology, or natural systems contribute real evidence—keep it distinct from Psychology and Sociology.
4. Keep Philosophy strictly distinct from Psychology, Religion, or opinion.
5. For "philosophy", populate "subfields" with only the applicable branches from the 9 listed subfields.
6. Produce crisp, short keyword search queries (3–6 words each) suited for academic APIs (OpenAlex/Crossref/PubMed/arXiv), evolutionary/biological literature, philosophy encyclopedias/books (SEP/Gutenberg), historical archives, and religious scriptures if relevant.`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          category: {
            type: Type.STRING,
            description:
              'One of: Relationships & Family, Human Nature & Mind, Society, Law & Politics, Religion & Meaning, Economics & Life',
          },
          coreMeaning: {
            type: Type.STRING,
            description: 'Clear explanation of what the question is fundamentally asking.',
          },
          interpretations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                explanation: { type: Type.STRING },
              },
              required: ['title', 'explanation'],
            },
          },
          relevantDisciplines: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                fieldId: { type: Type.STRING },
                fieldLabel: { type: Type.STRING },
                subfields: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                searchQuery: { type: Type.STRING },
                whyRelevant: { type: Type.STRING },
              },
              required: ['fieldId', 'fieldLabel', 'searchQuery', 'whyRelevant'],
            },
          },
          academicSearchQueries: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          biologySearchQueries: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          philosophySearchQueries: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          historicalSearchQueries: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          religiousSearchQueries: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          includeBiomedical: { type: Type.BOOLEAN },
          includePhysicsMath: { type: Type.BOOLEAN },
          includeGovernmentLaw: { type: Type.BOOLEAN },
        },
        required: [
          'category',
          'coreMeaning',
          'interpretations',
          'relevantDisciplines',
          'academicSearchQueries',
          'biologySearchQueries',
          'philosophySearchQueries',
          'historicalSearchQueries',
          'religiousSearchQueries',
          'includeBiomedical',
          'includePhysicsMath',
          'includeGovernmentLaw',
        ],
      },
    },
  });

  const parsed = safeParseModelJson<ResearchPlanFromAI>(response.text, 'question analysis');
  const safeDisciplines = (parsed.relevantDisciplines ?? [])
    .filter((d) => VALID_FIELD_IDS.has(d.fieldId))
    .slice(0, 8);

  if (safeDisciplines.length === 0) {
    safeDisciplines.push(
      {
        fieldId: 'philosophy',
        fieldLabel: 'Philosophy',
        subfields: ['Epistemology', 'Ethics and morality'],
        searchQuery: question,
        whyRelevant: 'Clarifies conceptual structure and ethical reasoning.',
      },
      {
        fieldId: 'science',
        fieldLabel: 'Science',
        searchQuery: question,
        whyRelevant: 'Tests empirical claims against available evidence.',
      }
    );
  }

  const safeCategory = VALID_CATEGORIES.includes(
    parsed.category as (typeof VALID_CATEGORIES)[number]
  )
    ? parsed.category
    : 'Human Nature & Mind';

  return {
    ...parsed,
    category: safeCategory,
    relevantDisciplines: safeDisciplines.sort(
      (a, b) => getDisciplineOrder(a.fieldId) - getDisciplineOrder(b.fieldId)
    ),
  };
}

interface SynthesizedPayload {
  directAnswer: string;
  understandingTheQuestion: {
    coreMeaning: string;
    interpretations: { title: string; explanation: string }[];
  };
  fieldInvestigations: {
    fieldId: KnowledgeFieldId;
    subfields?: string[];
    coreTakeaway: string;
    findings: string;
    evidenceAndReasoning: string;
    keyThinkersAndWorks: string;
    limitationsAndDisagreements: string;
  }[];
  evidenceBreakdown: {
    established_facts: string[];
    strongly_supported: string[];
    interpretations_philosophy: string[];
    religious_beliefs: string[];
    unresolved_questions: string[];
  };
  finalConclusion: {
    summary: string;
    synthesisReasoning: string;
    certaintyBoundary: string;
  };
  citedEvidenceIds: string[];
  citationPassages: {
    evidenceId: string;
    relevantSectionOrNote: string;
  }[];
}

async function synthesizeEvidence(
  ai: GoogleGenAI,
  question: string,
  plan: ResearchPlanFromAI,
  records: RetrievedRecord[]
): Promise<SynthesizedPayload> {
  const evidenceBlock =
    records.length > 0
      ? records
          .map(
            (r) =>
              `[${r.evidenceId}] (${r.connector} | ${r.sourceType} | ${r.year})
Title: ${r.title}
Authors/Origin: ${r.authors}
Collection: ${r.venueOrCollection}
URL: ${r.url}
Excerpt/Abstract: ${r.snippet}`
          )
          .join('\n\n')
      : 'NO EXTERNAL RECORDS WERE RETRIEVED (all connectors returned empty or unavailable). Clearly state this limitation and do NOT invent any sources or citations.';

  const plannedDisciplinesBlock = plan.relevantDisciplines
    .map(
      (d) =>
        `- ${d.fieldId} (${d.fieldLabel})${
          d.subfields?.length ? ` [Subfields: ${d.subfields.join(', ')}]` : ''
        }: ${d.whyRelevant}`
    )
    .join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `You are the chief research editor of FIRST PRINCIPLES ("Understand before you believe").

QUESTION: "${question}"

SELECTED RELEVANT DISCIPLINES:
${plannedDisciplinesBlock}

RETRIEVED EVIDENCE RECORDS (cite ONLY using these exact evidenceId codes such as "E1", "E2"):
${evidenceBlock}

STRICT EDITORIAL & CITATION RULES:
1. Never invent, guess, or fabricate any book title, paper, author, verse, DOI, or URL that is NOT explicitly present in the RETRIEVED EVIDENCE RECORDS above.
2. You may reference established philosophical or historical reasoning within the prose ONLY where accurate, and in "citedEvidenceIds" / "citationPassages" list ONLY exact evidenceId strings from [${records.map((r) => r.evidenceId).join(', ')}].
3. Include ONLY the selected relevant disciplines listed above. Keep Philosophy strictly distinct from Psychology, Religion, and opinion.
4. For each discipline provide: coreTakeaway (1 sentence), findings (what the evidence/field tells us), evidenceAndReasoning (assessing source quality, agreements, and disagreements), keyThinkersAndWorks (referencing real retrieved sources where applicable), and limitationsAndDisagreements.
5. In "evidenceBreakdown", strictly separate: established_facts, strongly_supported, interpretations_philosophy, religious_beliefs, and unresolved_questions. Never present an assumption or belief as a scientific fact.
6. In "finalConclusion", provide ONE clear, defensible conclusion ("summary"), integrated reasoning ("synthesisReasoning"), and explicit "certaintyBoundary" explaining what remains uncertain or if retrieved evidence was limited.
7. Plain, intellectually rigorous prose—never generic motivational filler or flattery.`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          directAnswer: { type: Type.STRING },
          understandingTheQuestion: {
            type: Type.OBJECT,
            properties: {
              coreMeaning: { type: Type.STRING },
              interpretations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                  },
                  required: ['title', 'explanation'],
                },
              },
            },
            required: ['coreMeaning', 'interpretations'],
          },
          fieldInvestigations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                fieldId: { type: Type.STRING },
                subfields: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                coreTakeaway: { type: Type.STRING },
                findings: { type: Type.STRING },
                evidenceAndReasoning: { type: Type.STRING },
                keyThinkersAndWorks: { type: Type.STRING },
                limitationsAndDisagreements: { type: Type.STRING },
              },
              required: [
                'fieldId',
                'coreTakeaway',
                'findings',
                'evidenceAndReasoning',
                'keyThinkersAndWorks',
                'limitationsAndDisagreements',
              ],
            },
          },
          evidenceBreakdown: {
            type: Type.OBJECT,
            properties: {
              established_facts: { type: Type.ARRAY, items: { type: Type.STRING } },
              strongly_supported: { type: Type.ARRAY, items: { type: Type.STRING } },
              interpretations_philosophy: { type: Type.ARRAY, items: { type: Type.STRING } },
              religious_beliefs: { type: Type.ARRAY, items: { type: Type.STRING } },
              unresolved_questions: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'established_facts',
              'strongly_supported',
              'interpretations_philosophy',
              'religious_beliefs',
              'unresolved_questions',
            ],
          },
          finalConclusion: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              synthesisReasoning: { type: Type.STRING },
              certaintyBoundary: { type: Type.STRING },
            },
            required: ['summary', 'synthesisReasoning', 'certaintyBoundary'],
          },
          citedEvidenceIds: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          citationPassages: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                evidenceId: { type: Type.STRING },
                relevantSectionOrNote: { type: Type.STRING },
              },
              required: ['evidenceId', 'relevantSectionOrNote'],
            },
          },
        },
        required: [
          'directAnswer',
          'understandingTheQuestion',
          'fieldInvestigations',
          'evidenceBreakdown',
          'finalConclusion',
          'citedEvidenceIds',
          'citationPassages',
        ],
      },
    },
  });

  return safeParseModelJson<SynthesizedPayload>(response.text, 'evidence synthesis');
}

async function verifyUrlReachable(url: string): Promise<boolean> {
  if (!isSafePublicHttpUrl(url)) return false;
  try {
    const headRes = await fetchWithTimeout(url, {
      method: 'HEAD',
      timeoutMs: 3500,
    });
    if (headRes.ok || headRes.status === 405 || headRes.status === 403) {
      // Many scholarly hosts (Cloudflare/publishers) return 403/405 to HEAD; confirm with light GET when 405
      if (headRes.ok) return true;
    }
    const getRes = await fetchWithTimeout(url, {
      method: 'GET',
      timeoutMs: 3500,
    });
    return getRes.ok;
  } catch {
    return false;
  }
}

async function verifyAndBuildSources(
  records: RetrievedRecord[],
  citedIds: string[],
  citationPassages: { evidenceId: string; relevantSectionOrNote: string }[]
): Promise<{
  sources: SourceReference[];
  verifiedCount: number;
  unverifiedCount: number;
}> {
  const byId = new Map<string, RetrievedRecord>(
    records.map((r) => [r.evidenceId, r])
  );
  const passageById = new Map<string, string>(
    citationPassages.map((p) => [p.evidenceId, p.relevantSectionOrNote])
  );

  // Use only genuine retrieved records that exist in byId
  const selectedRecords: RetrievedRecord[] = [];
  const seen = new Set<string>();

  for (const id of citedIds) {
    const rec = byId.get(id);
    if (rec && !seen.has(rec.evidenceId)) {
      seen.add(rec.evidenceId);
      selectedRecords.push(rec);
    }
  }

  // Fallback to top retrieved records if model omitted citedEvidenceIds
  if (selectedRecords.length === 0 && records.length > 0) {
    for (const rec of records.slice(0, 8)) {
      selectedRecords.push(rec);
    }
  }

  // Verify up to 10 cited source URLs concurrently
  const toVerify = selectedRecords.slice(0, 10);
  const verificationFlags = await Promise.all(
    toVerify.map((rec) => verifyUrlReachable(rec.url))
  );

  let verifiedCount = 0;
  let unverifiedCount = 0;

  const sources: SourceReference[] = toVerify.map((rec, idx) => {
    const isReachable = verificationFlags[idx];
    if (isReachable) verifiedCount += 1;
    else unverifiedCount += 1;

    const customNote = passageById.get(rec.evidenceId);
    const passage =
      customNote ||
      `${rec.venueOrCollection}${rec.doi ? ` · DOI: ${rec.doi}` : ''}`;

    return {
      id: `live-src-${rec.evidenceId.toLowerCase()}`,
      title: rec.title,
      authorOrOrigin: rec.authors,
      type: rec.sourceType,
      passageOrSection: passage,
      year: rec.year,
      url: rec.url,
      verificationStatus: isReachable
        ? 'curated_reference'
        : 'verification_pending',
      note: isReachable
        ? `Retrieved from ${rec.connector} and verified live`
        : `Retrieved from ${rec.connector}; live HTTP check could not confirm direct link`,
    };
  });

  return { sources, verifiedCount, unverifiedCount };
}

export async function runLiveResearchPipeline(
  rawQuestion: string,
  options: {
    forceRefresh?: boolean;
    onStageChange?: (stage: ResearchStage) => void;
  } = {}
): Promise<LiveResearchAnswer> {
  const question = rawQuestion.trim();
  if (!question) {
    throw new Error('Question cannot be empty.');
  }

  if (!options.forceRefresh) {
    const cached = researchDb.findResearchedByQuestion(question);
    if (cached) {
      options.onStageChange?.('completed');
      return cached;
    }
  }

  const startedAt = Date.now();
  const ai = createGeminiClient();

  // Steps 1 & 2: Analyse question & classify relevant disciplines
  options.onStageChange?.('planning');
  const plan = await planQuestionResearch(ai, question);

  // Steps 3 & 4: Search connected external sources & retrieve records
  options.onStageChange?.('searching_sources');
  const { statuses, records } = await executeAllConnectors(ai, question, plan);

  // Steps 5, 6, 7 & 9: Assess sources, synthesize agreements/disagreements & conclude
  options.onStageChange?.('synthesizing');
  const synthesized = await synthesizeEvidence(ai, question, plan, records);

  // Step 8: Verify citations strictly against retrieved records & live URLs
  options.onStageChange?.('verifying_citations');
  const { sources, verifiedCount, unverifiedCount } =
    await verifyAndBuildSources(
      records,
      synthesized.citedEvidenceIds ?? [],
      synthesized.citationPassages ?? []
    );

  const plannedByField = new Map(
    plan.relevantDisciplines.map((d) => [d.fieldId, d])
  );

  const normalizedFields: FieldInvestigation[] = (
    synthesized.fieldInvestigations ?? []
  )
    .filter((f) => VALID_FIELD_IDS.has(f.fieldId))
    .map((f) => {
      const planned = plannedByField.get(f.fieldId);
      const subfields =
        f.subfields && f.subfields.length > 0
          ? f.subfields
          : planned?.subfields;
      return {
        fieldId: f.fieldId,
        fieldLabel: getDisciplineLabel(f.fieldId),
        subfields: f.fieldId === 'philosophy' ? subfields : undefined,
        coreTakeaway: f.coreTakeaway,
        findings: f.findings,
        evidenceAndReasoning: f.evidenceAndReasoning,
        keyThinkersAndWorks: f.keyThinkersAndWorks,
        limitationsAndDisagreements: f.limitationsAndDisagreements,
      };
    })
    .sort((a, b) => getDisciplineOrder(a.fieldId) - getDisciplineOrder(b.fieldId));

  const wordCount = [
    synthesized.directAnswer,
    ...normalizedFields.map(
      (f) => `${f.findings} ${f.evidenceAndReasoning} ${f.limitationsAndDisagreements}`
    ),
    synthesized.finalConclusion.summary,
    synthesized.finalConclusion.synthesisReasoning,
  ]
    .join(' ')
    .split(/\s+/).length;

  const slug = slugifyQuestion(question);
  const durationMs = Date.now() - startedAt;

  const answer: LiveResearchAnswer = {
    id: `live-${Date.now()}`,
    slug,
    accessionCode: `LIVE-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}`,
    question,
    category: plan.category,
    readingMinutes: Math.max(4, Math.round(wordCount / 190)),
    updatedLabel: 'Live Research Synthesis',
    directAnswer: synthesized.directAnswer,
    understandingTheQuestion: {
      coreMeaning:
        synthesized.understandingTheQuestion?.coreMeaning || plan.coreMeaning,
      interpretations:
        synthesized.understandingTheQuestion?.interpretations?.length
          ? synthesized.understandingTheQuestion.interpretations
          : plan.interpretations,
    },
    fieldInvestigations: normalizedFields,
    evidenceBreakdown: synthesized.evidenceBreakdown,
    finalConclusion: synthesized.finalConclusion,
    sources,
    relatedSlugs: [],
    researchMeta: {
      isLiveResearch: true,
      generatedAt: new Date().toISOString(),
      modelUsed: 'gemini-4-hydrogen',
      durationMs,
      connectorStatuses: statuses,
      retrievedRecordCount: records.length,
      verifiedCitationCount: verifiedCount,
      unverifiedCitationCount: unverifiedCount,
    },
  };

  researchDb.saveResearchedInquiry(answer);
  researchDb.logResearchRun({
    question,
    disciplines: normalizedFields.map((f) => f.fieldLabel),
    sourcesQueried: statuses.filter((s) => s.status !== 'skipped').length,
    sourcesSucceeded: statuses.filter((s) => s.status === 'ok').length,
    verifiedCitations: verifiedCount,
    durationMs,
  });

  options.onStageChange?.('completed');
  return answer;
}
