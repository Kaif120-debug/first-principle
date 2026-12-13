import { ArrowRight, Search } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { ResearchService } from '../services/researchEngine';
import { InquiryAnswer } from '../types/inquiry';

interface SearchBarProps {
  initialQuery?: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  onSubmitQuery: (query: string) => void;
  onSelectCurated: (slug: string) => void;
  size?: 'hero' | 'compact';
}

export function SearchBar({
  initialQuery = '',
  inputRef,
  onSubmitQuery,
  onSelectCurated,
  size = 'hero',
}: SearchBarProps) {
  const [query, setQuery] = useState(initialQuery);
  const [isFocused, setIsFocused] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const suggestions: InquiryAnswer[] =
    query.trim().length > 1 ? ResearchService.searchSuggestions(query) : [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setIsFocused(false);
    onSubmitQuery(trimmed);
  };

  const isHero = size === 'hero';

  return (
    <div ref={containerRef} className="relative w-full">
      <form
        onSubmit={handleSubmit}
        role="search"
        aria-label="Ask a fundamental question"
        className={`flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 bg-white border transition-colors duration-150 ${
          isFocused
            ? 'border-[#1B365D] shadow-sm'
            : 'border-stone-300 hover:border-stone-400'
        } ${isHero ? 'p-2 sm:p-2.5 rounded-lg' : 'p-1.5 rounded-lg'}`}
      >
        <div className="flex items-center flex-1 min-w-0 px-3">
          <Search
            className="w-5 h-5 text-stone-400 shrink-0 mr-3"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsFocused(true);
            }}
            onFocus={() => setIsFocused(true)}
            placeholder="Ask any meaningful question — e.g., What is the purpose of marriage?"
            aria-label="Question input"
            className={`w-full bg-transparent text-stone-900 placeholder:text-stone-400 focus:outline-none ${
              isHero ? 'text-base sm:text-lg py-2.5' : 'text-sm py-2'
            }`}
          />
        </div>

        <button
          type="submit"
          disabled={!query.trim()}
          className={`inline-flex items-center justify-center gap-2 font-medium text-[#FBF9F5] bg-[#1B365D] hover:bg-[#142847] disabled:bg-stone-300 disabled:text-stone-500 rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#1B365D] ${
            isHero ? 'px-6 py-3.5 text-sm sm:text-base' : 'px-4 py-2 text-xs'
          }`}
        >
          <span>Find the Answer</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>

      {/* Typeahead Archive Matches */}
      {isFocused && suggestions.length > 0 && (
        <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-stone-200 rounded-lg shadow-lg z-30 overflow-hidden">
          <div className="px-4 py-2 border-b border-stone-100 bg-[#FBF9F5]">
            <p className="text-[11px] uppercase tracking-widest text-stone-500 font-medium">
              Matching Curated Investigations
            </p>
          </div>
          <ul role="listbox" className="divide-y divide-stone-100">
            {suggestions.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    setIsFocused(false);
                    onSelectCurated(item.slug);
                  }}
                  className="w-full text-left px-4 py-3 hover:bg-[#F7F4EE] transition-colors flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-stone-900 truncate">
                      {item.question}
                    </p>
                    <p className="text-xs text-stone-500 mt-0.5 truncate">
                      {item.category} · {item.fieldInvestigations.length} disciplines ·{' '}
                      {item.sources.length} sources
                    </p>
                  </div>
                  <ArrowRight
                    className="w-4 h-4 text-stone-400 shrink-0"
                    aria-hidden="true"
                  />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
