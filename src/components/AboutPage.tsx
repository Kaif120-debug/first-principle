import { Compass } from 'lucide-react';
import { useState } from 'react';
import { KNOWLEDGE_DISCIPLINES } from '../types/inquiry';
import { AppRoute } from './Navbar';

interface AboutPageProps {
  onNavigate: (route: AppRoute) => void;
}

const QUALITY_RULES = [
  'Truth and evidence come before popularity.',
  'Never simply flatter or agree with the questioner.',
  'No generic motivational platitudes or empty comfort.',
  'Do not treat every opinion as equally supported by evidence.',
  'Never confuse religious faith claims with empirical scientific proof.',
  'Never assume something is morally right merely because it occurs in nature.',
  'Never treat long-standing tradition as a substitute for proof.',
  'Never hide valid evidence because it challenges a popular belief.',
  'Never invent false certainty when the evidence remains incomplete.',
  'Use clear, plain language while preserving genuine intellectual depth.',
];

const ARCHITECTURE_MODULES = [
  {
    title: 'AI Synthesis Engine',
    interfaceName: 'ILLMSynthesizer',
    description:
      'Orchestrates structured multi-step decomposition, cross-disciplinary investigation, and non-contradictory synthesis.',
  },
  {
    title: 'Web & Primary Text Retrieval',
    interfaceName: 'ISourceRetriever',
    description:
      'Queries peer-reviewed studies, classical philosophical texts, historical archives, and scriptural passages.',
  },
  {
    title: 'Citation Verification Layer',
    interfaceName: 'ICitationVerifier',
    description:
      'Validates exact authors, chapters, publication dates, and live URLs before any reference is rendered.',
  },
  {
    title: 'Persistent User Library',
    interfaceName: 'ISavedQuestionsRepository',
    description:
      'Currently backed by local browser storage and architected to swap cleanly to a persistent user database.',
  },
];

export function AboutPage({ onNavigate }: AboutPageProps) {
  const [plateFailed, setPlateFailed] = useState(false);

  return (
    <main className="max-w-6xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-16">
      {/* Mission Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch pb-14 border-b border-stone-200">
        <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <p className="text-xs uppercase tracking-widest text-stone-500 font-medium">
              Mission &amp; Editorial Charter
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-stone-900 leading-[1.12]">
              We don’t need more opinions on the internet. We need a better way to understand things.
            </h1>
            <p className="text-base sm:text-lg text-stone-600 leading-relaxed max-w-2xl">
              The internet has answers to almost every question, yet finding what is actually true remains difficult. Ask about marriage, feminism, religion, politics, or human nature, and you are met with a hundred competing opinions. FIRST PRINCIPLES investigates each question across every relevant discipline, presents the evidence and original sources, and reaches one clear, reasoned conclusion.
            </p>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('explore')}
              className="px-5 py-2.5 text-sm font-medium text-[#FBF9F5] bg-[#1B365D] hover:bg-[#142847] rounded-md transition-colors cursor-pointer"
            >
              Explore Curated Monographs
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="text-sm font-medium text-stone-700 hover:text-stone-900 hover:underline underline-offset-4 cursor-pointer"
            >
              Ask a Question
            </button>
          </div>
        </div>

        <div className="lg:col-span-5">
          {!plateFailed ? (
            <figure className="h-full flex flex-col">
              <div className="flex-1 min-h-[260px] overflow-hidden rounded-lg border border-stone-200 bg-[#EAE4D9]">
                <img
                  src="/src/assets/images/archival_knowledge_plate_1797181418640.jpg"
                  alt="Stacked linen-bound monographs, brass divider compass, and ivory archival paper on limestone"
                  referrerPolicy="no-referrer"
                  onError={() => setPlateFailed(true)}
                  className="w-full h-full object-cover"
                />
              </div>
              <figcaption className="text-xs font-serif italic text-stone-500 mt-2.5">
                Fig. 2 — Measured synthesis weighs historical precedent, empirical observation, and philosophical logic together.
              </figcaption>
            </figure>
          ) : (
            <div className="h-full min-h-[260px] rounded-lg border border-stone-200 bg-[#F3EFE7] p-8 flex flex-col justify-center">
              <Compass className="w-7 h-7 text-stone-500 mb-3" />
              <p className="font-serif text-2xl text-stone-900">
                Understand Before You Believe
              </p>
              <p className="text-sm text-stone-600 mt-2">
                Disciplined inquiry across science, philosophy, history, and human nature.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Ten Quality Principles */}
      <section className="pb-14 border-b border-stone-200">
        <div className="max-w-2xl mb-8">
          <p className="text-xs uppercase tracking-widest text-stone-500 font-medium mb-2">
            Intellectual Standards
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-stone-900">
            Ten rules governing every investigation
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-4">
          {QUALITY_RULES.map((rule, idx) => (
            <div
              key={idx}
              className="py-3.5 border-b border-stone-200/80 flex items-baseline gap-4"
            >
              <span className="font-mono text-xs text-[#1B365D] font-medium tabular-nums shrink-0">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <p className="text-sm sm:text-base text-stone-800 leading-relaxed">
                {rule}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Twelve Core Disciplines */}
      <section className="pb-14 border-b border-stone-200">
        <div className="max-w-2xl mb-8">
          <p className="text-xs uppercase tracking-widest text-stone-500 font-medium mb-2">
            Knowledge Taxonomy
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-stone-900">
            Twelve core disciplines evaluated for every question
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-stone-600 leading-relaxed">
            Every inquiry is screened across all twelve domains, yet only the disciplines that genuinely contribute evidence or reasoning appear in the final answer—never forced, and never conflated with one another.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {KNOWLEDGE_DISCIPLINES.map((disc) => (
            <div
              key={disc.id}
              className="bg-white border border-stone-200 rounded-lg p-5 space-y-2"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-serif text-xl font-semibold text-stone-900">
                  {disc.label}
                </h3>
                <span className="font-mono text-xs text-stone-400 tabular-nums">
                  {String(disc.order).padStart(2, '0')}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                {disc.summary}
              </p>
              {disc.subfields && (
                <p className="text-xs text-[#1B365D] pt-1 leading-relaxed">
                  Includes: {disc.subfields.join(' · ')}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Future Technical Architecture */}
      <section>
        <div className="max-w-2xl mb-8">
          <p className="text-xs uppercase tracking-widest text-stone-500 font-medium mb-2">
            System Architecture
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-stone-900">
            Built for verified, retrieval-backed research
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-stone-600 leading-relaxed">
            This initial version presents a complete frontend and curated reference archive while keeping clean service contracts ready for live backend integration.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {ARCHITECTURE_MODULES.map((mod) => (
            <div
              key={mod.interfaceName}
              className="bg-white border border-stone-200 rounded-lg p-6 space-y-2"
            >
              <p className="font-mono text-xs text-[#1B365D]">{mod.interfaceName}</p>
              <h3 className="font-serif text-2xl font-semibold text-stone-900">
                {mod.title}
              </h3>
              <p className="text-sm text-stone-600 leading-relaxed">
                {mod.description}
              </p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
