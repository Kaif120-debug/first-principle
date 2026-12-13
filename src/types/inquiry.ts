export type KnowledgeFieldId =
  | 'philosophy'
  | 'science'
  | 'history'
  | 'nature_biology'
  | 'economics'
  | 'psychology'
  | 'society_politics'
  | 'religion'
  | 'technology'
  | 'anthropology'
  | 'logic_mathematics'
  | 'arts_literature';

export type PhilosophySubfield =
  | 'Ethics and morality'
  | 'Epistemology'
  | 'Metaphysics'
  | 'Logic and reasoning'
  | 'Political philosophy'
  | 'Existentialism'
  | 'Philosophy of human nature'
  | 'Philosophy of religion'
  | 'Aesthetics';

export interface DisciplineDefinition {
  id: KnowledgeFieldId;
  label: string;
  order: number;
  summary: string;
  subfields?: PhilosophySubfield[];
}

export const PHILOSOPHY_SUBFIELDS: PhilosophySubfield[] = [
  'Ethics and morality',
  'Epistemology',
  'Metaphysics',
  'Logic and reasoning',
  'Political philosophy',
  'Existentialism',
  'Philosophy of human nature',
  'Philosophy of religion',
  'Aesthetics',
];

export const KNOWLEDGE_DISCIPLINES: DisciplineDefinition[] = [
  {
    id: 'philosophy',
    label: 'Philosophy',
    order: 1,
    summary:
      'Rigorous conceptual analysis, ethics, epistemology, metaphysics, logic, and human meaning—distinct from psychology, religion, or mere opinion.',
    subfields: PHILOSOPHY_SUBFIELDS,
  },
  {
    id: 'science',
    label: 'Science',
    order: 2,
    summary: 'Empirical observation, controlled experiments, quantitative measurement, and reproducible evidence.',
  },
  {
    id: 'history',
    label: 'History',
    order: 3,
    summary: 'Primary historical records, institutional evolution, and long-term cultural change.',
  },
  {
    id: 'nature_biology',
    label: 'Nature and Biology',
    order: 4,
    summary: 'Evolutionary adaptation, genetics, neuroscience, physiology, and ecological systems.',
  },
  {
    id: 'economics',
    label: 'Economics',
    order: 5,
    summary: 'Incentives, scarcity, household and market trade-offs, and institutional wealth effects.',
  },
  {
    id: 'psychology',
    label: 'Psychology',
    order: 6,
    summary: 'Human cognition, emotional attachment, behavioral experiments, and mental development.',
  },
  {
    id: 'society_politics',
    label: 'Society and Politics',
    order: 7,
    summary: 'Legal systems, governance, civic institutions, power dynamics, and social cohesion.',
  },
  {
    id: 'religion',
    label: 'Religion',
    order: 8,
    summary: 'Original scriptures, theological doctrines, sacred traditions, and spiritual practice.',
  },
  {
    id: 'technology',
    label: 'Technology',
    order: 9,
    summary: 'Digital infrastructure, artificial intelligence, tools, media networks, and technical constraints.',
  },
  {
    id: 'anthropology',
    label: 'Anthropology',
    order: 10,
    summary: 'Cross-cultural kinship, ritual, ethnography, and comparative human societies.',
  },
  {
    id: 'logic_mathematics',
    label: 'Logic and Mathematics',
    order: 11,
    summary: 'Formal logic, probability, game theory, decision theory, and mathematical structure.',
  },
  {
    id: 'arts_literature',
    label: 'Arts and Literature',
    order: 12,
    summary: 'Literary classics, visual arts, narrative symbolism, and aesthetic reflection.',
  },
];

export type ExploreCategory =
  | 'All'
  | 'Relationships & Family'
  | 'Human Nature & Mind'
  | 'Society, Law & Politics'
  | 'Religion & Meaning'
  | 'Economics & Life';

export interface FieldInvestigation {
  fieldId: KnowledgeFieldId;
  fieldLabel: string;
  subfields?: string[];
  coreTakeaway: string;
  findings: string;
  evidenceAndReasoning: string;
  keyThinkersAndWorks: string;
  limitationsAndDisagreements: string;
}

export type EvidenceTier =
  | 'established_facts'
  | 'strongly_supported'
  | 'interpretations_philosophy'
  | 'religious_beliefs'
  | 'unresolved_questions';

export type SourceType =
  | 'book'
  | 'study'
  | 'philosophical_work'
  | 'religious_text'
  | 'historical_document'
  | 'institution';

export interface SourceReference {
  id: string;
  title: string;
  authorOrOrigin: string;
  type: SourceType;
  passageOrSection: string;
  year: string;
  url: string;
  verificationStatus: 'curated_reference' | 'verification_pending';
  note?: string;
}

export interface QuestionInterpretation {
  title: string;
  explanation: string;
}

export interface ConnectorStatusSummary {
  name: string;
  status: 'ok' | 'empty' | 'rate_limited' | 'unavailable' | 'skipped';
  resultCount: number;
  durationMs: number;
  message?: string;
}

export interface LiveResearchMetadata {
  isLiveResearch: true;
  generatedAt: string;
  modelUsed: string;
  durationMs: number;
  connectorStatuses: ConnectorStatusSummary[];
  retrievedRecordCount: number;
  verifiedCitationCount: number;
  unverifiedCitationCount: number;
}

export interface EngineHealthStatus {
  ok: boolean;
  geminiConfigured: boolean;
  databaseReady: boolean;
  connectors: {
    name: string;
    configured: boolean;
    authMode: 'api_key' | 'public_api' | 'optional_key';
    note: string;
  }[];
}

export interface InquiryAnswer {
  id: string;
  slug: string;
  accessionCode: string;
  question: string;
  category: Exclude<ExploreCategory, 'All'>;
  readingMinutes: number;
  updatedLabel: string;
  directAnswer: string;
  understandingTheQuestion: {
    coreMeaning: string;
    interpretations: QuestionInterpretation[];
  };
  fieldInvestigations: FieldInvestigation[];
  evidenceBreakdown: Record<EvidenceTier, string[]>;
  finalConclusion: {
    summary: string;
    synthesisReasoning: string;
    certaintyBoundary: string;
  };
  sources: SourceReference[];
  relatedSlugs: string[];
  researchMeta?: LiveResearchMetadata;
}

export interface SavedQuestionRecord {
  id: string;
  slug?: string;
  question: string;
  category?: string;
  savedAt: string;
  isCustomPending?: boolean;
  personalNote?: string;
}

export interface ClassifiedDiscipline {
  fieldId: KnowledgeFieldId;
  fieldLabel: string;
  subfields?: string[];
  whyRelevant: string;
  score: number;
}

export interface PendingInvestigationPlan {
  query: string;
  evaluatedDisciplineCount: number;
  candidateFields: ClassifiedDiscipline[];
  excludedFieldLabels: string[];
  clarifyingQuestions: string[];
  closestCuratedInquiries: InquiryAnswer[];
}

export type ResearchJobStage =
  | 'planning'
  | 'searching_sources'
  | 'synthesizing'
  | 'verifying_citations'
  | 'completed';

export interface ResearchJobStatusResponse {
  jobId: string;
  status: 'running' | 'completed' | 'failed';
  stage: ResearchJobStage;
  result?: InquiryAnswer;
  error?: string;
}
