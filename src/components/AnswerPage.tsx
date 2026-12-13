import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Check,
  ExternalLink,
  Link2,
  RefreshCw,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { CURATED_INQUIRIES } from '../data/inquiries';
import { EvidenceTier, InquiryAnswer, SourceType } from '../types/inquiry';
import { AppRoute } from './Navbar';

function getSafeHttpUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
      ? rawUrl
      : null;
  } catch {
    return null;
  }
}

interface AnswerPageProps {
  inquiry: InquiryAnswer;
  isSaved: boolean;
  onToggleSave: (inquiry: InquiryAnswer) => void;
  onSelectInquiry: (slug: string) => void;
  onNavigate: (route: AppRoute) => void;
  canRunLiveResearch?: boolean;
  onRefreshLiveResearch?: (question: string) => void;
  isRefreshing?: boolean;
}

const EVIDENCE_SECTIONS: {
  key: EvidenceTier;
  label: string;
  description: string;
}[] = [
  {
    key: 'established_facts',
    label: 'Established Facts',
    description: 'Claims directly supported by verified historical records, empirical measurement, or biological observation.',
  },
  {
    key: 'strongly_supported',
    label: 'Strongly Supported Conclusions',
    description: 'Cross-study or cross-disciplinary consensus backed by broad converging evidence.',
  },
  {
    key: 'interpretations_philosophy',
    label: 'Interpretations and Philosophical Arguments',
    description: 'Reasoned ethical, conceptual, or legal frameworks where qualified thinkers legitimately disagree.',
  },
  {
    key: 'religious_beliefs',
    label: 'Religious Beliefs and Faith-Based Claims',
    description: 'Doctrinal and scriptural teachings rooted in revelation and tradition rather than empirical testing.',
  },
  {
    key: 'unresolved_questions',
    label: 'Questions That Remain Unresolved',
    description: 'Open boundaries where current evidence is incomplete or under active investigation.',
  },
];

const SOURCE_TYPE_LABELS: Record<SourceType, string> = {
  book: 'Book',
  study: 'Peer-Reviewed Study',
  philosophical_work: 'Philosophical Work',
  religious_text: 'Primary Religious Text',
  historical_document: 'Historical Document',
  institution: 'Research Institution',
};

