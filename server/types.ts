import type {
  EvidenceTier,
  ExploreCategory,
  FieldInvestigation,
  InquiryAnswer,
  KnowledgeFieldId,
  QuestionInterpretation,
  SourceReference,
  SourceType,
} from '../src/types/inquiry.ts';

export type ConnectorName =
  | 'OpenAlex'
  | 'Crossref'
  | 'PubMed'
  | 'Semantic Scholar'
  | 'arXiv'
  | 'Project Gutenberg'
  | 'Stanford Encyclopedia of Philosophy'
  | 'Religious Texts (Quran.com & Bible)'
  | 'Historical & Government Archives'
  | 'Web Search (Gemini Grounding)';

export type ConnectorStatusCode =
  | 'ok'
  | 'empty'
  | 'rate_limited'
  | 'unavailable'
  | 'skipped';

export interface ConnectorStatus {
  name: ConnectorName;
  status: ConnectorStatusCode;
  resultCount: number;
  durationMs: number;
  message?: string;
}

export interface RetrievedRecord {
  evidenceId: string;
  connector: ConnectorName;
  sourceType: SourceType;
  title: string;
  authors: string;
  year: string;
  venueOrCollection: string;
  snippet: string;
  url: string;
  doi?: string;
}

export interface LiveResearchMetadata {
  isLiveResearch: true;
  generatedAt: string;
  modelUsed: string;
  durationMs: number;
  connectorStatuses: ConnectorStatus[];
  retrievedRecordCount: number;
  verifiedCitationCount: number;
  unverifiedCitationCount: number;
}

export interface LiveResearchAnswer extends InquiryAnswer {
  researchMeta: LiveResearchMetadata;
}

export interface ResearchPlanFromAI {
  category: Exclude<ExploreCategory, 'All'>;
  coreMeaning: string;
  interpretations: QuestionInterpretation[];
  relevantDisciplines: {
    fieldId: KnowledgeFieldId;
    fieldLabel: string;
    subfields?: string[];
    searchQuery: string;
    whyRelevant: string;
  }[];
  academicSearchQueries: string[];
  biologySearchQueries?: string[];
  philosophySearchQueries: string[];
  historicalSearchQueries: string[];
  religiousSearchQueries: string[];
  includeBiomedical: boolean;
  includePhysicsMath: boolean;
  includeGovernmentLaw: boolean;
}

export interface EngineHealthStatus {
  ok: boolean;
  geminiConfigured: boolean;
  databaseReady: boolean;
  connectors: {
    name: ConnectorName;
    configured: boolean;
    authMode: 'api_key' | 'public_api' | 'optional_key';
    note: string;
  }[];
}

export type {
  EvidenceTier,
  ExploreCategory,
  FieldInvestigation,
  InquiryAnswer,
  KnowledgeFieldId,
  QuestionInterpretation,
  SourceReference,
  SourceType,
};
