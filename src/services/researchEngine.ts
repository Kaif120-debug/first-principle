import { CURATED_INQUIRIES } from '../data/inquiries';
import {
  ClassifiedDiscipline,
  ExploreCategory,
  InquiryAnswer,
  KNOWLEDGE_DISCIPLINES,
  KnowledgeFieldId,
  PendingInvestigationPlan,
  PhilosophySubfield,
  SavedQuestionRecord,
  SourceReference,
} from '../types/inquiry';

/**
 * Future Integration Contracts:
 * These interfaces establish clean boundaries so a real LLM synthesizer,
 * web/document retriever, citation verifier, and persistent database can be
 * wired in without rewriting UI components.
 */

export interface ILLMSynthesizer {
  synthesizeInquiry(
    question: string,
    relevantFields: KnowledgeFieldId[],
    retrievedEvidence: SourceReference[]
  ): Promise<InquiryAnswer>;
}

export interface ISourceRetriever {
  retrievePrimarySources(
    question: string,
    fields: KnowledgeFieldId[]
  ): Promise<SourceReference[]>;
}

export interface ICitationVerifier {
  verifyCitation(source: SourceReference): Promise<{
    verified: boolean;
    resolvedUrl?: string;
    reason?: string;
  }>;
}

export interface ISavedQuestionsRepository {
  listSaved(): SavedQuestionRecord[];
  saveItem(record: Omit<SavedQuestionRecord, 'id' | 'savedAt'>): SavedQuestionRecord[];
  removeItem(id: string): SavedQuestionRecord[];
  updateNote(id: string, personalNote: string): SavedQuestionRecord[];
  isSavedBySlugOrQuestion(slug?: string, question?: string): boolean;
}

const STORAGE_KEY = 'first_principles_saved_questions_v1';

