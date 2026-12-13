import { useCallback, useEffect, useRef, useState } from 'react';
import { AboutPage } from './components/AboutPage';
import { AnswerPage } from './components/AnswerPage';
import { ExplorePage } from './components/ExplorePage';
import { Footer } from './components/Footer';
import { HomePage } from './components/HomePage';
import { AppRoute, Navbar } from './components/Navbar';
import { PendingResearchView } from './components/PendingResearchView';
import { SavedPage } from './components/SavedPage';
import { CURATED_INQUIRIES } from './data/inquiries';
import {
  ResearchService,
  savedQuestionsRepository,
} from './services/researchEngine';
import {
  InquiryAnswer,
  PendingInvestigationPlan,
  SavedQuestionRecord,
} from './types/inquiry';

interface RouteState {
  route: AppRoute;
  slug?: string;
  pendingQuery?: string;
}

function parseHashRoute(): RouteState {
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash || hash === '/') return { route: 'home' };
  if (hash === '/explore') return { route: 'explore' };
  if (hash === '/about') return { route: 'about' };
  if (hash === '/saved') return { route: 'saved' };
  if (hash.startsWith('/answer/')) {
    const slug = decodeURIComponent(hash.slice('/answer/'.length));
    if (ResearchService.getInquiryBySlug(slug)) {
      return { route: 'answer', slug };
    }
    return { route: 'explore' };
  }
  if (hash.startsWith('/pending')) {
    const idx = hash.indexOf('?q=');
    const q = idx !== -1 ? decodeURIComponent(hash.slice(idx + 3)) : '';
    if (q.trim()) {
      return { route: 'pending', pendingQuery: q.trim() };
    }
  }
  return { route: 'home' };
}

