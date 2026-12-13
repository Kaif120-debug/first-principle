import type { GoogleGenAI } from '@google/genai';
import type {
  ConnectorName,
  ConnectorStatus,
  KnowledgeFieldId,
  ResearchPlanFromAI,
  RetrievedRecord,
} from '../types.ts';
import {
  type ConnectorBatchResult,
  searchArxiv,
  searchCrossref,
  searchOpenAlex,
  searchPubMed,
  searchSemanticScholar,
} from './academic.ts';
import {
  searchHistoricalAndGovernment,
  searchProjectGutenberg,
  searchReligiousTexts,
  searchStanfordEncyclopedia,
} from './humanities.ts';
import { searchWebWithGrounding } from './webSearch.ts';

function skippedStatus(name: ConnectorName, reason: string): ConnectorStatus {
  return {
    name,
    status: 'skipped',
    resultCount: 0,
    durationMs: 0,
    message: reason,
  };
}

export async function executeAllConnectors(
  ai: GoogleGenAI,
  question: string,
  plan: ResearchPlanFromAI
): Promise<{
  statuses: ConnectorStatus[];
  records: RetrievedRecord[];
}> {
  const fieldSet = new Set<KnowledgeFieldId>(
    plan.relevantDisciplines.map((d) => d.fieldId)
  );

  const primaryAcademicQuery =
    plan.academicSearchQueries[0] || question;
  const secondaryAcademicQuery =
    plan.academicSearchQueries[1] || primaryAcademicQuery;
  const bioDiscipline = plan.relevantDisciplines.find(
    (d) => d.fieldId === 'nature_biology'
  );
  const biologyQuery =
    plan.biologySearchQueries?.[0] ||
    bioDiscipline?.searchQuery ||
    primaryAcademicQuery;
  const philQuery =
    plan.philosophySearchQueries[0] || primaryAcademicQuery;
  const histQuery =
    plan.historicalSearchQueries[0] || primaryAcademicQuery;
  const relQuery =
    plan.religiousSearchQueries[0] || primaryAcademicQuery;

  const needPhilosophy =
    fieldSet.has('philosophy') || fieldSet.has('logic_mathematics');
  const needReligion = fieldSet.has('religion');
  const needHistoryOrGov =
    fieldSet.has('history') ||
    fieldSet.has('society_politics') ||
    plan.includeGovernmentLaw;
  const needBiomedical =
    plan.includeBiomedical ||
    fieldSet.has('psychology') ||
    fieldSet.has('nature_biology') ||
    fieldSet.has('science');
  const needArxiv =
    plan.includePhysicsMath ||
    fieldSet.has('science') ||
    fieldSet.has('technology') ||
    fieldSet.has('logic_mathematics');
  const needBooks =
    needPhilosophy ||
    fieldSet.has('history') ||
    fieldSet.has('arts_literature') ||
    fieldSet.has('society_politics');

  const jobs: Promise<ConnectorBatchResult>[] = [
    searchOpenAlex(primaryAcademicQuery),
    searchCrossref(secondaryAcademicQuery),
    searchSemanticScholar(primaryAcademicQuery),
    needBiomedical
      ? searchPubMed(biologyQuery)
      : Promise.resolve({
          status: skippedStatus('PubMed', 'Not required for non-biomedical/non-psychological question'),
          records: [],
        }),
    needArxiv
      ? searchArxiv(primaryAcademicQuery)
      : Promise.resolve({
          status: skippedStatus('arXiv', 'Not required for non-STEM/non-computational question'),
          records: [],
        }),
    needPhilosophy
      ? searchStanfordEncyclopedia(philQuery)
      : Promise.resolve({
          status: skippedStatus(
            'Stanford Encyclopedia of Philosophy',
            'Philosophy/Logic not flagged as primary for this query'
          ),
          records: [],
        }),
    needBooks
      ? searchProjectGutenberg(philQuery)
      : Promise.resolve({
          status: skippedStatus(
            'Project Gutenberg',
            'Classical literary/philosophical books not flagged for this query'
          ),
          records: [],
        }),
    needReligion
      ? searchReligiousTexts(relQuery)
      : Promise.resolve({
          status: skippedStatus('Religious Texts (Quran.com & Bible)', 'Religion not relevant to this query'),
          records: [],
        }),
    needHistoryOrGov
      ? searchHistoricalAndGovernment(histQuery, plan.includeGovernmentLaw || fieldSet.has('society_politics'))
      : Promise.resolve({
          status: skippedStatus(
            'Historical & Government Archives',
            'History/Politics/Law not flagged as primary for this query'
          ),
          records: [],
        }),
    searchWebWithGrounding(ai, question),
  ];

  const batchResults = await Promise.all(jobs);

  const statuses: ConnectorStatus[] = [];
  const rawRecords: Omit<RetrievedRecord, 'evidenceId'>[] = [];
  const seenUrls = new Set<string>();

  for (const batch of batchResults) {
    statuses.push(batch.status);
    for (const rec of batch.records) {
      const key = rec.url.toLowerCase();
      if (seenUrls.has(key)) continue;
      seenUrls.add(key);
      rawRecords.push(rec);
    }
  }

  const records: RetrievedRecord[] = rawRecords.map((rec, index) => ({
    ...rec,
    evidenceId: `E${index + 1}`,
  }));

  return { statuses, records };
}
