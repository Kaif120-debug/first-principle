import { useCallback, useEffect, useRef, useState } from 'react';
import { AboutPage } from './components/AboutPage';
import { AnswerPage } from './components/AnswerPage';
import { ExplorePage } from './components/ExplorePage';
import { Footer } from './components/Footer';
import { HomePage } from './components/HomePage';
import { AppRoute, Navbar } from './components/Navbar';
import { PendingResearchView } from './components/PendingResearchView';
import { ResearchProgressView } from './components/ResearchProgressView';
import { SavedPage } from './components/SavedPage';
import { CURATED_INQUIRIES } from './data/inquiries';
import {
  ResearchService,
  savedQuestionsRepository,
} from './services/researchEngine';
import {
  EngineHealthStatus,
  InquiryAnswer,
  PendingInvestigationPlan,
  ResearchJobStage,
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
    if (slug) {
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
  const [researchedInquiries, setResearchedInquiries] = useState<InquiryAnswer[]>(
    []
  );
  const [engineHealth, setEngineHealth] = useState<EngineHealthStatus | null>(
    null
  );
  const [liveResearchState, setLiveResearchState] = useState<{
    active: boolean;
    question: string;
    stage: ResearchJobStage;
    error: string | null;
  }>({ active: false, question: '', stage: 'planning', error: null });

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [health, researched, saved] = await Promise.all([
        ResearchService.fetchEngineHealth(),
        ResearchService.fetchResearchedInquiries(),
        ResearchService.fetchSavedFromServer(),
      ]);
      if (cancelled) return;
      if (health) setEngineHealth(health);
      if (researched.length > 0) setResearchedInquiries(researched);
      if (saved) setSavedItems(saved);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (routeState.route !== 'answer' || !routeState.slug) return;
    const slug = routeState.slug;
    const existsLocally =
      researchedInquiries.some((i) => i.slug === slug) ||
      Boolean(ResearchService.getInquiryBySlug(slug));
    if (existsLocally) return;

    let cancelled = false;
    void ResearchService.fetchResearchedBySlug(slug).then((found) => {
      if (cancelled || !found) return;
      setResearchedInquiries((prev) =>
        prev.some((p) => p.slug === found.slug) ? prev : [found, ...prev]
      );
    });
    return () => {
      cancelled = true;
    };
  }, [routeState.route, routeState.slug, researchedInquiries]);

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
      setLiveResearchState({ active: false, question: '', stage: 'planning', error: null });
      setRouteState(parseHashRoute());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const findInquiryBySlug = useCallback(
    (slug: string): InquiryAnswer | undefined => {
      return (
        researchedInquiries.find((item) => item.slug === slug) ??
        ResearchService.getInquiryBySlug(slug)
      );
    },
    [researchedInquiries]
  );

  useEffect(() => {
    if (liveResearchState.active) {
      document.title = `Investigating: ${liveResearchState.question} — FIRST PRINCIPLES`;
    } else if (routeState.route === 'answer' && routeState.slug) {
      const inq = findInquiryBySlug(routeState.slug);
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
  }, [routeState, liveResearchState, findInquiryBySlug]);

  const handleNavRoute = (route: AppRoute) => {
    setLiveResearchState({ active: false, question: '', stage: 'planning', error: null });
    navigateTo({ route });
  };

  const handleFocusSearch = () => {
    setLiveResearchState({ active: false, question: '', stage: 'planning', error: null });
    if (routeState.route !== 'home') {
      navigateTo({ route: 'home' });
      setTimeout(() => searchInputRef.current?.focus(), 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      searchInputRef.current?.focus();
    }
  };

  const handleSelectInquiry = (slug: string) => {
    setLiveResearchState({ active: false, question: '', stage: 'planning', error: null });
    navigateTo({ route: 'answer', slug });
  };

  const executeLiveResearch = useCallback(
    async (question: string, options: { forceRefresh?: boolean } = {}) => {
      const clean = question.trim();
      if (!clean) return;

      if (!options.forceRefresh) {
        const cachedLive = researchedInquiries.find(
          (item) => item.question.trim().toLowerCase() === clean.toLowerCase()
        );
        if (cachedLive) {
          setLiveResearchState({ active: false, question: '', stage: 'planning', error: null });
          navigateTo({ route: 'answer', slug: cachedLive.slug });
          return;
        }
      }

      setLiveResearchState({
        active: true,
        question: clean,
        stage: 'planning',
        error: null,
      });
      window.scrollTo({ top: 0, behavior: 'auto' });

      try {
        const result = await ResearchService.runLiveResearch(clean, {
          forceRefresh: options.forceRefresh,
          onStageChange: (stage) => {
            setLiveResearchState((prev) =>
              prev.active && prev.question === clean ? { ...prev, stage } : prev
            );
          },
        });
        setResearchedInquiries((prev) => [
          result,
          ...prev.filter((item) => item.slug !== result.slug),
        ]);
        setEngineHealth((prev) =>
          prev ? { ...prev, geminiConfigured: true, ok: true } : prev
        );
        setLiveResearchState({ active: false, question: '', stage: 'planning', error: null });
        navigateTo({ route: 'answer', slug: result.slug });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to complete live multi-source research.';
        setLiveResearchState({
          active: true,
          question: clean,
          stage: 'planning',
          error: message,
        });
      }
    },
    [researchedInquiries, navigateTo]
  );

  const handleSubmitQuery = (query: string) => {
    const clean = query.trim();
    if (!clean) return;

    if (engineHealth && !engineHealth.geminiConfigured) {
      navigateTo({ route: 'pending', pendingQuery: clean });
      return;
    }

    void executeLiveResearch(clean);
  };

  const handleToggleSaveCurated = (inquiry: InquiryAnswer) => {
    const existing = savedItems.find((item) => item.slug === inquiry.slug);
    if (existing) {
      setSavedItems(savedQuestionsRepository.removeItem(existing.id));
      void ResearchService.removeFromServer(existing.id).then((serverItems) => {
        if (serverItems) setSavedItems(serverItems);
      });
    } else {
      const payload = {
        slug: inquiry.slug,
        question: inquiry.question,
        category: inquiry.category,
        isCustomPending: false,
      };
      setSavedItems(savedQuestionsRepository.saveItem(payload));
      void ResearchService.saveToServer(payload).then((serverItems) => {
        if (serverItems) setSavedItems(serverItems);
      });
    }
  };

  const handleSaveCustomQuestion = (question: string) => {
    const clean = question.trim();
    const existing = savedItems.find(
      (item) => item.question.trim().toLowerCase() === clean.toLowerCase()
    );
    if (existing) {
      setSavedItems(savedQuestionsRepository.removeItem(existing.id));
      void ResearchService.removeFromServer(existing.id).then((serverItems) => {
        if (serverItems) setSavedItems(serverItems);
      });
    } else {
      const payload = {
        question: clean,
        isCustomPending: true,
      };
      setSavedItems(savedQuestionsRepository.saveItem(payload));
      void ResearchService.saveToServer(payload).then((serverItems) => {
        if (serverItems) setSavedItems(serverItems);
      });
    }
  };

  const handleRemoveSaved = (id: string) => {
    setSavedItems(savedQuestionsRepository.removeItem(id));
    void ResearchService.removeFromServer(id).then((serverItems) => {
      if (serverItems) setSavedItems(serverItems);
    });
  };

  const handleUpdateSavedNote = (id: string, note: string) => {
    setSavedItems(savedQuestionsRepository.updateNote(id, note));
    void ResearchService.updateNoteOnServer(id, note).then((serverItems) => {
      if (serverItems) setSavedItems(serverItems);
    });
  };

  const savedSlugs = new Set(
    savedItems.map((i) => i.slug).filter((s): s is string => Boolean(s))
  );

  const activeInquiry: InquiryAnswer | undefined =
    routeState.route === 'answer' && routeState.slug
      ? findInquiryBySlug(routeState.slug) ?? CURATED_INQUIRIES[0]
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

  const engineConnected = Boolean(engineHealth?.geminiConfigured);

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#1C1917]">
      <Navbar
        currentRoute={routeState.route}
        savedCount={savedItems.length}
        onNavigate={handleNavRoute}
        onFocusSearch={handleFocusSearch}
      />

      <div className="flex-1">
        {liveResearchState.active ? (
          <ResearchProgressView
            question={liveResearchState.question}
            stage={liveResearchState.stage}
            error={liveResearchState.error}
            onRetry={() =>
              void executeLiveResearch(liveResearchState.question, {
                forceRefresh: true,
              })
            }
            onBack={() =>
              setLiveResearchState({
                active: false,
                question: '',
                stage: 'planning',
                error: null,
              })
            }
          />
        ) : (
          <>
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
                canRunLiveResearch={engineConnected || engineHealth === null}
                onRefreshLiveResearch={(q) =>
                  void executeLiveResearch(q, { forceRefresh: true })
                }
                isRefreshing={liveResearchState.active}
              />
            )}

            {routeState.route === 'pending' && pendingPlan && (
              <PendingResearchView
                plan={pendingPlan}
                isSaved={isPendingSaved}
                engineConnected={engineConnected}
                onRunLiveResearch={(q) => void executeLiveResearch(q)}
                onSaveCustomQuestion={handleSaveCustomQuestion}
                onSelectInquiry={handleSelectInquiry}
                onNavigate={handleNavRoute}
              />
            )}

            {routeState.route === 'explore' && (
              <ExplorePage
                savedSlugs={savedSlugs}
                researchedInquiries={researchedInquiries}
                onSelectInquiry={handleSelectInquiry}
                onToggleSave={handleToggleSaveCurated}
              />
            )}

            {routeState.route === 'about' && (
              <AboutPage onNavigate={handleNavRoute} />
            )}

            {routeState.route === 'saved' && (
              <SavedPage
                savedItems={savedItems}
                onOpenCurated={handleSelectInquiry}
                onOpenCustomPending={(q) =>
                  engineConnected
                    ? void executeLiveResearch(q)
                    : navigateTo({ route: 'pending', pendingQuery: q })
                }
                onRemoveItem={handleRemoveSaved}
                onUpdateNote={handleUpdateSavedNote}
                onNavigate={handleNavRoute}
              />
            )}
          </>
        )}
      </div>

      <Footer engineConnected={engineConnected} onNavigate={handleNavRoute} />
    </div>
  );
}
