import { ArrowRight, Bookmark, BookmarkCheck, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CURATED_INQUIRIES } from '../data/inquiries';
import { ExploreCategory, InquiryAnswer } from '../types/inquiry';

interface ExplorePageProps {
  savedSlugs: Set<string>;
  researchedInquiries?: InquiryAnswer[];
  onSelectInquiry: (slug: string) => void;
  onToggleSave: (inquiry: InquiryAnswer) => void;
}

const CATEGORIES: ExploreCategory[] = [
  'All',
  'Relationships & Family',
  'Human Nature & Mind',
  'Society, Law & Politics',
  'Religion & Meaning',
  'Economics & Life',
];

export function ExplorePage({
  savedSlugs,
  researchedInquiries = [],
  onSelectInquiry,
  onToggleSave,
}: ExplorePageProps) {
  const [selectedCategory, setSelectedCategory] =
    useState<ExploreCategory>('All');
  const [filterText, setFilterText] = useState('');

  const allInquiries = useMemo(() => {
    const liveSlugs = new Set(researchedInquiries.map((item) => item.slug));
    return [
      ...researchedInquiries,
      ...CURATED_INQUIRIES.filter((item) => !liveSlugs.has(item.slug)),
    ];
  }, [researchedInquiries]);

  const filtered = useMemo(() => {
    const clean = filterText.trim().toLowerCase();
    return allInquiries.filter((item) => {
      const categoryMatch =
        selectedCategory === 'All' || item.category === selectedCategory;
      if (!categoryMatch) return false;
      if (!clean) return true;
      return (
        item.question.toLowerCase().includes(clean) ||
        item.directAnswer.toLowerCase().includes(clean) ||
        item.fieldInvestigations.some((f) =>
          f.fieldLabel.toLowerCase().includes(clean)
        )
      );
    });
  }, [allInquiries, selectedCategory, filterText]);

  return (
    <main className="max-w-6xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
      <div className="max-w-2xl mb-10">
        <p className="text-xs uppercase tracking-widest text-stone-500 font-medium mb-2">
          Knowledge Archive
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-stone-900">
          Explore Questions by Discipline
        </h1>
        <p className="mt-3 text-base text-stone-600 leading-relaxed">
          Each monograph examines a fundamental human question across its relevant disciplines, separates verified fact from interpretation, and reaches one reasoned conclusion.
        </p>
      </div>

      {/* Interactive Filter Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-stone-200">
        <div
          role="tablist"
          aria-label="Filter inquiries by category"
          className="flex flex-wrap items-center gap-1.5"
        >
          {CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#1B365D] text-[#FBF9F5]'
                    : 'bg-[#F3EFE7] text-stone-700 hover:bg-[#EAE4D9] hover:text-stone-900'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72 shrink-0">
          <Search
            className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter by topic or field..."
            aria-label="Filter monographs"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-stone-300 rounded-md text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-[#1B365D]"
          />
        </div>
      </div>

      {/* Catalog List */}
      {filtered.length === 0 ? (
        <div className="py-16 text-center border-b border-stone-200">
          <p className="font-serif text-2xl text-stone-800">
            No matching inquiries in this category.
          </p>
          <p className="text-sm text-stone-600 mt-2">
            Clear your filter or select another category above.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('All');
              setFilterText('');
            }}
            className="mt-5 px-4 py-2 text-xs font-medium bg-[#1B365D] text-white rounded-md cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="divide-y divide-stone-200">
          {filtered.map((item) => {
            const isSaved = savedSlugs.has(item.slug);
            return (
              <article
                key={item.id}
                className="py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
              >
                <div className="lg:col-span-3 space-y-1.5">
                  <p className="font-mono text-xs text-stone-500 tabular-nums">
                    {item.accessionCode} ·{' '}
                    <span className="font-sans">
                      {item.researchMeta ? 'Live Research' : 'Curated Monograph'}
                    </span>
                  </p>
                  <p className="text-xs font-medium text-stone-700">
                    {item.category}
                  </p>
                  <p className="text-xs text-stone-500 tabular-nums">
                    {item.readingMinutes} min read · {item.sources.length} sources
                  </p>
                </div>

                <div className="lg:col-span-7 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => onSelectInquiry(item.slug)}
                    className="text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B365D] rounded-xs"
                  >
                    <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-stone-900 group-hover:text-[#1B365D] transition-colors">
                      {item.question}
                    </h2>
                  </button>
                  <p className="text-sm sm:text-base text-stone-600 leading-relaxed line-clamp-3">
                    {item.directAnswer}
                  </p>
                  <p className="text-xs text-stone-500 pt-1">
                    Fields: {item.fieldInvestigations.map((f) => f.fieldLabel).join(' · ')}
                  </p>
                </div>

                <div className="lg:col-span-2 flex lg:flex-col items-center lg:items-end justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectInquiry(item.slug)}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1B365D] hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
                  >
                    <span>Read</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleSave(item)}
                    aria-label={isSaved ? 'Remove from Saved' : 'Save question'}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      isSaved
                        ? 'bg-[#1B365D]/10 border-[#1B365D]/30 text-[#1B365D]'
                        : 'bg-white border-stone-300 text-stone-700 hover:border-stone-400'
                    }`}
                  >
                    {isSaved ? (
                      <>
                        <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Saved</span>
                      </>
                    ) : (
                      <>
                        <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Save</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
