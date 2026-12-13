import { INQUIRIES_PART_1 } from './inquiriesPart1';
import { INQUIRIES_PART_2 } from './inquiriesPart2';
import { InquiryAnswer, KNOWLEDGE_DISCIPLINES, KnowledgeFieldId } from '../types/inquiry';

function getDisciplineOrder(fieldId: KnowledgeFieldId): number {
  return KNOWLEDGE_DISCIPLINES.find((d) => d.id === fieldId)?.order ?? 99;
}

export const CURATED_INQUIRIES: InquiryAnswer[] = [
  ...INQUIRIES_PART_1,
  ...INQUIRIES_PART_2,
].map((inquiry) => ({
  ...inquiry,
  fieldInvestigations: [...inquiry.fieldInvestigations].sort(
    (a, b) => getDisciplineOrder(a.fieldId) - getDisciplineOrder(b.fieldId)
  ),
}));

export const SUGGESTED_QUESTION_SLUGS: string[] = [
  'what-is-the-purpose-of-marriage',
  'is-human-nature-naturally-good-or-evil',
  'what-is-the-role-of-a-man-and-woman-in-a-family',
  'why-do-humans-believe-in-religion',
  'what-is-the-meaning-of-equality',
  'does-money-bring-happiness',
  'why-do-societies-create-laws',
];
