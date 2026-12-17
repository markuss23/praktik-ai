'use client';

import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { getModule, getCourse, getAssessmentProgress, getMyEnrollments, markModuleVisited } from "@/lib/api-client";
import type { Module, Course, CourseProgressResponse } from "@/api";
import { requiredPassed } from "@/lib/assessment-labels";
import { CheckCircle, BookOpenText, Dumbbell, ClipboardCheck, Eye, Lock, XCircle } from "lucide-react";
import { AiTutorChat } from "@/components/admin/AiTutorChat";
import { TutorProvider } from "@/components/module/TutorProvider";
import { ModuleMaterialsCard } from "@/components/module/ModuleMaterialsCard";
import { MindMapTutorDialog } from "@/components/module/MindMapDialog";
import { FlashcardsDialog } from "@/components/module/FlashcardsDialog";
import { flashcardsOf } from "@/lib/module-materials";
import { Alert, AlertTitle, AlertDescription, PageSpinner, Button, ModuleCategories } from "@/components/ui";
import { motion, AnimatePresence } from "motion/react";
import PracticeTab from "@/components/module/PracticeTab";
import AssessmentTab from "@/components/module/AssessmentTab";
import PracticeReview from "@/components/module/PracticeReview";
import AssessmentReview from "@/components/module/AssessmentReview";
import PaperSheets from "@/components/module/PaperSheets";
import NotesPanel from "@/components/module/NotesPanel";
import ScrollToBottomButton from "@/components/module/ScrollToBottomButton";
import { getMockModuleDetail } from "@/components/courses/courseMocks";
import { BTN_KEEP_BOX, cn } from '@/lib/utils';

type TabType = 'prirucka' | 'procvicovani' | 'test';

type ModuleLock =
  | { reason: 'not-enrolled' }
  | { reason: 'previous-module'; previousNumber: number; previousTitle: string; resume: Module | null }
  | { reason: 'unavailable' };

// Stejne pravidlo jako karty modulu na detailu kurzu: zapsany student otevre prvni modul,
// splneny modul a modul, pred kterym je splneny. Jinak by sel zamceny modul otevrit pres URL.
function getModuleLock(
  moduleId: number,
  modules: Module[],
  enrolled: boolean,
  progress: CourseProgressResponse | null,
): ModuleLock | null {
  const index = modules.findIndex(m => m.moduleId === moduleId);
  if (index === -1) return { reason: 'unavailable' };
  if (!enrolled) return { reason: 'not-enrolled' };
  if (index === 0) return null;
  // Bez progress nejde zamek urcit, radsi chyba nez odemceny modul
  if (!progress) throw new Error('Course progress unavailable');
  const isCompleted = (id: number) => !!progress.modules.find(p => p.moduleId === id)?.completed;
  if (isCompleted(moduleId) || isCompleted(modules[index - 1].moduleId)) return null;
  return {
    reason: 'previous-module',
    previousNumber: index,
    previousTitle: modules[index - 1].title,
    resume: modules.find(m => !isCompleted(m.moduleId)) ?? null,
  };
}

