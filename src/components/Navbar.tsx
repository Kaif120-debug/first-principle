import { Menu, X } from 'lucide-react';
import { useState } from 'react';

export type AppRoute = 'home' | 'answer' | 'explore' | 'about' | 'saved' | 'pending';

interface NavbarProps {
  currentRoute: AppRoute;
  savedCount: number;
  onNavigate: (route: AppRoute) => void;
  onFocusSearch: () => void;
}

export function Navbar({
  currentRoute,
  savedCount,
  onNavigate,
  onFocusSearch,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { id: AppRoute; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'explore', label: 'Explore' },
    { id: 'saved', label: savedCount > 0 ? `Saved (${savedCount})` : 'Saved' },
    { id: 'about', label: 'About' },
  ];

  const handleNav = (route: AppRoute) => {
    setMobileOpen(false);
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FBF9F5]/95 backdrop-blur-sm border-b border-stone-200/80">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="font-serif text-xl sm:text-[22px] font-semibold tracking-tight text-stone-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B365D] rounded-sm"
        >
          FIRST PRINCIPLES
        </button>

        {/* Zone 2: Clean single-line text links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-600"
        >
          {navItems.map((item) => {
            const isActive =
              currentRoute === item.id ||
              (item.id === 'explore' && currentRoute === 'answer');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B365D] rounded-xs ${
                  isActive
                    ? 'text-stone-900 border-stone-900'
                    : 'text-stone-600 border-transparent hover:text-stone-900 hover:border-stone-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onFocusSearch();
            }}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-medium text-[#FBF9F5] bg-[#1B365D] hover:bg-[#142847] rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#1B365D]"
          >
            Ask a Question
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 text-stone-700 hover:text-stone-900 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B365D]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-stone-200 bg-[#FBF9F5] px-5 py-4 space-y-1">
          {navItems.map((item) => {
            const isActive = currentRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`block w-full text-left px-3 py-2.5 text-sm font-medium rounded-md transition-colors ${
                  isActive
                    ? 'bg-[#F3EFE7] text-stone-900'
                    : 'text-stone-600 hover:bg-[#F3EFE7]/60 hover:text-stone-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onFocusSearch();
              }}
              className="w-full py-2.5 px-4 text-sm font-medium text-[#FBF9F5] bg-[#1B365D] hover:bg-[#142847] rounded-md transition-colors"
            >
              Ask a Question
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
