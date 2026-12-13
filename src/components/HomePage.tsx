import { ArrowRight, BookOpen } from 'lucide-react';
import React, { useState } from 'react';
import { CURATED_INQUIRIES, SUGGESTED_QUESTION_SLUGS } from '../data/inquiries';
import { InquiryAnswer } from '../types/inquiry';
import { AppRoute } from './Navbar';
import { SearchBar } from './SearchBar';

interface HomePageProps {
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onSubmitQuery: (query: string) => void;
  onSelectInquiry: (slug: string) => void;
  onNavigate: (route: AppRoute) => void;
}

const METHODOLOGY_STEPS = [
  {
    index: '01',
    title: 'Clarify the Question',
    body: 'Separate hidden definitions and everyday assumptions before jumping to conclusions.',
  },
  {
    index: '02',
    title: 'Investigate Relevant Fields',
    body: 'Examine science, biology, history, psychology, philosophy, economics, and religion—only where genuinely applicable.',
  },
  {
    index: '03',
    title: 'Distinguish Fact from Belief',
    body: 'Separate proven evidence and strong consensus from philosophical interpretation and faith claims.',
  },
  {
    index: '04',
    title: 'Reach One Reasoned Conclusion',
    body: 'Synthesize the strongest evidence into one clear, honest answer—including what remains uncertain.',
  },
];

export function HomePage({
  searchInputRef,
  onSubmitQuery,
  onSelectInquiry,
  onNavigate,
}: HomePageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const suggestedInquiries = SUGGESTED_QUESTION_SLUGS.map((slug) =>
    CURATED_INQUIRIES.find((item) => item.slug === slug)
  ).filter((item): item is InquiryAnswer => Boolean(item));

  const featuredLead = CURATED_INQUIRIES[1]; // Is human nature naturally good or evil?

  return (
    <main>
      {/* Hero Search Section */}
      <section className="pt-14 pb-14 sm:pt-20 sm:pb-20 border-b border-stone-200/80">
        <div className="max-w-4xl mx-auto px-5 sm:px-8 text-center">
          <p className="text-xs uppercase tracking-[0.2em] text-stone-500 font-medium mb-4">
            Understand before you believe
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl lg:text-[58px] font-semibold text-stone-900 leading-[1.12] tracking-tight mx-auto max-w-3xl">
            Every question deserves a deeper answer.
          </h1>
          <p className="mt-5 text-base sm:text-lg text-stone-600 max-w-2xl mx-auto leading-relaxed">
            Ask anything. Explore every relevant perspective. Understand the evidence. Reach a clear conclusion.
          </p>

          <div className="mt-9 max-w-3xl mx-auto text-left">
            <SearchBar
              inputRef={searchInputRef}
              onSubmitQuery={onSubmitQuery}
              onSelectCurated={onSelectInquiry}
              size="hero"
            />
          </div>

          {/* Suggested Questions */}
          <div className="mt-10 max-w-3xl mx-auto text-left">
            <div className="flex items-center justify-between mb-3.5">
              <p className="text-xs uppercase tracking-widest text-stone-500 font-medium">
                Suggested Questions
              </p>
              <button
                type="button"
                onClick={() => onNavigate('explore')}
                className="text-xs font-medium text-[#1B365D] hover:underline underline-offset-4 cursor-pointer"
              >
                Browse all {CURATED_INQUIRIES.length} monographs
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 border-t border-stone-200 pt-3">
              {suggestedInquiries.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectInquiry(item.slug)}
                  className="group flex items-center justify-between gap-3 py-2.5 border-b border-stone-200/70 text-left hover:border-stone-400 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B365D] rounded-xs"
                >
                  <span className="text-sm font-medium text-stone-800 group-hover:text-[#1B365D] transition-colors">
                    {item.question}
                  </span>
                  <ArrowRight
                    className="w-3.5 h-3.5 text-stone-400 group-hover:text-[#1B365D] group-hover:translate-x-0.5 transition-all shrink-0"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* How the Platform Works */}
      <section className="py-16 sm:py-20 border-b border-stone-200/80 bg-[#F7F4EE]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-xs uppercase tracking-widest text-stone-500 font-medium mb-2">
              Method of Inquiry
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-stone-900">
              Beyond surface opinions and scattered noise
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {METHODOLOGY_STEPS.map((step) => (
              <div
                key={step.index}
                className="pt-5 border-t border-stone-300 space-y-2.5"
              >
                <p className="font-mono text-xs text-[#1B365D] font-medium tabular-nums">
                  {step.index}
                </p>
                <h3 className="font-serif text-xl font-semibold text-stone-900">
                  {step.title}
                </h3>
                <p className="text-sm text-stone-600 leading-relaxed">
                  {step.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Investigation Editorial Split */}
      <section className="py-16 sm:py-20">
        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6">
              {!heroImgFailed ? (
                <figure className="h-full flex flex-col">
                  <div className="relative flex-1 min-h-[280px] overflow-hidden rounded-lg border border-stone-200 bg-[#EAE4D9]">
                    <img
                      src="/src/assets/images/editorial_research_library_1797181418289.jpg"
                      alt="Classic research library reading table with open philosophical and scientific books under warm natural window light"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <figcaption className="text-xs font-serif italic text-stone-500 mt-2.5">
                    Fig. 1 — Cross-disciplinary synthesis draws from primary historical, scientific, and philosophical records rather than consensus polls.
                  </figcaption>
                </figure>
              ) : (
                <div className="h-full min-h-[280px] rounded-lg border border-stone-200 bg-[#F3EFE7] p-8 flex flex-col justify-center items-start">
                  <BookOpen className="w-7 h-7 text-stone-500 mb-3" />
                  <p className="font-serif text-2xl text-stone-800">
                    Archival Research Reading Room
                  </p>
                  <p className="text-sm text-stone-600 mt-2">
                    Primary texts, peer-reviewed empirical studies, and disciplined synthesis.
                  </p>
                </div>
              )}
            </div>

            <div className="lg:col-span-6 flex flex-col justify-between py-2">
              <div className="space-y-4">
                <p className="text-xs text-stone-500 font-medium">
                  Featured Monograph · {featuredLead.accessionCode} · {featuredLead.category}
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-stone-900 leading-tight">
                  {featuredLead.question}
                </h2>
                <p className="text-base text-stone-700 leading-relaxed">
                  {featuredLead.directAnswer}
                </p>
                <p className="text-xs text-stone-500 pt-1">
                  Examined across {featuredLead.fieldInvestigations.map((f) => f.fieldLabel).join(' · ')}
                </p>
              </div>

              <div className="pt-8 flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={() => onSelectInquiry(featuredLead.slug)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#FBF9F5] bg-[#1B365D] hover:bg-[#142847] rounded-md transition-colors cursor-pointer"
                >
                  <span>Read Full Investigation</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="text-sm font-medium text-stone-700 hover:text-stone-900 hover:underline underline-offset-4 cursor-pointer"
                >
                  Read our truth &amp; evidence standards
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