export default function ModulePage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;
  const initialModuleId = Number(slug);

  // Active module ID — driven by client-side state, NOT the URL slug,
  // so the AI mentor stays mounted when switching modules.
  const [activeModuleId, setActiveModuleId] = useState(initialModuleId);

  // Data state
  const [module, setModule] = useState<Module | null>(null);
  const [course, setCourse] = useState<Course | null>(null);
  const [allModules, setAllModules] = useState<Module[]>([]);
  // Splněné testy po modulech; null = nepodařilo se načíst
  const [progress, setProgress] = useState<CourseProgressResponse | null>(null);
  const [progressStale, setProgressStale] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reviewMode, setReviewMode] = useState(false);
  const [accessLock, setAccessLock] = useState<ModuleLock | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [flashcardsOpen, setFlashcardsOpen] = useState(false);

  // Transition animation
  const [transitioning, setTransitioning] = useState(false);

  // Restore tab progress from sessionStorage. Čte se jednou (lazy initializer),
  // ne při každém renderu. Klíč zůstává initialModuleId — po přepnutí modulu
  // uvnitř stránky se stav resetuje v navigateToModule, ne odsud.
  const readSavedProgress = () => {
    try {
      const raw = typeof window !== 'undefined'
        ? sessionStorage.getItem(`module-progress-${initialModuleId}`)
        : null;
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  };

  // Tab & handbook navigation
  const [activeTab, setActiveTab] = useState<TabType>(() => readSavedProgress()?.activeTab ?? 'prirucka');
  const [currentBlockIndex, setCurrentBlockIndex] = useState(() => readSavedProgress()?.currentBlockIndex ?? 0);
  const [handbookCompleted, setHandbookCompleted] = useState(() => readSavedProgress()?.handbookCompleted ?? false);
  const [practiceCompleted, setPracticeCompleted] = useState(() => readSavedProgress()?.practiceCompleted ?? false);
  const contentRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  // Obsah scrolluje ve vnitřním kontejneru
  const scrollContentToTop = useCallback((behavior: ScrollBehavior = 'smooth') => {
    scrollAreaRef.current?.scrollTo({ top: 0, behavior });
    window.scrollTo({ top: 0, behavior });
  }, []);

  // Persist tab progress to sessionStorage
  useEffect(() => {
    try {
      const key = `module-progress-${activeModuleId}`;
      sessionStorage.setItem(key, JSON.stringify({
        activeTab,
        currentBlockIndex,
        handbookCompleted,
        practiceCompleted,
      }));
    } catch { /* ignore */ }
  }, [activeModuleId, activeTab, currentBlockIndex, handbookCompleted, practiceCompleted]);

  // Track tab transition direction for animation
  const tabOrder: TabType[] = ['prirucka', 'procvicovani', 'test'];
  const [tabDirection, setTabDirection] = useState(1);

  // Sync URL slug -> activeModuleId only on initial load
  useEffect(() => {
    const id = Number(slug);
    if (!isNaN(id) && id !== activeModuleId) {
      setActiveModuleId(id);
    }
    // Only react to slug changes from URL
  }, [slug]);

  useEffect(() => {
    document.body.classList.add('module-fullscreen');
    return () => document.body.classList.remove('module-fullscreen');
  }, []);

  // Load module data
  const loadModuleData = useCallback(async (modId: number) => {
    try {
      setLoading(true);
      setError(null);
      if (isNaN(modId)) { setError('Modul nebyl nalezen.'); return; }

      // Ukázkové moduly (900101…) jen pro vývoj bez backendu — viz courseMocks.
      const mock = process.env.NODE_ENV !== 'production' ? getMockModuleDetail(modId) : null;

      const moduleData = mock?.module ?? await getModule(modId);

      // Kurz i progress závisí jen na moduleData.courseId — jedna vlna, ne dvě.
      // getModules je vynechané záměrně: getCourse moduly už vrací.
      // Zapisy bez catch: pri chybe by zapsany student videl zamek "Zapiste se"
      const [courseData, progressData, enrollments] = mock
        ? [mock.course, mock.progress, mock.enrollment ? [mock.enrollment] : []]
        : await Promise.all([
            getCourse(moduleData.courseId),
            getAssessmentProgress(moduleData.courseId).catch(() => null),
            getMyEnrollments(),
          ]);
      const activeModules = (courseData.modules ?? []).filter(m => m.isActive);
      const enrolled = enrollments.some(e => e.courseId === moduleData.courseId);
      const lock = getModuleLock(modId, activeModules, enrolled, progressData);
      setModule(moduleData);
      setCourse(courseData);
      setAllModules(activeModules);
      setProgress(progressData);
      setProgressStale(false);
      setAccessLock(lock);
      if (lock) return;

      if (!mock) void markModuleVisited(modId);

      // Splněné části odemknou záložky i v jiném prohlížeči (sessionStorage je nezná)
      const moduleProgress = progressData?.modules.find((p) => p.moduleId === modId);
      if (moduleProgress) {
        const pretests = moduleProgress.assessments.filter((a) => a.context === 'pretest');
        const practices = moduleProgress.assessments.filter((a) => a.context === 'practice');
        const pretestPassed = pretests.some((a) => a.passed);
        if (moduleProgress.completed || pretestPassed) setHandbookCompleted(true);
        if (moduleProgress.completed || (pretestPassed && requiredPassed(pretests) && requiredPassed(practices))) {
          setPracticeCompleted(true);
        }
      }
      // Modul přidaný až po dokončení kurzu splněný není, ten jde projít normálně.
      const courseCompleted = !!enrollments.find(e => e.courseId === moduleData.courseId)?.completedAt;
      setReviewMode(courseCompleted && !!moduleProgress?.completed);
    } catch (err) {
      console.error('Failed to fetch module data:', err);
      setError('Nepodařilo se načíst data modulu.');
    } finally {
      setLoading(false);
      setTransitioning(false);
    }
  }, []);

  useEffect(() => {
    loadModuleData(activeModuleId);
  }, [activeModuleId, loadModuleData]);

  // Hide key concepts sections after content renders
  useEffect(() => {
    if (!contentRef.current) return;
    const elements = contentRef.current.querySelectorAll('h1, h2, h3, h4, h5, h6, strong, b, p');
    elements.forEach(el => {
      const text = el.textContent?.trim().toLowerCase() || '';
      if (
        text.startsWith('klíčové koncepty') ||
        text.startsWith('klíčové pojmy') ||
        text === 'klíčové koncepty' ||
        text === 'klíčové pojmy' ||
        text === 'key concepts'
      ) {
        (el as HTMLElement).style.display = 'none';
        if (['H1', 'H2', 'H3', 'H4', 'H5', 'H6'].includes(el.tagName)) {
          let next = el.nextElementSibling;
          while (next && !['H1', 'H2', 'H3', 'H4', 'H5', 'H6'].includes(next.tagName)) {
            (next as HTMLElement).style.display = 'none';
            next = next.nextElementSibling;
          }
        }
      }
    });
  }, [currentBlockIndex, activeTab, module]);

  // Navigate to next module without remounting the whole page
  const navigateToModule = useCallback((moduleId: number) => {
    setTransitioning(true);
    setActiveTab('prirucka');
    setCurrentBlockIndex(0);
    setHandbookCompleted(false);
    setPracticeCompleted(false);
    window.history.pushState(null, '', `/modules/${moduleId}`);
    setActiveModuleId(moduleId);
    scrollContentToTop();
  }, [scrollContentToTop]);

  // Switch tab with direction tracking
  const switchTab = useCallback((newTab: TabType) => {
    const oldIdx = tabOrder.indexOf(activeTab);
    const newIdx = tabOrder.indexOf(newTab);
    setTabDirection(newIdx >= oldIdx ? 1 : -1);
    setActiveTab(newTab);
    // Nový tab musí začínat od první otázky / začátku obsahu, ne od pozice
    // odscrollované v předchozím tabu.
    scrollContentToTop('auto');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, scrollContentToTop]);

  // Loading state
  if (loading && !transitioning) {
    return (
      <div className="min-h-screen" style={{ backgroundColor: 'var(--muted)' }}>
        <PageSpinner message="Načítání modulu…" />
      </div>
    );
  }

  // Error state
  if (error || !module) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--muted)' }}>
        <div className="w-full max-w-lg px-4">
          <Alert variant="error">
            <XCircle />
            <AlertTitle>Nepodařilo se načíst data modulu.</AlertTitle>
            <AlertDescription>
              {error === 'Nepodařilo se načíst data modulu.'
                ? 'Zkontrolujte, zda jste přihlášeni, a zkuste to znovu.'
                : (error || 'Modul nebyl nalezen.')}
            </AlertDescription>
          </Alert>
          <div className="text-center mt-4">
            <Link href="/" className="text-gradient-r hover:underline text-sm">← Zpět na přehled</Link>
          </div>
        </div>
      </div>
    );
  }

  // Zamceny modul: zadny obsah, tutor ani materialy, jen cesta zpet na kurz
  if (accessLock) {
    const courseHref = `/courses/${module.courseId}`;
    const resume = accessLock.reason === 'previous-module' ? accessLock.resume : null;
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--muted)' }}>
        <div className="w-full max-w-lg px-4">
          <Alert variant="warning">
            <Lock />
            <AlertTitle>{accessLock.reason === 'unavailable' ? 'Modul není dostupný' : 'Modul je zamčený'}</AlertTitle>
            <AlertDescription>
              {accessLock.reason === 'not-enrolled' && (
                <>Moduly kurzu „{course?.title}“ se otevřou po zápisu do kurzu.</>
              )}
              {accessLock.reason === 'previous-module' && (
                <>Moduly se odemykají postupně. Nejdřív splňte modul {accessLock.previousNumber} „{accessLock.previousTitle}“.</>
              )}
              {accessLock.reason === 'unavailable' && 'Tento modul teď v kurzu není zveřejněný.'}
            </AlertDescription>
          </Alert>
          <div className="flex flex-wrap items-center justify-center gap-3 mt-4">
            {accessLock.reason === 'not-enrolled' ? (
              <Button render={<Link href={courseHref} />} nativeButton={false}>Přejít k zápisu do kurzu</Button>
            ) : (
              <>
                {resume && (
                  <Button render={<Link href={`/modules/${resume.moduleId}`} />} nativeButton={false}>
                    Pokračovat v modulu {allModules.indexOf(resume) + 1}
                  </Button>
                )}
                <Button variant={resume ? 'outline' : 'default'} render={<Link href={courseHref} />} nativeButton={false}>
                  Zpět na kurz
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Computed data
  const learnBlocks = module.learnBlocks ?? [];
  const totalBlocks = learnBlocks.length;
  const currentBlock = learnBlocks[currentBlockIndex];

  const currentIndex = allModules.findIndex(m => m.moduleId === module.moduleId);
  const nextModule = currentIndex < allModules.length - 1 ? allModules[currentIndex + 1] : null;

  // Handlers
  const handleContinue = () => {
    if (activeTab === 'prirucka') {
      if (currentBlockIndex < totalBlocks - 1) {
        setCurrentBlockIndex((prev: number) => prev + 1);
        scrollContentToTop();
      } else {
        setHandbookCompleted(true);
        switchTab('procvicovani');
      }
    }
  };

  const handlePrevBlock = () => {
    if (currentBlockIndex > 0) {
      setCurrentBlockIndex((prev: number) => prev - 1);
      scrollContentToTop();
    }
  };

  const moduleProgress = progress?.modules.find((p) => p.moduleId === module.moduleId) ?? null;

  // Po dokončené session — splněné testy a hotový modul/kurz počítá backend
  const refreshProgress = async () => {
    try {
      setProgress(await getAssessmentProgress(module.courseId));
      setProgressStale(false);
      window.dispatchEvent(new CustomEvent('praktik:enrollments-changed'));
    } catch (err) {
      console.error('Failed to refresh course progress:', err);
      // Se starým průběhem by další části zůstaly zamčené až do znovunačtení stránky
      setProgressStale(true);
    }
  };

  // Called when user clicks "Pokračovat na test" in PracticeTab
  const handlePracticeComplete = () => {
    setPracticeCompleted(true);
    switchTab('test');
  };

  // Called when user completes the assessment or needs to move on
  const handleModuleComplete = () => {
    if (nextModule) {
      navigateToModule(nextModule.moduleId);
    } else {
      // Poslední modul — zpět na detail kurzu (tlačítko říká „Zpět na kurz" / „Dokončit kurz")
      router.push(`/courses/${module.courseId}`);
    }
  };

  // Tab configuration
  const tabs: { key: TabType; label: string; sublabel: string; locked?: boolean; completed?: boolean; icon: React.ReactNode }[] = [
    {
      key: 'prirucka',
      label: 'Příručka',
      sublabel: 'učebnice a metodická příručka',
      completed: handbookCompleted,
      icon: <BookOpenText className="size-5" />,
    },
    {
      key: 'procvicovani',
      label: 'Procvičování',
      sublabel: 'Vyzkoušejte si své znalosti v praxi',
      completed: practiceCompleted,
      locked: !handbookCompleted,
      icon: <Dumbbell className="size-5" />,
    },
    {
      key: 'test',
      label: 'Test',
      sublabel: 'Ověření znalostí testem',
      completed: !!moduleProgress?.completed,
      locked: !practiceCompleted,
      icon: <ClipboardCheck className="size-5" />,
    },
  ];

  // TutorProvider drzi konverzaci pro kartu tutora i okno myslenkove mapy
  return (
    /* Celé okno modulu je fixed na viewport (mínus globální Header). Žádné
       vnější scrollování — to obstará jen vnitřní content area. */
    <TutorProvider courseId={module.courseId} learnBlockId={currentBlock?.learnId} moduleId={activeModuleId}>
    <div
      className="flex flex-col lg:h-[calc(100dvh-70px)]"
      style={{ backgroundColor: 'var(--muted)' }}
    >
      {/* Breadcrumb — pevná hlavička, nescrolluje. */}
      <div className="px-4 sm:px-6 lg:px-[100px] py-4 shrink-0" style={{ maxWidth: '1440px', margin: '0 auto', width: '100%' }}>
        <p className="text-sm text-muted-foreground truncate">
          <Link href="/" className="hover:text-foreground">Home</Link>
          {' / '}
          <Link href={`/courses/${course?.courseId}`} className="hover:text-foreground">{course?.title}</Link>
          {' / '}
          <span className="text-foreground">{module.title}</span>
        </p>
      </div>

      {/* Main Layout — flex-1 + min-h-0 dovolí dětem(childs) rozhodnout o vlastním
          scrollu (jinak by min-content sloupců způsobil overflow ven). */}
      <div className="flex-1 min-h-0 px-4 sm:px-6 lg:px-[100px] pb-4 sm:pb-6" style={{ maxWidth: '1440px', margin: '0 auto', width: '100%' }}>
        <div className="flex flex-col lg:flex-row gap-8 h-full min-h-0">

          {/* Left Sidebar — uvnitř fixní kolony se může vlastním overflow-auto
              scrollovat, aby AI tutor a karty modulu nepřetékaly mimo viewport. */}
          <div className="lg:w-72 shrink-0 lg:overflow-y-auto no-scrollbar">
            <div className="space-y-4">
              {/* Module tabs card */}
              <div className="bg-card rounded-lg p-5" style={{ border: '1px solid var(--border)' }}>
                <div className="mb-4">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Modul {currentIndex + 1}</span>
                  <h2 className="text-lg font-bold text-foreground mt-1">{module.title}</h2>
                  {module.perex && (
                    <p className="text-sm text-muted-foreground mt-2 break-words">{module.perex}</p>
                  )}
                  {reviewMode && (
                    <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-success/10 px-2.5 py-1 text-xs font-medium text-success">
                      <Eye className="size-3.5" />
                      Náhled dokončeného kurzu
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  {tabs.map((tab) => (
                    <Button
                      variant="plain"
                      key={tab.key}
                      onClick={() => {
                        if (!tab.locked) switchTab(tab.key);
                      }}
                      className={cn(BTN_KEEP_BOX, `w-full text-left px-3 py-3 rounded-lg transition-colors flex items-start gap-3 ${
                        activeTab === tab.key
                          ? 'border'
                          : tab.locked
                            ? 'cursor-not-allowed opacity-50'
                            : 'hover:bg-muted/50'
                      }`)}
                      style={activeTab === tab.key ? { backgroundColor: 'rgba(138, 56, 245, 0.2)', borderColor: 'rgba(138, 56, 245, 0.3)' } : undefined}
                      disabled={tab.locked}
                    >
                      <span className="mt-0.5 text-foreground">
                        {tab.completed ? (
                          <CheckCircle className="size-5 text-success" />
                        ) : tab.locked ? (
                          <Lock className="size-5 text-muted-foreground" />
                        ) : (
                          tab.icon
                        )}
                      </span>
                      <div>
                        <div className="text-sm font-semibold text-foreground">
                          {tab.label}
                        </div>
                        <div className="text-xs text-foreground" style={{ opacity: 0.5 }}>
                          {tab.sublabel}
                        </div>
                      </div>
                    </Button>
                  ))}
                </div>

                <ModuleCategories module={module} className="mt-4 pt-4 border-t border-border" />
              </div>

              {/* AI tutor skrytý v assessment tabu*/}
              {activeTab !== 'test' && (
                // Materialy (podcast, mapa) jsou skryte v testu stejne jako tutor
                <>
                  <ModuleMaterialsCard
                    key={module.moduleId}
                    moduleId={module.moduleId}
                    moduleTitle={module.title}
                    podcastTranscript={module.podcastTranscript}
                    mindmap={module.mindmap}
                    flashcards={module.flashcards}
                    onOpenMap={() => setMapOpen(true)}
                    onOpenFlashcards={() => setFlashcardsOpen(true)}
                  />
                  <AiTutorChat />
                </>
              )}
            </div>
          </div>

          {/* Main Content — vlastní scroll na úrovni karty obsahu, aby
              breadcrumb a sidebar zůstaly fixní a posouvalo se jen pole lekce.
              pb-12 dává tlačítkům na konci obsahu prostor nad spodním okrajem. */}
          <div ref={scrollAreaRef} className="grow min-w-0 lg:h-full lg:overflow-y-auto no-scrollbar pb-12">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeModuleId}
                initial={{ opacity: 0, x: 30 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -30 }}
                transition={{ duration: 0.3, ease: 'easeInOut' }}
                /* Příručka se zobrazuje jako samostatné bílé listy na šedém pozadí. */
                className={activeTab === 'prirucka' ? 'rounded-lg' : 'bg-card rounded-lg p-6 sm:p-10'}
                style={activeTab === 'prirucka' ? undefined : { border: '1px solid var(--border)' }}
              >
                {/* Transition loading overlay */}
                {transitioning && (
                  <div className="flex items-center justify-center py-20">
                    <div className="flex flex-col items-center gap-3">
                      <div className="size-8 border-3 border-gradient-r/30 border-t-purple-600 rounded-full animate-spin" />
                      <p className="text-sm text-muted-foreground">Načítání dalšího modulu...</p>
                    </div>
                  </div>
                )}

                {!transitioning && (
                <AnimatePresence mode="wait" custom={tabDirection}>
                  <motion.div
                    key={activeTab}
                    custom={tabDirection}
                    initial={{ opacity: 0, x: tabDirection * 40 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: tabDirection * -40 }}
                    transition={{ duration: 0.3, ease: 'easeInOut' }}
                  >

                {/* Příručka tab */}
                {activeTab === 'prirucka' && (
                  <>
                    {currentBlock ? (
                      <>
                        {totalBlocks > 1 && (
                          <div className="mb-4">
                            <span className="text-sm text-muted-foreground">
                              Část {currentBlockIndex + 1} z {totalBlocks}
                            </span>
                          </div>
                        )}

                        <div ref={contentRef}>
                          <PaperSheets html={currentBlock.content} />
                        </div>

                        <div className="flex items-center justify-between mt-6 sm:mt-8 pt-6">
                          <Button
                            variant="plain"
                            onClick={handlePrevBlock}
                            disabled={currentBlockIndex === 0}
                            className={cn(BTN_KEEP_BOX, `inline-flex items-center gap-2 px-5 py-2.5 rounded-md text-sm font-medium transition-colors ${
                              currentBlockIndex === 0
                                ? 'text-muted-foreground cursor-not-allowed'
                                : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                            }`)}
                          >
                            <svg className="size-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 17l-5-5m0 0l5-5m-5 5h12" />
                            </svg>
                            Předchozí
                          </Button>

                          <Button
                            variant="plain"
                            onClick={handleContinue}
                            className={cn(BTN_KEEP_BOX, "inline-flex items-center gap-2 text-primary-foreground font-semibold py-2.5 px-6 rounded-md transition-all hover:opacity-90 hover:shadow-md")}
                            style={{ backgroundColor: 'var(--primary)' }}
                          >
                            {currentBlockIndex < totalBlocks - 1
                              ? 'Pokračovat'
                              : reviewMode ? 'Přejít na procvičování' : 'Dokončit příručku'}
                            <svg className="size-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                            </svg>
                          </Button>
                        </div>
                      </>
                    ) : (
                      <div className="text-center py-16 text-muted-foreground">
                        <svg className="size-16 mx-auto mb-4 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                            d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                        </svg>
                        <p className="text-lg font-medium">Obsah příručky zatím není k dispozici</p>
                        <p className="text-sm mt-1">Obsah bude brzy doplněn.</p>
                      </div>
                    )}
                  </>
                )}

                {/* Procvičování tab */}
                {activeTab === 'procvicovani' && (reviewMode ? (
                  <PracticeReview
                    courseId={module.courseId}
                    moduleId={activeModuleId}
                    onContinue={handlePracticeComplete}
                  />
                ) : (
                  <PracticeTab
                    courseId={module.courseId}
                    moduleId={activeModuleId}
                    moduleProgress={moduleProgress}
                    progressStale={progressStale}
                    onProgressChange={refreshProgress}
                    onComplete={handlePracticeComplete}
                  />
                ))}

                {/* Test tab */}
                {activeTab === 'test' && reviewMode && (
                  <AssessmentReview
                    courseId={module.courseId}
                    moduleId={activeModuleId}
                    ctaLabel={nextModule ? 'Pokračovat na další modul' : 'Zpět na kurz'}
                    onContinue={handleModuleComplete}
                  />
                )}
                {activeTab === 'test' && !reviewMode && (
                  <AssessmentTab
                    courseId={module.courseId}
                    moduleId={activeModuleId}
                    moduleProgress={moduleProgress}
                    progressStale={progressStale}
                    courseCompleted={!!progress?.courseCompleted}
                    moduleNumber={currentIndex + 1}
                    moduleTitle={module.title}
                    nextModule={nextModule ? { moduleId: nextModule.moduleId, title: nextModule.title } : null}
                    onProgressChange={refreshProgress}
                    onModuleComplete={handleModuleComplete}
                  />
                )}

                  </motion.div>
                </AnimatePresence>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
      {/* Levitující tlačítko pro sjetí na konec příručky */}
      {activeTab === 'prirucka' && !transitioning && currentBlock && (
        <ScrollToBottomButton targetRef={scrollAreaRef} />
      )}

      {/* Vysouvací poznámkový blok */}
      <NotesPanel />

      {module.mindmap && module.mindmap.branches.length > 0 && (
        <MindMapTutorDialog
          open={mapOpen}
          onOpenChange={setMapOpen}
          map={module.mindmap}
          moduleTitle={module.title}
        />
      )}

      <FlashcardsDialog
        open={flashcardsOpen}
        onOpenChange={setFlashcardsOpen}
        cards={flashcardsOf(module)}
        moduleTitle={module.title}
      />
    </div>
    </TutorProvider>
  );
}