export default function App() {
  const [routeState, setRouteState] = useState<RouteState>(() => parseHashRoute());
  const [savedItems, setSavedItems] = useState<SavedQuestionRecord[]>(() =>
    savedQuestionsRepository.listSaved()
  );
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const navigateTo = useCallback((next: RouteState) => {
    let targetHash = '#/';
    if (next.route === 'explore') targetHash = '#/explore';
    else if (next.route === 'about') targetHash = '#/about';
    else if (next.route === 'saved') targetHash = '#/saved';
    else if (next.route === 'answer' && next.slug) {
      targetHash = `#/answer/${encodeURIComponent(next.slug)}`;
    } else if (next.route === 'pending' && next.pendingQuery) {
      targetHash = `#/pending?q=${encodeURIComponent(next.pendingQuery)}`;
    }

    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    setRouteState(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      setRouteState(parseHashRoute());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    if (routeState.route === 'answer' && routeState.slug) {
      const inq = ResearchService.getInquiryBySlug(routeState.slug);
      document.title = inq
        ? `${inq.question} — FIRST PRINCIPLES`
        : 'FIRST PRINCIPLES';
    } else if (routeState.route === 'explore') {
      document.title = 'Explore Questions — FIRST PRINCIPLES';
    } else if (routeState.route === 'about') {
      document.title = 'Mission & Standards — FIRST PRINCIPLES';
    } else if (routeState.route === 'saved') {
      document.title = 'Saved Questions — FIRST PRINCIPLES';
    } else {
      document.title = 'FIRST PRINCIPLES — Understand Before You Believe';
    }
  }, [routeState]);

  const handleNavRoute = (route: AppRoute) => {
    navigateTo({ route });
  };

  const handleFocusSearch = () => {
    if (routeState.route !== 'home') {
      navigateTo({ route: 'home' });
      setTimeout(() => searchInputRef.current?.focus(), 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      searchInputRef.current?.focus();
    }
  };

  const handleSelectInquiry = (slug: string) => {
    navigateTo({ route: 'answer', slug });
  };

  const handleSubmitQuery = (query: string) => {
    const match = ResearchService.findBestCuratedMatch(query);
    if (match) {
      navigateTo({ route: 'answer', slug: match.slug });
      return;
    }
    navigateTo({ route: 'pending', pendingQuery: query });
  };

  const handleToggleSaveCurated = (inquiry: InquiryAnswer) => {
    const existing = savedItems.find((item) => item.slug === inquiry.slug);
    if (existing) {
      setSavedItems(savedQuestionsRepository.removeItem(existing.id));
    } else {
      setSavedItems(
        savedQuestionsRepository.saveItem({
          slug: inquiry.slug,
          question: inquiry.question,
          category: inquiry.category,
          isCustomPending: false,
        })
      );
    }
  };

  const handleSaveCustomQuestion = (question: string) => {
    const clean = question.trim();
    const existing = savedItems.find(
      (item) => item.question.trim().toLowerCase() === clean.toLowerCase()
    );
    if (existing) {
      setSavedItems(savedQuestionsRepository.removeItem(existing.id));
    } else {
      setSavedItems(
        savedQuestionsRepository.saveItem({
          question: clean,
          isCustomPending: true,
        })
      );
    }
  };

  const handleRemoveSaved = (id: string) => {
    setSavedItems(savedQuestionsRepository.removeItem(id));
  };

  const handleUpdateSavedNote = (id: string, note: string) => {
    setSavedItems(savedQuestionsRepository.updateNote(id, note));
  };

  const savedSlugs = new Set(
    savedItems.map((i) => i.slug).filter((s): s is string => Boolean(s))
  );

  const activeInquiry: InquiryAnswer | undefined =
    routeState.route === 'answer' && routeState.slug
      ? ResearchService.getInquiryBySlug(routeState.slug) ?? CURATED_INQUIRIES[0]
      : undefined;

  const pendingPlan: PendingInvestigationPlan | undefined =
    routeState.route === 'pending' && routeState.pendingQuery
      ? ResearchService.buildPendingInvestigationPlan(routeState.pendingQuery)
      : undefined;

  const isPendingSaved = pendingPlan
    ? savedItems.some(
        (item) =>
          item.question.trim().toLowerCase() ===
          pendingPlan.query.trim().toLowerCase()
      )
    : false;

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#1C1917]">
      <Navbar
        currentRoute={routeState.route}
        savedCount={savedItems.length}
        onNavigate={handleNavRoute}
        onFocusSearch={handleFocusSearch}
      />

      <div className="flex-1">
        {routeState.route === 'home' && (
          <HomePage
            searchInputRef={searchInputRef}
            onSubmitQuery={handleSubmitQuery}
            onSelectInquiry={handleSelectInquiry}
            onNavigate={handleNavRoute}
          />
        )}

        {routeState.route === 'answer' && activeInquiry && (
          <AnswerPage
            inquiry={activeInquiry}
            isSaved={savedSlugs.has(activeInquiry.slug)}
            onToggleSave={handleToggleSaveCurated}
            onSelectInquiry={handleSelectInquiry}
            onNavigate={handleNavRoute}
          />
        )}

        {routeState.route === 'pending' && pendingPlan && (
          <PendingResearchView
            plan={pendingPlan}
            isSaved={isPendingSaved}
            onSaveCustomQuestion={handleSaveCustomQuestion}
            onSelectInquiry={handleSelectInquiry}
            onNavigate={handleNavRoute}
          />
        )}

        {routeState.route === 'explore' && (
          <ExplorePage
            savedSlugs={savedSlugs}
            onSelectInquiry={handleSelectInquiry}
            onToggleSave={handleToggleSaveCurated}
          />
        )}

        {routeState.route === 'about' && <AboutPage onNavigate={handleNavRoute} />}

        {routeState.route === 'saved' && (
          <SavedPage
            savedItems={savedItems}
            onOpenCurated={handleSelectInquiry}
            onOpenCustomPending={(q) =>
              navigateTo({ route: 'pending', pendingQuery: q })
            }
            onRemoveItem={handleRemoveSaved}
            onUpdateNote={handleUpdateSavedNote}
            onNavigate={handleNavRoute}
          />
        )}
      </div>

      <Footer onNavigate={handleNavRoute} />
    </div>
  );
}