export class LocalSavedQuestionsRepository implements ISavedQuestionsRepository {
  private readStorage(): SavedQuestionRecord[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private writeStorage(records: SavedQuestionRecord[]): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  listSaved(): SavedQuestionRecord[] {
    return this.readStorage();
  }

  saveItem(record: Omit<SavedQuestionRecord, 'id' | 'savedAt'>): SavedQuestionRecord[] {
    const current = this.readStorage();
    const normalizedQuestion = record.question.trim().toLowerCase();
    const exists = current.some(
      (item) =>
        (record.slug && item.slug === record.slug) ||
        item.question.trim().toLowerCase() === normalizedQuestion
    );
    if (exists) return current;

    const next: SavedQuestionRecord[] = [
      {
        ...record,
        id: `saved-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        savedAt: new Date().toISOString(),
      },
      ...current,
    ];
    this.writeStorage(next);
    return next;
  }

  removeItem(id: string): SavedQuestionRecord[] {
    const next = this.readStorage().filter((item) => item.id !== id);
    this.writeStorage(next);
    return next;
  }

  updateNote(id: string, personalNote: string): SavedQuestionRecord[] {
    const next = this.readStorage().map((item) =>
      item.id === id ? { ...item, personalNote } : item
    );
    this.writeStorage(next);
    return next;
  }

  isSavedBySlugOrQuestion(slug?: string, question?: string): boolean {
    const current = this.readStorage();
    const normalized = question?.trim().toLowerCase();
    return current.some(
      (item) =>
        (slug && item.slug === slug) ||
        (normalized && item.question.trim().toLowerCase() === normalized)
    );
  }
}

export const savedQuestionsRepository: ISavedQuestionsRepository =
  new LocalSavedQuestionsRepository();

interface DisciplineEvaluationRule {
  fieldId: KnowledgeFieldId;
  fieldLabel: string;
  keywords: string[];
  strongTriggers: string[];
  rationale: string;
}

const PHILOSOPHY_BRANCH_RULES: {
  branch: PhilosophySubfield;
  triggers: string[];
}[] = [
  {
    branch: 'Ethics and morality',
    triggers: ['moral', 'morality', 'ethic', 'ethics', 'right', 'wrong', 'good', 'evil', 'virtue', 'duty', 'ought', 'should', 'fair', 'justice', 'marriage', 'family', 'happiness', 'money', 'feminism', 'role'],
  },
  {
    branch: 'Epistemology',
    triggers: ['truth', 'true', 'know', 'knowledge', 'belief', 'believe', 'evidence', 'certainty', 'proof', 'doubt', 'reason', 'science'],
  },
  {
    branch: 'Metaphysics',
    triggers: ['free', 'will', 'determinism', 'reality', 'existence', 'exist', 'soul', 'mind', 'conscious', 'consciousness', 'time', 'universe', 'illusion', 'nature'],
  },
  {
    branch: 'Logic and reasoning',
    triggers: ['logic', 'logical', 'paradox', 'contradiction', 'argument', 'valid', 'fallacy', 'proof', 'definition', 'meaning', 'why'],
  },
  {
    branch: 'Political philosophy',
    triggers: ['law', 'laws', 'state', 'government', 'equality', 'freedom', 'liberty', 'rights', 'justice', 'society', 'societies', 'feminism', 'democracy', 'power', 'politics'],
  },
  {
    branch: 'Existentialism',
    triggers: ['purpose', 'meaning', 'meaningful', 'absurd', 'choice', 'authentic', 'freedom', 'death', 'happiness', 'life', 'marriage'],
  },
  {
    branch: 'Philosophy of human nature',
    triggers: ['human', 'nature', 'instinct', 'selfish', 'altruism', 'man', 'woman', 'person', 'dignity', 'good', 'evil'],
  },
  {
    branch: 'Philosophy of religion',
    triggers: ['god', 'religion', 'faith', 'divine', 'miracle', 'prayer', 'theism', 'atheism', 'sacred', 'evil', 'soul'],
  },
  {
    branch: 'Aesthetics',
    triggers: ['art', 'beauty', 'beautiful', 'music', 'literature', 'poetry', 'story', 'aesthetic', 'design', 'creativity', 'taste'],
  },
];

const DISCIPLINE_RULES: DisciplineEvaluationRule[] = [
  {
    fieldId: 'philosophy',
    fieldLabel: 'Philosophy',
    keywords: [
      'meaning', 'purpose', 'truth', 'true', 'moral', 'morality', 'ethics', 'right', 'wrong',
      'good', 'evil', 'free', 'will', 'justice', 'equality', 'fair', 'existence', 'life',
      'death', 'knowledge', 'belief', 'believe', 'should', 'ought', 'role', 'human', 'nature',
      'happiness', 'money', 'law', 'laws', 'religion', 'god', 'marriage', 'feminism', 'art',
      'beauty', 'value', 'reason', 'why', 'what', 'consciousness', 'mind', 'freedom', 'love',
    ],
    strongTriggers: [
      'purpose', 'meaning', 'moral', 'ethics', 'good', 'evil', 'equality', 'justice', 'free will',
      'truth', 'existence', 'ought', 'should', 'right', 'wrong', 'consciousness', 'feminism',
      'marriage', 'happiness', 'religion', 'human nature', 'laws', 'beauty', 'art',
    ],
    rationale:
      'Clarifies conceptual definitions, evaluates ethical and political arguments, tests logical consistency, and addresses foundational questions of value, knowledge, and existence.',
  },
  {
    fieldId: 'science',
    fieldLabel: 'Science',
    keywords: [
      'brain', 'physics', 'quantum', 'universe', 'climate', 'sleep', 'health', 'neuroscience',
      'evidence', 'study', 'conscious', 'energy', 'matter', 'money', 'happiness', 'will',
      'medicine', 'disease', 'planet', 'space', 'chemistry', 'experiment', 'empirical',
    ],
    strongTriggers: ['physics', 'neuroscience', 'climate', 'sleep', 'health', 'brain', 'universe', 'quantum'],
    rationale:
      'Tests claims against reproducible experiments, quantitative measurement, and established scientific consensus.',
  },
  {
    fieldId: 'history',
    fieldLabel: 'History',
    keywords: [
      'society', 'societies', 'civilization', 'law', 'laws', 'war', 'culture', 'tradition',
      'marriage', 'empire', 'history', 'equality', 'feminism', 'religion', 'family', 'role',
      'democracy', 'rights', 'economy', 'money', 'revolution', 'ancient', 'modern',
    ],
    strongTriggers: ['history', 'marriage', 'law', 'equality', 'feminism', 'religion', 'war', 'civilization'],
    rationale:
      'Traces how institutions, customs, and ideas formed and transformed across real historical eras.',
  },
  {
    fieldId: 'nature_biology',
    fieldLabel: 'Nature and Biology',
    keywords: [
      'human', 'nature', 'evolution', 'animal', 'biology', 'gender', 'man', 'woman', 'men',
      'women', 'family', 'birth', 'instinct', 'genetic', 'survival', 'sex', 'marriage',
      'religion', 'brain', 'free', 'will', 'sleep', 'ecology', 'species',
    ],
    strongTriggers: ['evolution', 'biology', 'human nature', 'genetic', 'sex', 'man and woman', 'species', 'ecology'],
    rationale:
      'Examines evolutionary adaptations, human biology, neurodevelopment, and natural constraints without conflating nature with morality.',
  },
  {
    fieldId: 'economics',
    fieldLabel: 'Economics',
    keywords: [
      'money', 'wealth', 'work', 'market', 'economy', 'poverty', 'rich', 'tax', 'incentive',
      'trade', 'price', 'happiness', 'career', 'marriage', 'family', 'equality', 'law',
      'laws', 'feminism', 'capitalism', 'socialism', 'wage', 'income', 'cost',
    ],
    strongTriggers: ['money', 'wealth', 'economy', 'poverty', 'income', 'tax', 'market', 'capitalism'],
    rationale:
      'Analyzes scarcity, incentives, resource distribution, household risk-sharing, and measurable institutional trade-offs.',
  },
  {
    fieldId: 'psychology',
    fieldLabel: 'Psychology',
    keywords: [
      'happy', 'happiness', 'mind', 'emotion', 'love', 'fear', 'belief', 'believe', 'behavior',
      'stress', 'trauma', 'habit', 'decision', 'desire', 'marriage', 'family', 'human',
      'nature', 'good', 'evil', 'religion', 'will', 'law', 'mental', 'cognitive',
    ],
    strongTriggers: ['happiness', 'psychology', 'emotion', 'mental', 'cognitive', 'belief', 'behavior', 'trauma'],
    rationale:
      'Investigates cognitive processes, motivation, attachment, bias, and empirical behavioral patterns.',
  },
  {
    fieldId: 'society_politics',
    fieldLabel: 'Society and Politics',
    keywords: [
      'law', 'laws', 'government', 'state', 'rights', 'democracy', 'equality', 'justice',
      'freedom', 'power', 'policy', 'institution', 'society', 'societies', 'politics',
      'marriage', 'family', 'feminism', 'religion', 'citizen', 'voting', 'media',
    ],
    strongTriggers: ['politics', 'law', 'laws', 'democracy', 'rights', 'equality', 'government', 'feminism'],
    rationale:
      'Evaluates legal rules, political institutions, power distribution, and collective civic legitimacy.',
  },
  {
    fieldId: 'religion',
    fieldLabel: 'Religion',
    keywords: [
      'god', 'religion', 'faith', 'soul', 'sacred', 'prayer', 'spiritual', 'sin', 'bible',
      'quran', 'buddha', 'marriage', 'purpose', 'evil', 'good', 'free', 'will', 'meaning',
      'happiness', 'family', 'equality', 'morality', 'afterlife',
    ],
    strongTriggers: ['god', 'religion', 'faith', 'sacred', 'prayer', 'spiritual', 'afterlife', 'scripture'],
    rationale:
      'Examines primary scriptures and theological traditions transparently without mistaking faith claims for scientific evidence.',
  },
  {
    fieldId: 'technology',
    fieldLabel: 'Technology',
    keywords: [
      'ai', 'artificial', 'intelligence', 'internet', 'algorithm', 'algorithms', 'digital',
      'software', 'computer', 'automation', 'robot', 'robots', 'social media', 'screen',
      'technology', 'tech', 'privacy', 'data', 'cyber', 'machine', 'online',
    ],
    strongTriggers: ['ai', 'artificial intelligence', 'internet', 'algorithm', 'technology', 'automation', 'social media', 'digital'],
    rationale:
      'Assesses technical capabilities, algorithmic incentives, digital architecture, and how tools reshape human behavior.',
  },
  {
    fieldId: 'anthropology',
    fieldLabel: 'Anthropology',
    keywords: [
      'culture', 'cultural', 'ritual', 'kinship', 'tribe', 'tribal', 'marriage', 'family',
      'religion', 'human', 'custom', 'tradition', 'myth', 'taboo', 'anthropology', 'societies',
      'indigenous', 'role', 'man', 'woman',
    ],
    strongTriggers: ['culture', 'ritual', 'kinship', 'anthropology', 'marriage', 'religion', 'tradition', 'custom'],
    rationale:
      'Compares ethnographic evidence across diverse human cultures to separate universal human patterns from local customs.',
  },
  {
    fieldId: 'logic_mathematics',
    fieldLabel: 'Logic and Mathematics',
    keywords: [
      'logic', 'logical', 'math', 'mathematics', 'probability', 'statistics', 'statistical',
      'paradox', 'proof', 'game theory', 'equation', 'calculate', 'number', 'infinite',
      'infinity', 'axiom', 'deduction', 'bayes', 'risk', 'free will', 'determinism',
    ],
    strongTriggers: ['logic', 'mathematics', 'probability', 'statistics', 'paradox', 'proof', 'game theory', 'infinity'],
    rationale:
      'Tests formal validity, probability, decision theory, and quantitative structure underlying arguments or empirical claims.',
  },
  {
    fieldId: 'arts_literature',
    fieldLabel: 'Arts and Literature',
    keywords: [
      'art', 'arts', 'literature', 'novel', 'novels', 'poetry', 'poem', 'music', 'film',
      'cinema', 'painting', 'sculpture', 'story', 'stories', 'fiction', 'beauty', 'aesthetic',
      'creativity', 'tragedy', 'mythology', 'architecture', 'theatre',
    ],
    strongTriggers: ['art', 'literature', 'poetry', 'music', 'film', 'painting', 'novel', 'beauty', 'fiction'],
    rationale:
      'Draws on literary works, artistic traditions, and aesthetic inquiry to understand human expression and lived experience.',
  },
];

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);
}

function getCanonicalOrder(fieldId: KnowledgeFieldId): number {
  return KNOWLEDGE_DISCIPLINES.find((d) => d.id === fieldId)?.order ?? 99;
}

export function sortInvestigationsByDiscipline<T extends { fieldId: KnowledgeFieldId }>(
  items: T[]
): T[] {
  return [...items].sort(
    (a, b) => getCanonicalOrder(a.fieldId) - getCanonicalOrder(b.fieldId)
  );
}

export const ResearchService = {
  getAllInquiries(): InquiryAnswer[] {
    return CURATED_INQUIRIES;
  },

  getInquiriesByCategory(category: ExploreCategory): InquiryAnswer[] {
    if (category === 'All') return CURATED_INQUIRIES;
    return CURATED_INQUIRIES.filter((item) => item.category === category);
  },

  getInquiryBySlug(slug: string): InquiryAnswer | undefined {
    return CURATED_INQUIRIES.find((item) => item.slug === slug);
  },

  findBestCuratedMatch(query: string): InquiryAnswer | undefined {
    const clean = query.trim().toLowerCase();
    if (!clean) return undefined;

    const exact = CURATED_INQUIRIES.find(
      (item) => item.question.toLowerCase() === clean || item.slug === clean
    );
    if (exact) return exact;

    const stopWords = new Set(['the', 'and', 'for', 'are', 'what', 'why', 'how', 'does', 'that', 'with', 'about']);
    const queryTokens = tokenize(clean).filter((w) => w.length > 2 && !stopWords.has(w));
    if (queryTokens.length === 0) return undefined;

    let bestItem: InquiryAnswer | undefined;
    let bestScore = 0;

    for (const item of CURATED_INQUIRIES) {
      const targetTokens = new Set(
        tokenize(item.question).filter((w) => w.length > 2 && !stopWords.has(w))
      );
      let matches = 0;
      for (const t of queryTokens) {
        if (targetTokens.has(t)) matches += 1;
      }
      const overlapRatio = matches / Math.max(queryTokens.length, targetTokens.size);
      if (
        (matches >= 2 && overlapRatio >= 0.45) ||
        (queryTokens.length === 1 && targetTokens.has(queryTokens[0]) && overlapRatio >= 0.5)
      ) {
        if (overlapRatio > bestScore) {
          bestScore = overlapRatio;
          bestItem = item;
        }
      }
    }

    return bestItem;
  },

  searchSuggestions(query: string): InquiryAnswer[] {
    const clean = query.trim().toLowerCase();
    if (!clean) return [];
    return CURATED_INQUIRIES.filter(
      (item) =>
        item.question.toLowerCase().includes(clean) ||
        item.directAnswer.toLowerCase().includes(clean) ||
        item.category.toLowerCase().includes(clean)
    ).slice(0, 5);
  },

  /**
   * Evaluates all 12 core disciplines independently for any submitted question.
   * Ensures Philosophy is included whenever conceptual, ethical, epistemic,
   * metaphysical, existential, logical, political, or aesthetic reasoning applies,
   * while excluding disciplines that do not genuinely contribute.
   */
  classifyDisciplines(query: string): {
    relevant: ClassifiedDiscipline[];
    excludedLabels: string[];
  } {
    const cleanLower = query.trim().toLowerCase();
    const tokens = tokenize(cleanLower);

    // Identify matching Philosophy branches across all 9 subfields
    const matchedPhilosophyBranches = PHILOSOPHY_BRANCH_RULES.filter((rule) =>
      rule.triggers.some(
        (trig) => cleanLower.includes(trig) || tokens.includes(trig)
      )
    ).map((r) => r.branch);

    const evaluated: ClassifiedDiscipline[] = DISCIPLINE_RULES.map((rule) => {
      let score = 0;
      for (const kw of rule.keywords) {
        if (kw.includes(' ')) {
          if (cleanLower.includes(kw)) score += 2;
        } else if (tokens.some((t) => t === kw || (t.length > 4 && kw.startsWith(t)))) {
          score += 1;
        }
      }
      for (const strong of rule.strongTriggers) {
        if (cleanLower.includes(strong)) {
          score += 2;
        }
      }

      if (rule.fieldId === 'philosophy') {
        const normativeOrConceptualQuestion =
          /\b(why|meaning|purpose|should|ought|right|wrong|good|evil|true|truth|moral|ethic|fair|justice|free|exist|real|value|worth|human|life|beauty)\b/i.test(
            cleanLower
          );
        if (normativeOrConceptualQuestion || matchedPhilosophyBranches.length > 0) {
          score = Math.max(score, 3) + matchedPhilosophyBranches.length;
        }
      }

      return {
        fieldId: rule.fieldId,
        fieldLabel: rule.fieldLabel,
        subfields:
          rule.fieldId === 'philosophy'
            ? matchedPhilosophyBranches.length > 0
              ? matchedPhilosophyBranches
              : ['Epistemology', 'Logic and reasoning']
            : undefined,
        whyRelevant: rule.rationale,
        score,
      };
    });

    // Keep genuinely contributing disciplines (score >= 2), cap at top 8 so we never force all 12
    const relevant = sortInvestigationsByDiscipline(
      evaluated
        .filter((d) => d.score >= 2)
        .sort((a, b) => b.score - a.score)
        .slice(0, 8)
    );

    // Guarantee Philosophy is never excluded when normative/conceptual reasoning applies,
    // or provide clean baseline fallback if a very short/ambiguous query matched < 2 fields
    const finalRelevant =
      relevant.length >= 2
        ? relevant
        : sortInvestigationsByDiscipline(
            evaluated
              .filter((d) =>
                ['philosophy', 'science', 'history'].includes(d.fieldId)
              )
              .map((d) => ({ ...d, score: Math.max(d.score, 2) }))
          );

    const includedSet = new Set(finalRelevant.map((d) => d.fieldId));
    const excludedLabels = KNOWLEDGE_DISCIPLINES.filter(
      (d) => !includedSet.has(d.id)
    ).map((d) => d.label);

    return {
      relevant: finalRelevant,
      excludedLabels,
    };
  },

  buildPendingInvestigationPlan(query: string): PendingInvestigationPlan {
    const cleanQuery = query.trim();
    const { relevant, excludedLabels } = this.classifyDisciplines(cleanQuery);
    const tokens = tokenize(cleanQuery);

    const closestCuratedInquiries = CURATED_INQUIRIES.map((item) => {
      const itemTokens = tokenize(
        `${item.question} ${item.category} ${item.directAnswer}`
      );
      const hits = tokens.reduce(
        (acc, t) => acc + (itemTokens.includes(t) ? 1 : 0),
        0
      );
      return { item, hits };
    })
      .sort((a, b) => b.hits - a.hits)
      .slice(0, 3)
      .map((entry) => entry.item);

    return {
      query: cleanQuery,
      evaluatedDisciplineCount: KNOWLEDGE_DISCIPLINES.length,
      candidateFields: relevant,
      excludedFieldLabels: excludedLabels,
      clarifyingQuestions: [
        'Which key terms in this question carry different definitions across Philosophy, Science, or everyday usage?',
        'Which claims can be tested empirically versus settled through logical, ethical, or political reasoning?',
        'Which primary philosophical works, peer-reviewed studies, or historical texts must be verified before concluding?',
      ],
      closestCuratedInquiries,
    };
  },

  async fetchEngineHealth(): Promise<import('../types/inquiry').EngineHealthStatus | null> {
    try {
      const res = await fetch('/api/health');
      if (!res.ok) return null;
      return await parseJsonSafely<import('../types/inquiry').EngineHealthStatus>(res);
    } catch {
      return null;
    }
  },

  async runLiveResearch(
    question: string,
    options: {
      forceRefresh?: boolean;
      onStageChange?: (stage: import('../types/inquiry').ResearchJobStage) => void;
    } = {}
  ): Promise<InquiryAnswer> {
    const startRes = await fetch('/api/research/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        forceRefresh: Boolean(options.forceRefresh),
      }),
    });

    const initialJob = await parseJsonSafely<
      import('../types/inquiry').ResearchJobStatusResponse & { error?: string }
    >(startRes);

    if (!startRes.ok) {
      throw new Error(
        initialJob.error || `Research engine failed (HTTP ${startRes.status})`
      );
    }

    if (initialJob.stage) {
      options.onStageChange?.(initialJob.stage);
    }

    if (initialJob.status === 'completed' && initialJob.result) {
      return initialJob.result;
    }
    if (initialJob.status === 'failed') {
      throw new Error(initialJob.error || 'Research job failed.');
    }

    const deadline = Date.now() + 240_000;
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const pollRes = await fetch(
        `/api/research/jobs/${encodeURIComponent(initialJob.jobId)}`
      );
      const pollData = await parseJsonSafely<
        import('../types/inquiry').ResearchJobStatusResponse & { error?: string }
      >(pollRes);

      if (!pollRes.ok) {
        throw new Error(
          pollData.error || `Research job status failed (HTTP ${pollRes.status})`
        );
      }

      if (pollData.stage) {
        options.onStageChange?.(pollData.stage);
      }

      if (pollData.status === 'completed' && pollData.result) {
        return pollData.result;
      }
      if (pollData.status === 'failed') {
        throw new Error(
          pollData.error || 'Unable to complete live multi-source research.'
        );
      }
    }

    throw new Error('Live research exceeded the waiting limit. Please retry.');
  },

  async fetchResearchedInquiries(): Promise<InquiryAnswer[]> {
    try {
      const res = await fetch('/api/inquiries/researched');
      if (!res.ok) return [];
      const data = await parseJsonSafely<{ items?: InquiryAnswer[] }>(res);
      return Array.isArray(data.items) ? data.items : [];
    } catch {
      return [];
    }
  },

  async fetchResearchedBySlug(slug: string): Promise<InquiryAnswer | undefined> {
    try {
      const res = await fetch(`/api/inquiries/researched/${encodeURIComponent(slug)}`);
      if (!res.ok) return undefined;
      return await parseJsonSafely<InquiryAnswer>(res);
    } catch {
      return undefined;
    }
  },

  async fetchSavedFromServer(): Promise<SavedQuestionRecord[] | null> {
    try {
      const res = await fetch('/api/saved');
      if (!res.ok) return null;
      const data = await parseJsonSafely<{ items?: SavedQuestionRecord[] }>(res);
      return Array.isArray(data.items) ? data.items : null;
    } catch {
      return null;
    }
  },

  async saveToServer(record: {
    slug?: string;
    question: string;
    category?: string;
    isCustomPending?: boolean;
    personalNote?: string;
  }): Promise<SavedQuestionRecord[] | null> {
    try {
      const res = await fetch('/api/saved', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record),
      });
      if (!res.ok) return null;
      const data = await parseJsonSafely<{ items?: SavedQuestionRecord[] }>(res);
      return Array.isArray(data.items) ? data.items : null;
    } catch {
      return null;
    }
  },

  async updateNoteOnServer(
    id: string,
    personalNote: string
  ): Promise<SavedQuestionRecord[] | null> {
    try {
      const res = await fetch(`/api/saved/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ personalNote }),
      });
      if (!res.ok) return null;
      const data = await parseJsonSafely<{ items?: SavedQuestionRecord[] }>(res);
      return Array.isArray(data.items) ? data.items : null;
    } catch {
      return null;
    }
  },

  async removeFromServer(id: string): Promise<SavedQuestionRecord[] | null> {
    try {
      const res = await fetch(`/api/saved/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) return null;
      const data = await parseJsonSafely<{ items?: SavedQuestionRecord[] }>(res);
      return Array.isArray(data.items) ? data.items : null;
    } catch {
      return null;
    }
  },
};

async function parseJsonSafely<T>(res: Response): Promise<T> {
  const raw = await res.text();
  if (!raw.trim()) {
    if (res.status === 405) {
      throw new Error(
        'This URL is serving a static frontend preview without the backend server (HTTP 405). Use the AI Studio Development App URL, or publish the app to Cloud Run (via the Publish button) so live research works on any device.'
      );
    }
    throw new Error(
      `The research server returned an empty response (HTTP ${res.status}). Please retry.`
    );
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    if (res.status === 405) {
      throw new Error(
        'This URL is serving a static frontend preview without the backend server (HTTP 405). Use the AI Studio Development App URL, or publish the app to Cloud Run (via the Publish button) so live research works on any device.'
      );
    }
    throw new Error(
      `Unexpected server response format (HTTP ${res.status}). Please retry.`
    );
  }
}