export function AnswerPage({
  inquiry,
  isSaved,
  onToggleSave,
  onSelectInquiry,
  onNavigate,
  canRunLiveResearch = false,
  onRefreshLiveResearch,
  isRefreshing = false,
}: AnswerPageProps) {
  const [selectedField, setSelectedField] = useState<string>('all');
  const [copied, setCopied] = useState(false);
  const [readProgress, setReadProgress] = useState(0);

  useEffect(() => {
    setSelectedField('all');
  }, [inquiry.slug]);

  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setReadProgress(0);
        return;
      }
      setReadProgress(Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [inquiry.slug]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in restricted context; ignore quietly
    }
  };

  const visibleFields =
    selectedField === 'all'
      ? inquiry.fieldInvestigations
      : inquiry.fieldInvestigations.filter((f) => f.fieldId === selectedField);

  const relatedInquiries = inquiry.relatedSlugs
    .map((slug) => CURATED_INQUIRIES.find((item) => item.slug === slug))
    .filter((item): item is InquiryAnswer => Boolean(item));

  const tocSections = [
    { id: 'direct-answer', label: 'A. The Direct Answer' },
    { id: 'understanding', label: 'B. Understanding the Question' },
    { id: 'relevant-fields', label: 'C. Relevant Fields' },
    { id: 'evidence-breakdown', label: 'D. What Evidence Establishes' },
    { id: 'final-conclusion', label: 'E. Final Conclusion' },
    { id: 'sources', label: 'F. Sources & References' },
  ];

  return (
    <div className="relative">
      {/* Subtle Top Reading Progress Hairline */}
      <div
        aria-hidden="true"
        className="fixed top-16 left-0 right-0 h-[2px] bg-stone-200/60 z-30 pointer-events-none"
      >
        <div
          className="h-full bg-[#1B365D] transition-[width] duration-150"
          style={{ width: `${readProgress}%` }}
        />
      </div>

      <article className="max-w-6xl mx-auto px-5 sm:px-8 pt-8 pb-16 sm:pt-12">
        {/* Top Back Navigation & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-stone-200">
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="inline-flex items-center gap-2 text-xs font-medium text-stone-600 hover:text-stone-900 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Archive</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            {canRunLiveResearch && onRefreshLiveResearch && (
              <button
                type="button"
                disabled={isRefreshing}
                onClick={() => onRefreshLiveResearch(inquiry.question)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-stone-300 text-stone-700 hover:border-[#1B365D] hover:text-[#1B365D] disabled:opacity-50 rounded-md transition-colors cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>
                  {inquiry.researchMeta ? 'Re-run Live Research' : 'Run Live Research'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-stone-300 text-stone-700 hover:border-stone-400 rounded-md transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#1B365D]" aria-hidden="true" />
                  <span>Link Copied</span>
                </>
              ) : (
                <>
                  <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy Link</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onToggleSave(inquiry)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium border rounded-md transition-colors cursor-pointer ${
                isSaved
                  ? 'bg-[#1B365D] border-[#1B365D] text-[#FBF9F5]'
                  : 'bg-white border-stone-300 text-stone-800 hover:border-stone-400'
              }`}
            >
              {isSaved ? (
                <>
                  <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Saved to Library</span>
                </>
              ) : (
                <>
                  <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Save Question</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Monograph Header */}
        <header className="pt-8 pb-10 border-b border-stone-200 max-w-4xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 font-medium mb-4 tabular-nums">
            <span className="font-mono text-stone-600">{inquiry.accessionCode}</span>
            <span aria-hidden="true">·</span>
            <span>{inquiry.researchMeta ? 'Live Research' : 'Curated Monograph'}</span>
            <span aria-hidden="true">·</span>
            <span>{inquiry.category}</span>
            <span aria-hidden="true">·</span>
            <span>{inquiry.readingMinutes} min read</span>
            <span aria-hidden="true">·</span>
            <span>{inquiry.fieldInvestigations.length} fields examined</span>
          </div>

          <h1 className="font-serif text-4xl sm:text-5xl lg:text-[52px] font-semibold text-stone-900 leading-[1.12] tracking-tight">
            {inquiry.question}
          </h1>
        </header>

        {/* Two-Column Asymmetric Reading Layout */}
        <div className="pt-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Sticky Table of Contents */}
          <aside className="hidden lg:block lg:col-span-3 sticky top-24">
            <p className="text-[11px] uppercase tracking-widest text-stone-500 font-medium mb-3">
              Investigation Sections
            </p>
            <nav aria-label="Answer sections" className="space-y-1.5 border-t border-stone-200 pt-3">
              {tocSections.map((sec) => (
                <a
                  key={sec.id}
                  href={`#${sec.id}`}
                  className="block py-1 text-xs font-medium text-stone-600 hover:text-[#1B365D] transition-colors"
                >
                  {sec.label}
                </a>
              ))}
            </nav>

            <div className="mt-8 pt-6 border-t border-stone-200 space-y-2">
              <p className="text-[11px] uppercase tracking-widest text-stone-500 font-medium">
                Disciplines Consulted
              </p>
              <p className="text-xs text-stone-600 leading-relaxed">
                {inquiry.fieldInvestigations.map((f) => f.fieldLabel).join(' · ')}
              </p>
            </div>
          </aside>

          {/* Main Reading Column */}
          <div className="lg:col-span-9 max-w-[72ch] space-y-14">
            {/* A. The Direct Answer */}
            <section id="direct-answer" className="scroll-mt-24">
              <p className="text-xs uppercase tracking-widest text-[#1B365D] font-semibold mb-3">
                A. The Direct Answer
              </p>
              <div className="bg-[#F3EFE7] border border-stone-200 rounded-lg p-6 sm:p-8">
                <p className="drop-cap text-base sm:text-lg text-stone-900 leading-[1.75]">
                  {inquiry.directAnswer}
                </p>
              </div>
            </section>

            {/* B. Understanding the Question */}
            <section id="understanding" className="scroll-mt-24 pt-2 border-t border-stone-200">
              <p className="text-xs uppercase tracking-widest text-stone-500 font-semibold mt-8 mb-2">
                B. Understanding the Question
              </p>
              <h2 className="font-serif text-3xl font-semibold text-stone-900 mb-4">
                What the question is really asking
              </h2>
              <p className="text-base text-stone-700 leading-[1.75] mb-6">
                {inquiry.understandingTheQuestion.coreMeaning}
              </p>

              <div className="divide-y divide-stone-200 border-y border-stone-200">
                {inquiry.understandingTheQuestion.interpretations.map((interp, idx) => (
                  <div key={interp.title} className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4">
                    <div className="sm:col-span-4">
                      <p className="text-sm font-semibold text-stone-900">
                        <span className="font-mono text-xs text-stone-400 mr-2 tabular-nums">
                          0{idx + 1}
                        </span>
                        {interp.title}
                      </p>
                    </div>
                    <div className="sm:col-span-8">
                      <p className="text-sm text-stone-600 leading-relaxed">
                        {interp.explanation}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* C. Explore Every Relevant Field */}
            <section id="relevant-fields" className="scroll-mt-24 pt-2 border-t border-stone-200">
              <p className="text-xs uppercase tracking-widest text-stone-500 font-semibold mt-8 mb-2">
                C. Explore Every Relevant Field
              </p>
              <h2 className="font-serif text-3xl font-semibold text-stone-900 mb-3">
                Cross-disciplinary evidence
              </h2>
              <p className="text-sm text-stone-600 mb-6 leading-relaxed">
                All 12 core knowledge disciplines are evaluated for each question, and only the {inquiry.fieldInvestigations.length} fields that genuinely contribute to this inquiry are included below.
              </p>

              {/* Interactive Discipline Tabs */}
              <div
                role="tablist"
                aria-label="Filter disciplines"
                className="flex flex-wrap items-center gap-y-2 p-1.5 bg-[#F3EFE7] border border-stone-200 rounded-lg mb-8"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedField === 'all'}
                  onClick={() => setSelectedField('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                    selectedField === 'all'
                      ? 'bg-[#1B365D] text-[#FBF9F5] shadow-xs'
                      : 'text-stone-700 hover:text-stone-900 hover:bg-white/60'
                  }`}
                >
                  All Relevant Fields ({inquiry.fieldInvestigations.length})
                </button>
                {inquiry.fieldInvestigations.map((field) => {
                  const active = selectedField === field.fieldId;
                  return (
                    <div key={field.fieldId} className="flex items-center">
                      <span
                        aria-hidden="true"
                        className="h-3.5 w-px bg-stone-300 mx-1"
                      />
                      <button
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSelectedField(field.fieldId)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#1B365D] text-[#FBF9F5] shadow-xs'
                            : 'text-stone-700 hover:text-stone-900 hover:bg-white/60'
                        }`}
                      >
                        {field.fieldLabel}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Field Modules */}
              <div className="space-y-8">
                {visibleFields.map((field) => (
                  <div
                    key={field.fieldId}
                    className="bg-white border border-stone-200 rounded-lg p-6 sm:p-7 space-y-5"
                  >
                    <div className="pb-4 border-b border-stone-200/80 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs uppercase tracking-widest text-[#1B365D] font-semibold">
                          {field.fieldLabel}
                        </p>
                        {field.subfields && field.subfields.length > 0 && (
                          <>
                            <span aria-hidden="true" className="text-stone-300">
                              ·
                            </span>
                            <p className="text-xs text-stone-500">
                              {field.subfields.join(' · ')}
                            </p>
                          </>
                        )}
                      </div>
                      <h3 className="font-serif text-2xl font-semibold text-stone-900">
                        {field.coreTakeaway}
                      </h3>
                    </div>

                    <div className="space-y-4 text-sm sm:text-[15px] leading-[1.7] text-stone-700">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">
                          1. What This Field Tells Us
                        </p>
                        <p>{field.findings}</p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">
                          2. Evidence and Reasoning
                        </p>
                        <p>{field.evidenceAndReasoning}</p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">
                          3. Key Thinkers, Studies, and Texts
                        </p>
                        <p className="text-stone-800 font-medium">
                          {field.keyThinkersAndWorks}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-stone-100">
                        <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">
                          4. Limitations and Disagreements
                        </p>
                        <p className="text-stone-600">{field.limitationsAndDisagreements}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* D. What the Evidence Establishes */}
            <section id="evidence-breakdown" className="scroll-mt-24 pt-2 border-t border-stone-200">
              <p className="text-xs uppercase tracking-widest text-stone-500 font-semibold mt-8 mb-2">
                D. What the Evidence Establishes
              </p>
              <h2 className="font-serif text-3xl font-semibold text-stone-900 mb-3">
                Separating facts, interpretations, and belief
              </h2>
              <p className="text-sm text-stone-600 mb-6 leading-relaxed">
                To prevent confusion between proven evidence and personal conviction, the findings above are sorted strictly by epistemic weight.
              </p>

              <div className="space-y-5">
                {EVIDENCE_SECTIONS.map((tier) => {
                  const items = inquiry.evidenceBreakdown[tier.key];
                  if (!items || items.length === 0) return null;
                  return (
                    <div
                      key={tier.key}
                      className="border border-stone-200 rounded-lg bg-white p-5 sm:p-6"
                    >
                      <h3 className="font-serif text-xl font-semibold text-stone-900">
                        {tier.label}
                      </h3>
                      <p className="text-xs text-stone-500 mt-0.5 mb-3.5">
                        {tier.description}
                      </p>
                      <ul className="space-y-2.5">
                        {items.map((point, i) => (
                          <li
                            key={i}
                            className="flex items-start gap-3 text-sm text-stone-700 leading-relaxed"
                          >
                            <span className="font-mono text-xs text-stone-400 mt-1 tabular-nums shrink-0">
                              {String(i + 1).padStart(2, '0')}
                            </span>
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* E. Final Conclusion */}
            <section id="final-conclusion" className="scroll-mt-24 pt-2 border-t border-stone-200">
              <p className="text-xs uppercase tracking-widest text-[#1B365D] font-semibold mt-8 mb-2">
                E. Final Conclusion
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-stone-900 mb-5">
                The most defensible answer
              </h2>

              <div className="bg-[#1C1917] text-[#FBF9F5] rounded-lg p-6 sm:p-8 space-y-5">
                <p className="font-serif text-2xl sm:text-[26px] font-medium leading-[1.35] text-[#FBF9F5]">
                  {inquiry.finalConclusion.summary}
                </p>

                <div className="pt-4 border-t border-stone-700 space-y-3 text-sm sm:text-[15px] text-stone-300 leading-[1.75]">
                  <p>{inquiry.finalConclusion.synthesisReasoning}</p>
                </div>

                <div className="pt-4 border-t border-stone-700">
                  <p className="text-[11px] uppercase tracking-widest text-stone-400 font-medium mb-1">
                    Scope &amp; Certainty Boundary
                  </p>
                  <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                    {inquiry.finalConclusion.certaintyBoundary}
                  </p>
                </div>
              </div>
            </section>

            {/* F. Sources and References */}
            <section id="sources" className="scroll-mt-24 pt-2 border-t border-stone-200">
              <p className="text-xs uppercase tracking-widest text-stone-500 font-semibold mt-8 mb-2">
                F. Sources and References
              </p>
              <h2 className="font-serif text-3xl font-semibold text-stone-900 mb-2">
                Primary texts, studies, and works cited
              </h2>
              <p className="text-xs text-stone-500 mb-6 leading-relaxed">
                Every reference below identifies the real author, work, relevant section or journal citation, and canonical public catalog or publisher link.
              </p>

              {inquiry.researchMeta && (
                <div className="bg-[#F7F4EE] border border-stone-200 rounded-lg p-5 mb-6 space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-stone-200/80 pb-3">
                    <p className="text-xs uppercase tracking-widest text-[#1B365D] font-semibold">
                      Source Retrieval &amp; Verification Record
                    </p>
                    <p className="text-xs text-stone-500 tabular-nums">
                      {inquiry.researchMeta.retrievedRecordCount} retrieved ·{' '}
                      {inquiry.researchMeta.verifiedCitationCount} verified live ·{' '}
                      {(inquiry.researchMeta.durationMs / 1000).toFixed(1)}s
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 text-xs">
                    {inquiry.researchMeta.connectorStatuses.map((conn) => {
                      const statusLabel =
                        conn.status === 'ok'
                          ? `${conn.resultCount} retrieved`
                          : conn.status === 'rate_limited'
                          ? 'Rate-limited (optional key)'
                          : conn.status === 'empty'
                          ? '0 matching records'
                          : conn.status === 'skipped'
                          ? 'Omitted for discipline scope'
                          : 'Unavailable';
                      return (
                        <div
                          key={conn.name}
                          className="flex items-baseline justify-between gap-3 py-1 border-b border-stone-200/60"
                          title={conn.message}
                        >
                          <span className="font-medium text-stone-800">
                            {conn.name}
                          </span>
                          <span
                            className={`tabular-nums ${
                              conn.status === 'ok'
                                ? 'text-[#1B365D] font-medium'
                                : 'text-stone-500'
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {inquiry.sources.length === 0 ? (
                <div className="bg-white border border-stone-200 rounded-lg p-5 text-sm text-stone-600 leading-relaxed">
                  No direct external records met citation thresholds across the queried databases for this question. In accordance with editorial standards, no synthetic citations were added.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {inquiry.sources.map((src, index) => {
                    const safeHref = getSafeHttpUrl(src.url);
                    return (
                      <div
                        key={src.id}
                        className="bg-white border border-stone-200 rounded-lg p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                      >
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                            <span className="font-mono tabular-nums text-stone-400">
                              [{index + 1}]
                            </span>
                            <span>{SOURCE_TYPE_LABELS[src.type]}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{src.year}</span>
                            {inquiry.researchMeta && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={
                                    src.verificationStatus === 'curated_reference'
                                      ? 'text-[#1B365D] font-medium'
                                      : 'text-stone-500'
                                  }
                                >
                                  {src.verificationStatus === 'curated_reference'
                                    ? 'Verified Live Source'
                                    : 'Link Verification Pending'}
                                </span>
                              </>
                            )}
                          </div>

                          <h3 className="font-serif text-xl font-semibold text-stone-900">
                            {src.title}
                          </h3>

                          <p className="text-sm font-medium text-stone-700">
                            {src.authorOrOrigin}
                          </p>

                          <p className="text-xs text-stone-600 leading-relaxed">
                            Relevant section: {src.passageOrSection}
                          </p>

                          {src.note && (
                            <p className="text-[11px] text-stone-500 leading-relaxed">
                              {src.note}
                            </p>
                          )}
                        </div>

                        {safeHref ? (
                          <a
                            href={safeHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1B365D] bg-[#FBF9F5] border border-stone-300 hover:border-[#1B365D] rounded-md transition-colors whitespace-nowrap shrink-0 self-start"
                          >
                            <span>View Reference</span>
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                        ) : (
                          <span className="text-xs text-stone-400 shrink-0 self-start">
                            Invalid reference link
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Related Monographs */}
            {relatedInquiries.length > 0 && (
              <section className="pt-8 border-t border-stone-200">
                <p className="text-xs uppercase tracking-widest text-stone-500 font-medium mb-4">
                  Continue Investigating
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {relatedInquiries.map((rel) => (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => onSelectInquiry(rel.slug)}
                      className="group text-left p-5 bg-white border border-stone-200 hover:border-stone-400 rounded-lg transition-colors flex flex-col justify-between gap-4 cursor-pointer"
                    >
                      <div className="space-y-1.5">
                        <p className="text-xs text-stone-500">{rel.category}</p>
                        <p className="font-serif text-lg font-semibold text-stone-900 group-hover:text-[#1B365D] transition-colors leading-snug">
                          {rel.question}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1B365D]">
                        Read monograph
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </article>
    </div>
  );
}
