import { ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, Info } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PendingInvestigationPlan } from '../types/inquiry';
import { AppRoute } from './Navbar';

interface PendingResearchViewProps {
  plan: PendingInvestigationPlan;
  isSaved: boolean;
  engineConnected?: boolean;
  onRunLiveResearch?: (query: string) => void;
  onSaveCustomQuestion: (question: string) => void;
  onSelectInquiry: (slug: string) => void;
  onNavigate: (route: AppRoute) => void;
}

export function PendingResearchView({
  plan,
  isSaved,
  engineConnected = false,
  onRunLiveResearch,
  onSaveCustomQuestion,
  onSelectInquiry,
  onNavigate,
}: PendingResearchViewProps) {
  const [selectedField, setSelectedField] = useState<string>('all');

  useEffect(() => {
    setSelectedField('all');
  }, [plan.query]);

  const visibleFields =
    selectedField === 'all'
      ? plan.candidateFields
      : plan.candidateFields.filter((f) => f.fieldId === selectedField);

  return (
    <main className="max-w-4xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
      <div className="pb-6 border-b border-stone-200 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="inline-flex items-center gap-2 text-xs font-medium text-stone-600 hover:text-stone-900 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Search</span>
        </button>

        <button
          type="button"
          onClick={() => onSaveCustomQuestion(plan.query)}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium border rounded-md transition-colors cursor-pointer ${
            isSaved
              ? 'bg-[#1B365D] border-[#1B365D] text-[#FBF9F5]'
              : 'bg-white border-stone-300 text-stone-800 hover:border-stone-400'
          }`}
        >
          {isSaved ? (
            <>
              <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Saved in Research Queue</span>
            </>
          ) : (
            <>
              <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Save Question for Later</span>
            </>
          )}
        </button>
      </div>

      <header className="pt-8 pb-8 border-b border-stone-200">
        <p className="text-xs uppercase tracking-widest text-stone-500 font-medium mb-3">
          New Inquiry · Structured Research Plan
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-stone-900 leading-tight">
          {plan.query}
        </h1>
      </header>

      {/* Honest Engine Status Notice */}
      <section className="mt-8 bg-[#F3EFE7] border border-stone-200 rounded-lg p-6 sm:p-7 space-y-4">
        <div className="flex items-start gap-3">
          <Info className="w-5 h-5 text-[#1B365D] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-2">
            {engineConnected ? (
              <>
                <h2 className="font-serif text-2xl font-semibold text-stone-900">
                  Live multi-source research engine is ready
                </h2>
                <p className="text-sm sm:text-base text-stone-700 leading-relaxed">
                  Our classifier evaluated all {plan.evaluatedDisciplineCount} core disciplines and identified the {plan.candidateFields.length} fields that genuinely contribute below. Launch live synthesis to retrieve sources from academic indexes, philosophical encyclopedias, historical archives, and verified web search.
                </p>
                {onRunLiveResearch && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => onRunLiveResearch(plan.query)}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#1B365D] text-[#FBF9F5] hover:bg-[#142847] rounded-md transition-colors cursor-pointer"
                    >
                      <span>Run Live Research Now</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </>
            ) : (
              <>
                <h2 className="font-serif text-2xl font-semibold text-stone-900">
                  Live research synthesis is not yet connected
                </h2>
                <p className="text-sm sm:text-base text-stone-700 leading-relaxed">
                  FIRST PRINCIPLES never invents citations, fabricated studies, or premature certainty. Configure GEMINI_API_KEY in server secrets to run live multi-source research. In the meantime, our classifier evaluated all {plan.evaluatedDisciplineCount} core disciplines and selected only the {plan.candidateFields.length} fields that genuinely contribute below.
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Candidate Fields with Selectable Tabs & Clarifying Questions */}
      <section className="mt-10 space-y-8">
        <div>
          <h3 className="font-serif text-2xl font-semibold text-stone-900 mb-2">
            1. Relevant Disciplines Identified ({plan.candidateFields.length} of {plan.evaluatedDisciplineCount})
          </h3>
          <p className="text-sm text-stone-600 mb-5">
            Select a discipline to inspect its specific contribution to this question.
          </p>

          <div
            role="tablist"
            aria-label="Filter classified disciplines"
            className="flex flex-wrap items-center gap-y-2 p-1.5 bg-[#F3EFE7] border border-stone-200 rounded-lg mb-6"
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
              All Relevant Fields ({plan.candidateFields.length})
            </button>
            {plan.candidateFields.map((field) => {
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

          <div className="divide-y divide-stone-200 border border-stone-200 rounded-lg bg-white">
            {visibleFields.map((field) => (
              <div key={field.fieldId} className="p-5 grid grid-cols-1 sm:grid-cols-12 gap-2">
                <div className="sm:col-span-4 space-y-1">
                  <p className="text-sm font-semibold text-[#1B365D]">
                    {field.fieldLabel}
                  </p>
                  {field.subfields && field.subfields.length > 0 && (
                    <p className="text-xs text-stone-500 leading-relaxed">
                      {field.subfields.join(' · ')}
                    </p>
                  )}
                </div>
                <p className="sm:col-span-8 text-sm text-stone-600 leading-relaxed">
                  {field.whyRelevant}
                </p>
              </div>
            ))}
          </div>

          {plan.excludedFieldLabels.length > 0 && (
            <p className="text-xs text-stone-500 mt-3 leading-relaxed">
              Disciplines evaluated and omitted as non-essential for this specific question:{' '}
              {plan.excludedFieldLabels.join(' · ')}
            </p>
          )}
        </div>

        <div>
          <h3 className="font-serif text-2xl font-semibold text-stone-900 mb-3">
            2. Clarifying Steps Before Concluding
          </h3>
          <ul className="space-y-2.5 bg-white border border-stone-200 rounded-lg p-5">
            {plan.clarifyingQuestions.map((q, idx) => (
              <li key={idx} className="flex items-start gap-3 text-sm text-stone-700">
                <span className="font-mono text-xs text-stone-400 mt-0.5 tabular-nums">
                  0{idx + 1}
                </span>
                <span>{q}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Closest Curated Monographs */}
      <section className="mt-12 pt-8 border-t border-stone-200">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-serif text-2xl font-semibold text-stone-900">
            Closest Curated Investigations Available Now
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="text-xs font-medium text-[#1B365D] hover:underline underline-offset-4 cursor-pointer"
          >
            View full archive
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {plan.closestCuratedInquiries.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectInquiry(item.slug)}
              className="group text-left p-5 bg-white border border-stone-200 hover:border-stone-400 rounded-lg transition-colors flex flex-col justify-between gap-4 cursor-pointer"
            >
              <div className="space-y-1.5">
                <p className="text-xs text-stone-500">{item.category}</p>
                <p className="font-serif text-lg font-semibold text-stone-900 group-hover:text-[#1B365D] transition-colors">
                  {item.question}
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
    </main>
  );
}
