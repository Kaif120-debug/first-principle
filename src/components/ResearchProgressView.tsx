import { AlertCircle, ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';

interface ResearchProgressViewProps {
  question: string;
  error: string | null;
  onRetry: () => void;
  onBack: () => void;
}

const LIVE_STAGES = [
  'Analysing question and evaluating all 12 core knowledge disciplines',
  'Querying OpenAlex, Crossref, PubMed, Semantic Scholar, and arXiv',
  'Searching Stanford Encyclopedia of Philosophy, Project Gutenberg, and primary texts',
  'Assessing evidence quality, identifying disagreements, and verifying citations',
  'Synthesizing one reasoned conclusion from retrieved sources',
];

export function ResearchProgressView({
  question,
  error,
  onRetry,
  onBack,
}: ResearchProgressViewProps) {
  const [stageIndex, setStageIndex] = useState(0);

  useEffect(() => {
    if (error) return;
    setStageIndex(0);
    const interval = setInterval(() => {
      setStageIndex((prev) =>
        prev < LIVE_STAGES.length - 1 ? prev + 1 : prev
      );
    }, 2800);
    return () => clearInterval(interval);
  }, [question, error]);

  return (
    <main className="max-w-3xl mx-auto px-5 sm:px-8 py-16 sm:py-24">
      <div className="pb-6 border-b border-stone-200">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-medium text-stone-600 hover:text-stone-900 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Search</span>
        </button>
      </div>

      <div className="pt-10 space-y-8">
        <div className="space-y-3">
          <p className="text-xs uppercase tracking-widest text-[#1B365D] font-semibold">
            {error ? 'Research Engine Error' : 'Live Multi-Source Investigation'}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-stone-900 leading-tight">
            {question}
          </h1>
        </div>

        {error ? (
          <div className="bg-white border border-stone-300 rounded-lg p-6 sm:p-8 space-y-4">
            <div className="flex items-start gap-3">
              <AlertCircle
                className="w-5 h-5 text-stone-800 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-2">
                <h2 className="font-serif text-2xl font-semibold text-stone-900">
                  Unable to complete live research
                </h2>
                <p className="text-sm text-stone-700 leading-relaxed">{error}</p>
                <p className="text-xs text-stone-500 leading-relaxed">
                  FIRST PRINCIPLES does not substitute hardcoded sample answers or unverified citations when a live request fails.
                </p>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#1B365D] text-[#FBF9F5] hover:bg-[#142847] rounded-md transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Retry Investigation</span>
              </button>
              <button
                type="button"
                onClick={onBack}
                className="px-4 py-2 text-xs font-medium bg-white border border-stone-300 text-stone-700 hover:border-stone-400 rounded-md transition-colors cursor-pointer"
              >
                Return to Search
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-[#F3EFE7] border border-stone-200 rounded-lg p-6 sm:p-8 space-y-6">
            <div className="flex items-center gap-3">
              <Loader2
                className="w-5 h-5 text-[#1B365D] animate-spin shrink-0"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-stone-900">
                Retrieving primary sources and synthesizing cross-disciplinary findings...
              </p>
            </div>

            <ol className="space-y-3 border-t border-stone-200/90 pt-5">
              {LIVE_STAGES.map((label, idx) => {
                const isDone = idx < stageIndex;
                const isCurrent = idx === stageIndex;
                return (
                  <li
                    key={label}
                    className={`flex items-baseline gap-3 text-sm transition-opacity ${
                      isDone
                        ? 'text-stone-500'
                        : isCurrent
                        ? 'text-stone-900 font-medium'
                        : 'text-stone-400'
                    }`}
                  >
                    <span className="font-mono text-xs tabular-nums shrink-0">
                      0{idx + 1}
                    </span>
                    <span>{label}</span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </div>
    </main>
  );
}
