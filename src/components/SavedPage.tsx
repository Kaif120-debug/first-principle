import { ArrowRight, Bookmark, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { SavedQuestionRecord } from '../types/inquiry';
import { AppRoute } from './Navbar';

interface SavedPageProps {
  savedItems: SavedQuestionRecord[];
  onOpenCurated: (slug: string) => void;
  onOpenCustomPending: (query: string) => void;
  onRemoveItem: (id: string) => void;
  onUpdateNote: (id: string, note: string) => void;
  onNavigate: (route: AppRoute) => void;
}

export function SavedPage({
  savedItems,
  onOpenCurated,
  onOpenCustomPending,
  onRemoveItem,
  onUpdateNote,
  onNavigate,
}: SavedPageProps) {
  const [filter, setFilter] = useState<'all' | 'curated' | 'queue'>('all');

  const filteredItems = savedItems.filter((item) => {
    if (filter === 'curated') return !item.isCustomPending;
    if (filter === 'queue') return Boolean(item.isCustomPending);
    return true;
  });

  return (
    <main className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
      <div className="pb-8 border-b border-stone-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-stone-500 font-medium mb-2">
            Personal Reading List
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-stone-900">
            Saved Questions
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-stone-600 max-w-xl">
            Return to curated investigations or keep custom questions and personal study notes in your local reading library.
          </p>
        </div>

        {savedItems.length > 0 && (
          <div
            role="tablist"
            aria-label="Filter saved questions"
            className="flex items-center gap-1.5"
          >
            {[
              { id: 'all' as const, label: `All (${savedItems.length})` },
              {
                id: 'curated' as const,
                label: `Monographs (${savedItems.filter((i) => !i.isCustomPending).length})`,
              },
              {
                id: 'queue' as const,
                label: `Research Queue (${savedItems.filter((i) => i.isCustomPending).length})`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  filter === tab.id
                    ? 'bg-[#1B365D] text-[#FBF9F5]'
                    : 'bg-[#F3EFE7] text-stone-700 hover:bg-[#EAE4D9]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {savedItems.length === 0 ? (
        <div className="py-16 text-center max-w-md mx-auto space-y-4">
          <div className="w-11 h-11 rounded-full bg-[#F3EFE7] border border-stone-200 flex items-center justify-center mx-auto">
            <Bookmark className="w-5 h-5 text-stone-500" aria-hidden="true" />
          </div>
          <h2 className="font-serif text-2xl font-semibold text-stone-900">
            Your saved library is empty
          </h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            Save any answer monograph while reading, or submit a new question to add it to your personal research queue.
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('explore')}
              className="px-4 py-2 text-xs font-medium bg-[#1B365D] text-[#FBF9F5] rounded-md cursor-pointer"
            >
              Explore Archive
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="px-4 py-2 text-xs font-medium bg-white border border-stone-300 text-stone-700 rounded-md cursor-pointer"
            >
              Ask a Question
            </button>
          </div>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="py-14 text-center">
          <p className="text-sm text-stone-600">
            No saved entries in this tab yet.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-stone-200">
          {filteredItems.map((item) => {
            const formattedDate = new Date(item.savedAt).toLocaleDateString(
              undefined,
              { year: 'numeric', month: 'short', day: 'numeric' }
            );
            return (
              <div key={item.id} className="py-7 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-xs text-stone-500">
                      {item.isCustomPending
                        ? 'Custom Research Queue'
                        : item.category || 'Curated Monograph'}{' '}
                      · Saved {formattedDate}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        item.slug
                          ? onOpenCurated(item.slug)
                          : onOpenCustomPending(item.question)
                      }
                      className="text-left group cursor-pointer"
                    >
                      <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-stone-900 group-hover:text-[#1B365D] transition-colors">
                        {item.question}
                      </h2>
                    </button>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        item.slug
                          ? onOpenCurated(item.slug)
                          : onOpenCustomPending(item.question)
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#1B365D] text-[#FBF9F5] hover:bg-[#142847] rounded-md transition-colors cursor-pointer"
                    >
                      <span>{item.slug ? 'Open Answer' : 'View Plan'}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      aria-label={`Remove "${item.question}" from saved`}
                      className="p-2 text-stone-500 hover:text-stone-900 border border-stone-200 hover:border-stone-400 rounded-md transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Personal Study Note */}
                <div>
                  <label
                    htmlFor={`note-${item.id}`}
                    className="block text-[11px] uppercase tracking-wider text-stone-500 font-medium mb-1.5"
                  >
                    Personal Study Note
                  </label>
                  <textarea
                    id={`note-${item.id}`}
                    rows={2}
                    value={item.personalNote ?? ''}
                    onChange={(e) => onUpdateNote(item.id, e.target.value)}
                    placeholder="Record your reflections, follow-up questions, or sources to verify..."
                    className="w-full text-sm bg-white border border-stone-200 focus:border-[#1B365D] rounded-md px-3.5 py-2 text-stone-800 placeholder:text-stone-400 focus:outline-none resize-y"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
