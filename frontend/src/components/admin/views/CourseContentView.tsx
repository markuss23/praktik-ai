'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { LearnBlock, Status, type Flashcards, type MindMap } from '@/api';
import {
  updateModule, createModule, createLearnBlock, updateLearnBlock, updateCourseStatus,
} from '@/lib/api-client';
import { ModuleAiMaterialsPanel } from '@/components/admin/ModuleAiMaterialsPanel';
import { MODULE_PODCAST_FINISHED_EVENT, type ModulePodcastFinishedDetail } from '@/components/admin/ModulePodcastGenerationProvider';
import { hasFlashcards, hasMindmap, hasPodcast, type ModuleMaterials } from '@/lib/module-materials';
import { UpdateCourseStatusStatusEnum } from '@/api/apis/CoursesApi';
import {
  CoursePageHeader, PageFooterActions, LoadingState, ErrorState, CourseCreationTabs, CourseRubric, ModuleCategoryFields,
  CourseStepsCard, StepModuleList, courseStepLabel, moduleCountHint, testCountHint, finalTestHint, useCourseStepNavigation, useAdminChrome,
  type CreationTab, type CourseStep, type StepModuleItem,
} from '@/components/admin';
import { StudentPreview, type PreviewModule } from '@/components/admin/StudentPreview';
import { Button, Drawer, DrawerContent, Modal, Input, Textarea, Tabs, TabsList, TabsTrigger, useToast } from '@/components/ui';
import { BTN_KEEP_BOX, cn } from '@/lib/utils';
import {
  commentsToFixHint,
  isCourseFinalFeedback,
  isCourseLevelFeedback,
  isSummaryStepFeedback,
  reviewFeedbackLabel,
} from '@/lib/review-feedback';
import { AuthorCommentsDrawer, useAuthorReviewFeedback, useAutoOpenReviewComments } from '@/components/admin/ReviewComments';
import { useRichTextEditor } from '@/components/ui/RichTextEditor';
import { useAdminNavigation } from '@/hooks/useAdminNavigation';
import { useCourseData, invalidateCourseCache } from '@/hooks/useCourseData';
import { useCourseAssessments } from '@/hooks/useCourseAssessments';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useAutosave } from '@/hooks/useAutosave';
import { useCatalogData } from '@/hooks/useCatalogData';
import {
  moduleCategoryValues, moduleToUpdate, validateModuleCategories, type ModuleCategoryValues,
} from '@/lib/course-categories';
import { readApiErrorDetail } from '@/lib/api-error';
import {
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  Send,
  ArrowUpCircle,
  X,
} from 'lucide-react';

interface ModuleContent {
  content: string;
  learnId?: number;
}

interface LocalModule {
  moduleId: number;
  title: string;
  perex: string;
  categories: ModuleCategoryValues;
  isActive?: boolean;
  courseId?: number;
  learnBlocks?: LearnBlock[];
  isTemporary?: boolean;
}

const PEREX_MAX_LENGTH = 255;

// Pohled karty editoru: text prirucky, nebo AI materialy vybraneho modulu
type EditorView = 'text' | 'podcast' | 'map' | 'flashcards';

// Segmentovy prepinac ve stylu Procvicovani / Test modulu (CourseTestsView)
const EDITOR_VIEW_LIST = 'grid w-full grid-cols-2 gap-1 border border-border p-1 group-data-horizontal/tabs:h-auto sm:inline-grid sm:w-fit sm:grid-cols-[repeat(4,auto)]';
const EDITOR_VIEW_TAB = [
  // Na telefonu 2x2, ctyri popisky se do jednoho radku nevejdou; od sm sirka podle popisku,
  // pevna min. sirka by se vedle Tvorby kurzu (lg) do karty editoru nevesla
  'h-auto min-w-0 rounded-md px-2 py-1 text-center whitespace-normal leading-tight sm:px-3 sm:whitespace-nowrap',
  'text-muted-foreground hover:bg-card hover:text-foreground',
  'data-active:bg-gradient-r data-active:text-primary-foreground data-active:shadow-sm',
].join(' ');

// Backend generuje podcast, mapu i karticky jen v rozpracovanem kurzu
const AI_EDITABLE_STATUSES: string[] = [Status.Draft, Status.Generated, Status.Edited];

const htmlHasText = (html: string | undefined) => !!html && html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim().length > 0;

const materialsOf = (m: Partial<ModuleMaterials>): ModuleMaterials => ({
  podcastTranscript: m.podcastTranscript ?? null,
  mindmap: m.mindmap ?? null,
  flashcards: m.flashcards ?? null,
});

// Co z modulu posíláme na PUT /modules — podle toho poznáme, jestli se změnil.
const moduleMetaKey = (m: LocalModule) =>
  JSON.stringify([m.title, m.perex, m.categories]);

interface CourseContentViewProps {
  courseId: number;
  initialModuleId?: number;
}

// Hlavička osnovy s tlačítky pro přidání a (na mobilu) zavření drawer
function OutlineHeader({ onAdd, onClose }: { onAdd: () => void; onClose?: () => void }) {
  return (
    <div className="p-4 border-b border-border flex items-center justify-between shrink-0">
      <h2 className="font-semibold text-foreground">Osnova kurzu</h2>
      <div className="flex items-center gap-1">
        <Button
          variant="plain"
          className={cn(BTN_KEEP_BOX, "p-1 hover:bg-muted rounded")}
          onClick={onAdd}
          title="Přidat modul"
        >
          <Plus size={16} className="text-muted-foreground" />
        </Button>
        {onClose && (
          <Button
            variant="plain"
            className={cn(BTN_KEEP_BOX, "p-1 hover:bg-muted rounded")}
            onClick={onClose}
            title="Zavřít"
            aria-label="Zavřít osnovu"
          >
            <X size={16} className="text-muted-foreground" />
          </Button>
        )}
      </div>
    </div>
  );
}

// Seznam modulů v osnově (sdílený mezi desktop sidebarem a mobile drawerem)
function OutlineList({
  modules,
  selectedModuleIndex,
  expandedOutlineItems,
  moduleContents,
  feedbackCountByModule,
  onSelect,
  onToggle,
  onDelete,
}: {
  modules: LocalModule[];
  selectedModuleIndex: number;
  expandedOutlineItems: Set<number>;
  moduleContents: { [key: number]: ModuleContent };
  feedbackCountByModule: (moduleId: number) => number;
  onSelect: (index: number) => void;
  onToggle: (index: number) => void;
  onDelete: (index: number) => void;
}) {
  return (
    <div className="flex-1 overflow-y-auto">
      {modules.map((module, index) => (
        <div key={module.moduleId} className="border-b border-border last:border-b-0">
          <div
            className={`flex items-center gap-1.5 px-3 py-3 cursor-pointer transition-colors ${
              selectedModuleIndex === index
                ? 'bg-gradient-r/10 border-l-4 border-l-purple-600'
                : 'hover:bg-muted/50 border-l-4 border-l-transparent'
            } ${module.isTemporary ? 'bg-warning/10' : ''}`}
            onClick={() => onSelect(index)}
          >
            <Button
              variant="plain"
              className={cn(BTN_KEEP_BOX, "shrink-0 p-0.5 hover:bg-muted rounded")}
              onClick={(e) => { e.stopPropagation(); onToggle(index); }}
            >
              {expandedOutlineItems.has(index) ? (
                <ChevronDown size={14} className="text-muted-foreground" />
              ) : (
                <ChevronUp size={14} className="text-muted-foreground" />
              )}
            </Button>
            <span className="text-sm text-foreground font-medium flex-1 min-w-0 truncate">
              {module.title}
              {module.isTemporary && <span className="text-xs text-warning ml-2">(nový)</span>}
            </span>
            {feedbackCountByModule(module.moduleId) > 0 && (
              <span className="shrink-0 bg-brand-accent text-primary-foreground text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
                {feedbackCountByModule(module.moduleId)}
              </span>
            )}
            {module.isTemporary && (
              <Button
                variant="plain"
                onClick={(e) => { e.stopPropagation(); onDelete(index); }}
                className={cn(BTN_KEEP_BOX, "p-1 hover:bg-destructive/20 rounded text-destructive shrink-0")}
                title="Odstranit modul"
              >
                <Trash2 size={14} />
              </Button>
            )}
          </div>
          {expandedOutlineItems.has(index) && moduleContents[index] && (
            <div
              className="pl-10 pr-4 py-2 text-xs text-muted-foreground hover:bg-muted/50 cursor-pointer truncate"
              onClick={() => onSelect(index)}
            >
              {moduleContents[index].content
                ? moduleContents[index].content.replace(/<[^>]*>/g, '').substring(0, 40) + '...'
                : 'Prázdný obsah'}
            </div>
          )}
        </div>
      ))}

      {modules.length === 0 && (
        <div className="p-4 text-center text-muted-foreground text-sm">Žádné moduly</div>
      )}
    </div>
  );
}

// Položka modulu v osnově
function ModuleItem({
  module,
  isSelected,
  isExpanded,
  onSelect,
  onToggle,
  onDelete,
}: {
  module: LocalModule;
  isSelected: boolean;
  isExpanded: boolean;
  onSelect: () => void;
  onToggle: () => void;
  onDelete?: () => void;
}) {
  return (
    <div
      className={`flex items-center gap-1.5 px-3 py-3 cursor-pointer transition-colors ${
        isSelected
          ? 'bg-gradient-r/10 border-l-4 border-l-purple-600'
          : 'hover:bg-muted/50 border-l-4 border-l-transparent'
      } ${module.isTemporary ? 'bg-warning/10' : ''}`}
      onClick={onSelect}
    >
      <Button
        variant="plain"
        className={cn(BTN_KEEP_BOX, "shrink-0 p-0.5 hover:bg-muted rounded")}
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
      >
        {isExpanded ? (
          <ChevronDown size={14} className="text-muted-foreground" />
        ) : (
          <ChevronUp size={14} className="text-muted-foreground" />
        )}
      </Button>
      <span className="text-sm text-foreground font-medium flex-1 min-w-0 truncate">
        {module.title}
        {module.isTemporary && <span className="text-xs text-warning ml-2">(nový)</span>}
      </span>
      {module.isTemporary && onDelete && (
        <Button
          variant="plain"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className={cn(BTN_KEEP_BOX, "p-1 hover:bg-destructive/20 rounded text-destructive shrink-0")}
          title="Odstranit modul"
        >
          <Trash2 size={14} />
        </Button>
      )}
    </div>
  );
}

// Editor obsahu kurzu s rich text editorem
export function CourseContentView({ courseId, initialModuleId }: CourseContentViewProps) {
  const { goToCoursePretest, goBack } = useAdminNavigation();
  const toast = useToast();
  const { loading: courseLoading, error: courseError, courseTitle, courseData } = useCourseData({ courseId, initialModuleId });
  // Testy kurzu jen pro nápovědu u kroku Testy
  const courseAssessments = useCourseAssessments(courseId);
  const { isOwner } = useCurrentUser();
  const { neuroPrinciples, krauuCompetences, bloomLevels, loading: catalogsLoading } = useCatalogData();

  const [activeTab, setActiveTab] = useState<CreationTab>('general');
  const [modules, setModules] = useState<LocalModule[]>([]);
  const [selectedModuleIndex, setSelectedModuleIndex] = useState(0);
  const [showAddModuleModal, setShowAddModuleModal] = useState(false);
  const [newModuleTitle, setNewModuleTitle] = useState('');
  const [nextTempId, setNextTempId] = useState(-1);
  const [expandedOutlineItems, setExpandedOutlineItems] = useState<Set<number>>(new Set([0]));
  const [moduleContents, setModuleContents] = useState<{[key: number]: ModuleContent}>({});
  const [mobileOutlineOpen, setMobileOutlineOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  // Panel komentářů začíná pod hlavičkou stránky
  const reviewHeaderRef = useRef<HTMLDivElement>(null);
  const [moduleMetaOpen, setModuleMetaOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [editorView, setEditorView] = useState<EditorView>('text');
  // Podcast, mapa a karticky po modulech; lokalne vygenerovane maji prednost pred daty z cache kurzu
  const [materials, setMaterials] = useState<Record<number, ModuleMaterials>>({});
  const locallyUpdatedRef = useRef(new Set<number>());
  const { focusMode } = useAdminChrome();
  const goToStep = useCourseStepNavigation(courseId);
  // Chyba kategorií modulu — ukazuje se v editoru místo alertu, aby autosave
  // při neplatném stavu nevyskakoval opakovaně.
  const [moduleMetaError, setModuleMetaError] = useState('');
  // Naposledy uložený stav metadat každého modulu (moduleMetaKey) — PUT posíláme
  // jen změněným modulům. Starší moduly bez KRAUU / Bloom tak neselžou na
  // validaci, dokud na ně autor nesáhne.
  const savedModuleMetaRef = useRef<Record<number, string>>({});

  const selectModuleAndClose = (index: number) => {
    setSelectedModuleIndex(index);
    setMobileOutlineOpen(false);
  };

  // Rich text editor
  const { editor, EditorToolbar, EditorContent: EditorContentComponent, editorContentClass } = useRichTextEditor({
    content: '',
    onChange: (html) => {
      setModuleContents(prev => ({
        ...prev,
        [selectedModuleIndex]: {
          ...prev[selectedModuleIndex],
          content: html,
        },
      }));
    },
  });

  // Komentáře garanta u vráceného kurzu (vysouvací panel)
  const { feedbacks, reply: replyToReviewFeedback, toggleResolve: toggleReviewFeedback } = useAuthorReviewFeedback(courseId);
  const [resubmitLoading, setResubmitLoading] = useState(false);

  const courseStatus = courseData?.status as string | undefined;
  const isEdited = courseStatus === Status.Edited;
  const hasFeedbacks = feedbacks.length > 0;
  const showCommentsPanel = isEdited && hasFeedbacks;
  const allResolved = feedbacks.length > 0 && feedbacks.every(fb => fb.isResolved);
  const canResubmit = isEdited && allResolved && courseData && isOwner(courseData.ownerId);

  // Komentáře ke kurzu (souhrn, celý kurz, závěrečný test) patří do kroků Souhrn a Závěrečný test, ne k modulu
  const moduleFeedbacks = feedbacks.filter(fb => !isCourseLevelFeedback(fb));
  const unresolvedSummaryFeedbacks = feedbacks.filter(fb => isSummaryStepFeedback(fb) && !fb.isResolved).length;
  const unresolvedFinalFeedbacks = feedbacks.filter(fb => isCourseFinalFeedback(fb) && !fb.isResolved).length;

  const currentModuleFeedbacks = modules[selectedModuleIndex]
    ? moduleFeedbacks.filter(fb => fb.moduleId === modules[selectedModuleIndex].moduleId)
    : [];

  const feedbackCountByModule = (moduleId: number) =>
    moduleFeedbacks.filter(fb => fb.moduleId === moduleId && !fb.isResolved).length;

  useAutoOpenReviewComments(courseId, showCommentsPanel, feedbacks, currentModuleFeedbacks, setCommentsOpen);

  const handleResubmit = async () => {
    setResubmitLoading(true);
    try {
      await updateCourseStatus(courseId, UpdateCourseStatusStatusEnum.InReview);
    } catch (err) {
      console.error('Failed to resubmit:', err);
    } finally {
      setResubmitLoading(false);
    }
  };

  // Inicializace z courseData – proběhne jen jednou (jakmile jsou data i editor k dispozici).
  // Díky tomu revalidace dat na pozadí (z cache v useCourseData) nepřepíše rozepsané úpravy.
  const initRef = useRef(false);
  // Stav (ne jen ref) pro zapnutí autosave až po inicializaci dat.
  const [contentInitialized, setContentInitialized] = useState(false);
  useEffect(() => {
    if (!courseData || !editor || catalogsLoading || initRef.current) return;

    const localModules: LocalModule[] = (courseData.modules || []).map((m) => ({
      moduleId: m.moduleId,
      title: m.title,
      perex: m.perex ?? '',
      // Chybějící KRAUU / Bloom modul zdědí z kurzu (uloží se až se změnou modulu).
      categories: moduleCategoryValues(m, courseData, neuroPrinciples),
      isActive: m.isActive,
      courseId: m.courseId,
      learnBlocks: m.learnBlocks,
      isTemporary: false,
    }));
    setModules(localModules);
    savedModuleMetaRef.current = Object.fromEntries(
      localModules.map((m) => [m.moduleId, moduleMetaKey(m)]),
    );

    if (initialModuleId) {
      const idx = localModules.findIndex(m => m.moduleId === initialModuleId);
      if (idx >= 0) {
        setSelectedModuleIndex(idx);
        setExpandedOutlineItems(new Set([idx]));
      }
    }

    const initialContents: {[key: number]: ModuleContent} = {};
    (courseData.modules || []).forEach((module, index) => {
      const learnBlock = module.learnBlocks && module.learnBlocks.length > 0
        ? module.learnBlocks[0]
        : null;
      const content = learnBlock ? learnBlock.content : (courseData.description || '');
      initialContents[index] = {
        content,
        learnId: learnBlock?.learnId,
      };
    });
    setModuleContents(initialContents);

    if (initialContents[0]) {
      editor.commands.setContent(initialContents[0].content);
    }
    initRef.current = true;
    setContentInitialized(true);
  }, [courseData, editor, initialModuleId, catalogsLoading, neuroPrinciples]);

  // Podcast, mapa a karticky z dat kurzu (i po revalidaci cache), lokalne vygenerovane se neprepisuji
  useEffect(() => {
    if (!courseData) return;
    setMaterials((prev) => {
      // Lokalne vygenerovane zustanou i u modulu, ktere starsi data kurzu jeste neznaji
      const next: Record<number, ModuleMaterials> = {};
      for (const id of locallyUpdatedRef.current) {
        if (prev[id]) next[id] = prev[id];
      }
      for (const m of courseData.modules ?? []) {
        if (!next[m.moduleId]) next[m.moduleId] = materialsOf(m);
      }
      return next;
    });
  }, [courseData]);

  const setModuleMaterials = (moduleId: number, patch: Partial<ModuleMaterials>) => {
    locallyUpdatedRef.current.add(moduleId);
    setMaterials((prev) => ({ ...prev, [moduleId]: { ...(prev[moduleId] ?? materialsOf({})), ...patch } }));
    invalidateCourseCache(courseId);
  };

  // Hotovy podcast (i spusteny z jineho modulu); modul s prepisem nacetl uz provider
  useEffect(() => {
    const onFinished = (e: Event) => {
      const m = (e as CustomEvent<ModulePodcastFinishedDetail>).detail?.module;
      if (!m || m.courseId !== courseId) return;
      locallyUpdatedRef.current.add(m.moduleId);
      setMaterials((prev) => ({ ...prev, [m.moduleId]: materialsOf(m) }));
      invalidateCourseCache(courseId);
    };
    window.addEventListener(MODULE_PODCAST_FINISHED_EVENT, onFinished);
    return () => window.removeEventListener(MODULE_PODCAST_FINISHED_EVENT, onFinished);
  }, [courseId]);

  // Aktualizace obsahu editoru při změně modulu
  useEffect(() => {
    if (editor && moduleContents[selectedModuleIndex]) {
      const currentEditorContent = editor.getHTML();
      const moduleContent = moduleContents[selectedModuleIndex].content;
      if (currentEditorContent !== moduleContent) {
        editor.commands.setContent(moduleContent);
      }
    }
  }, [selectedModuleIndex, editor, moduleContents]);

  const toggleOutlineItem = (index: number) => {
    setExpandedOutlineItems(prev => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const handleAddModule = () => {
    if (!newModuleTitle.trim()) return;
    const newModule: LocalModule = {
      moduleId: nextTempId,
      title: newModuleTitle.trim(),
      perex: '',
      // Nový modul přebírá KRAUU a Bloom z kurzu, princip je výchozí NP-01.
      categories: moduleCategoryValues(null, courseData, neuroPrinciples),
      isTemporary: true,
    };
    setModules([...modules, newModule]);
    setModuleContents(prev => ({ ...prev, [modules.length]: { content: '' } }));
    setNextTempId(nextTempId - 1);
    setNewModuleTitle('');
    setShowAddModuleModal(false);
    setSelectedModuleIndex(modules.length);
  };

  const handleDeleteModule = (index: number) => {
    const moduleToDelete = modules[index];
    if (!moduleToDelete.isTemporary) return;

    const newModules = modules.filter((_, i) => i !== index);
    setModules(newModules);

    const newContents: {[key: number]: ModuleContent} = {};
    newModules.forEach((_, idx) => {
      const oldIdx = idx >= index ? idx + 1 : idx;
      if (moduleContents[oldIdx]) newContents[idx] = moduleContents[oldIdx];
    });
    setModuleContents(newContents);

    if (selectedModuleIndex >= newModules.length) {
      setSelectedModuleIndex(Math.max(0, newModules.length - 1));
    } else if (selectedModuleIndex > index) {
      setSelectedModuleIndex(selectedModuleIndex - 1);
    }
  };

  const updateSelectedModule = (patch: Partial<LocalModule>) => {
    setModules(prev => prev.map((m, i) => (i === selectedModuleIndex ? { ...m, ...patch } : m)));
  };

  const saveContent = async () => {
    if (!courseId) return modules;

    // Backend chce u každého modulu alespoň jeden princip, KRAUU i Bloom —
    // zkontrolujeme jen moduly, které se opravdu budou posílat.
    const invalid = modules
      .filter(m => m.isTemporary || moduleMetaKey(m) !== savedModuleMetaRef.current[m.moduleId])
      .map(m => ({ module: m, message: validateModuleCategories(m.categories) }))
      .find(item => item.message);
    if (invalid) {
      setModuleMetaError(`Modul „${invalid.module.title}“: ${invalid.message}`);
      setModuleMetaOpen(true);
      throw new Error(invalid.message ?? '');
    }

    try {
      const updatedModules = [...modules];
      const updatedContents = { ...moduleContents };

      for (let i = 0; i < updatedModules.length; i++) {
        const mod = updatedModules[i];
        const content = updatedContents[i];

        if (mod.isTemporary) {
          const createdModule = await createModule({
            courseId,
            title: mod.title,
            perex: mod.perex,
            ...mod.categories,
          });
          updatedModules[i] = { ...mod, moduleId: createdModule.moduleId, isTemporary: false };
          savedModuleMetaRef.current[createdModule.moduleId] = moduleMetaKey(updatedModules[i]);

          const createdLearnBlock = await createLearnBlock({
            moduleId: createdModule.moduleId,
            title: mod.title || `Blok ${i + 1}`,
            content: content?.content || '',
          });
          updatedContents[i] = { ...content, content: content?.content || '', learnId: createdLearnBlock.learnId };
        }
      }

      setModules(updatedModules);
      setModuleContents(updatedContents);

      for (let i = 0; i < updatedModules.length; i++) {
        const mod = updatedModules[i];
        if (mod.isTemporary) continue;
        const metaKey = moduleMetaKey(mod);
        if (metaKey === savedModuleMetaRef.current[mod.moduleId]) continue;
        await updateModule(mod.moduleId, moduleToUpdate(mod, mod.categories));
        savedModuleMetaRef.current[mod.moduleId] = metaKey;
      }
      setModuleMetaError('');

      const learnBlockPromises: Promise<unknown>[] = [];
      for (let i = 0; i < updatedModules.length; i++) {
        const mod = updatedModules[i];
        const content = updatedContents[i];
        if (mod.isTemporary) continue;
        if (content?.learnId) {
          learnBlockPromises.push(
            updateLearnBlock(content.learnId, {
              title: mod.title || `Blok`,
              content: content.content,
            })
          );
        }
      }
      await Promise.all(learnBlockPromises);
      invalidateCourseCache(courseId);
      return updatedModules;
    } catch (err) {
      console.error('Failed to save content:', err);
      // Hláška z backendu (např. chybějící kategorie modulu) má přednost před obecným textem
      toast.error((await readApiErrorDetail(err)) ?? err, 'Nepodařilo se uložit obsah');
      throw err;
    }
  };

  const handleContinue = async () => {
    let savedModules: LocalModule[] | undefined;
    try {
      savedModules = await saveContent();
    } catch {
      return; // uložení selhalo (chyba je zobrazena), zůstaneme na místě
    }
    const selectedModule = (savedModules ?? modules)[selectedModuleIndex];
    goToCoursePretest(courseId, selectedModule?.moduleId);
  };

  const handleBack = async () => {
    try {
      await saveContent();
    } catch {
      return;
    }
    goBack();
  };

  // Přepnutí mezi kroky tvorby přes kartu „Tvorba kurzu"
  const handleStepNavigate = async (step: CourseStep) => {
    if (step === 'content') return;
    let savedModules: LocalModule[] | undefined;
    try {
      savedModules = await saveContent();
    } catch {
      return; // uložení selhalo (alert je zobrazen), zůstaneme na místě
    }
    goToStep(step, (savedModules ?? modules)[selectedModuleIndex]?.moduleId);
  };

  // Pro autosave sledujeme jen názvy a text obsahu, ne ID/learnId
  // (ty se mění po uložení temp modulů a vznikla by smyčka ukládání).
  const autosaveValue = useMemo(() => ({
    titles: modules.map(m => m.title),
    meta: modules.map(m => [m.perex, m.categories]),
    contents: modules.map((_, i) => moduleContents[i]?.content ?? ''),
  }), [modules, moduleContents]);

  const { status: saveStatus, flush: flushAutosave } = useAutosave(
    autosaveValue,
    async () => { await saveContent(); },
    { delay: 3000, enabled: contentInitialized },
  );

  // Náhled pro studenta — rozpracovaný obsah a zařazení přes uložená data.
  // Editor upravuje první část příručky; další části zůstávají uložené.
  const previewModules = useMemo<PreviewModule[]>(
    () => modules.map((module, index) => {
      const saved = courseData?.modules?.find((m) => m.moduleId === module.moduleId);
      const savedBlocks = saved?.learnBlocks ?? [];
      const edited = moduleContents[index];
      // Modul bez uložené příručky má v editoru jen výchozí text, který se
      // neukládá — student by tam neviděl nic (nový modul se uloží celý).
      const firstBlock = edited && (edited.learnId || module.isTemporary)
        ? [{ learnId: edited.learnId ?? -1, moduleId: module.moduleId, title: module.title, content: edited.content }]
        : savedBlocks.slice(0, 1);
      return {
        moduleId: module.moduleId,
        title: module.title,
        perex: module.perex,
        learnBlocks: [...firstBlock, ...savedBlocks.slice(1)],
        neuroPrinciples: neuroPrinciples.filter((n) => module.categories.neuroPrincipleIds.includes(n.principleId)),
        krauuCompetences: krauuCompetences.filter((k) => module.categories.krauuCompetenceIds.includes(k.krauuId)),
        bloomLevels: bloomLevels.filter((b) => module.categories.bloomLevelIds.includes(b.bloomId)),
        ...materials[module.moduleId],
      };
    }),
    [modules, moduleContents, courseData, neuroPrinciples, krauuCompetences, bloomLevels, materials],
  );

  if (courseLoading) return <LoadingState />;
  if (courseError) return <ErrorState message={courseError} />;

  const selectedModule = modules[selectedModuleIndex] as LocalModule | undefined;
  const selectedModuleIncomplete = !!selectedModule && validateModuleCategories(selectedModule.categories) !== null;

  // Proc u vybraneho modulu nejde generovat podcast a mapu; null = jde
  const selectedContent = moduleContents[selectedModuleIndex];
  const aiBlockReason = !selectedModule
    ? null
    : !AI_EDITABLE_STATUSES.includes(courseData?.status ?? '')
      ? 'Kurz teď nejde upravovat (čeká na schválení nebo je schválený), podcast ani mapu proto nejde generovat.'
      : selectedModule.isTemporary
        ? 'Nový modul se nejdřív uloží, za pár sekund to půjde.'
        : !selectedContent?.learnId || !htmlHasText(selectedContent.content)
          ? 'Modul zatím nemá uložený text příručky. Podcast i mapa se dělají z něj.'
          : null;
  // Bez vybraneho modulu (vsechny smazane) zustava jen pohled Text s prazdnym stavem
  const activeEditorView: EditorView = selectedModule ? editorView : 'text';

  const stepHints = {
    // Komentáře k popisu kurzu žijí v kroku Souhrn — upozornit, ať je autor nepřehlédne
    ...(isEdited && unresolvedSummaryFeedbacks > 0 && {
      summary: commentsToFixHint(unresolvedSummaryFeedbacks),
    }),
    content: moduleCountHint(modules.length),
    ...(courseAssessments && {
      // Pretest má vlastní krok
      tests: testCountHint(courseAssessments.filter((c) => c.moduleId === selectedModule?.moduleId && c.assessmentTypeCode !== 'pretest').length),
      final: finalTestHint(courseAssessments.filter((c) => c.context === 'course_final').length),
    }),
    // Komentáře garanta k závěrečnému testu mají přednost před počtem formátů
    ...(isEdited && unresolvedFinalFeedbacks > 0 && {
      final: commentsToFixHint(unresolvedFinalFeedbacks),
    }),
  };

  // Moduly pod aktivním krokem karty „Tvorba kurzu" (dřív Osnova kurzu)
  const stepModuleItems = (onPicked?: () => void): StepModuleItem[] =>
    modules.map((module, index) => ({
      id: module.moduleId,
      title: module.title,
      selected: index === selectedModuleIndex,
      badge: feedbackCountByModule(module.moduleId),
      isNew: module.isTemporary,
      materials: {
        podcast: hasPodcast(materials[module.moduleId]),
        mindmap: hasMindmap(materials[module.moduleId]),
        flashcards: hasFlashcards(materials[module.moduleId]),
      },
      onSelect: () => {
        setSelectedModuleIndex(index);
        onPicked?.();
      },
      onDelete: module.isTemporary ? () => handleDeleteModule(index) : undefined,
    }));

  return (
    <div className="flex-1 flex flex-col h-full bg-muted">
      <CoursePageHeader
        breadcrumb={`Kurzy / ${courseTitle} / Tvorba obsahu kurzu`}
        title="Tvorba obsahu kurzu"
        stepLabel={courseStepLabel('content')}
        saveStatus={saveStatus}
        preview={{ active: previewOpen, onToggle: () => setPreviewOpen((open) => !open) }}
        showFullscreenToggle
        showButtons={true}
        onMenuClick={() => setMobileOutlineOpen(true)}
        onCommentsClick={showCommentsPanel ? () => setCommentsOpen((open) => !open) : undefined}
        commentsCount={showCommentsPanel ? currentModuleFeedbacks.filter(fb => !fb.isResolved).length : undefined}
        commentsOpen={commentsOpen}
        headerRef={reviewHeaderRef}
      />
      {/* Lišta „Fáze tvorby“ je nahrazená kartou „Tvorba kurzu“ */}
      {/* <CourseStepNav current="content" onNavigate={handleStepNavigate} /> */}
      {previewOpen && (
        <StudentPreview
          course={courseData ?? { title: courseTitle }}
          courseId={courseId}
          modules={previewModules}
          start={{ screen: 'module', moduleIndex: selectedModuleIndex, tab: 'prirucka' }}
          onExit={() => setPreviewOpen(false)}
        />
      )}
      {/* Editor při náhledu jen schováme — rich text editor tak nepřijde o stav */}
      <div className={previewOpen ? 'hidden' : 'contents'}>
      <CourseCreationTabs activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === 'rubric' ? (
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 lg:p-6 view-fade-in">
          <CourseRubric />
        </div>
      ) : (
      <>
      {/* Resubmit banner */}
      {/* {isEdited && hasFeedbacks && (
        <div className="bg-warning/10 border-b border-warning/30 px-6 py-2.5 flex items-center justify-between shrink-0">
          <p className="text-sm text-warning">
            Kurz byl zamítnut — vyřešte komentáře a odešlete znovu ke kontrole.
          </p>
          {canResubmit && (
            <Button
              variant="brand-solid"
              onClick={handleResubmit}
              disabled={resubmitLoading}
              className={cn(BTN_KEEP_BOX, "flex items-center gap-2 px-4 py-1.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-50")}
            >
              <ArrowUpCircle size={14} />
              {resubmitLoading ? 'Odesílání...' : 'Odeslat ke kontrole'}
            </Button>
          )}
        </div>
      )} */}

      <div className="flex-1 flex flex-col lg:flex-row lg:overflow-hidden p-3 sm:p-4 lg:p-6 gap-3 sm:gap-4 lg:gap-6 min-h-0 view-fade-in">
        {/* Karta „Tvorba kurzu“ — nahrazuje Osnovu kurzu (moduly jsou pod aktivním krokem) */}
        {!focusMode && (
          <CourseStepsCard current="content" onNavigate={handleStepNavigate} hints={stepHints}>
            <StepModuleList items={stepModuleItems()} onAdd={() => setShowAddModuleModal(true)} />
          </CourseStepsCard>
        )}

        {/* Left Sidebar - Course Outline (desktop) — nahrazeno kartou „Tvorba kurzu“
        <div className="hidden lg:flex w-56 shrink-0 bg-card rounded-lg shadow-sm overflow-hidden border border-border flex-col">
          <OutlineHeader
            onAdd={() => setShowAddModuleModal(true)}
          />
          <OutlineList
            modules={modules}
            selectedModuleIndex={selectedModuleIndex}
            expandedOutlineItems={expandedOutlineItems}
            moduleContents={moduleContents}
            feedbackCountByModule={feedbackCountByModule}
            onSelect={setSelectedModuleIndex}
            onToggle={toggleOutlineItem}
            onDelete={handleDeleteModule}
          />
        </div>
        */}

        {/* Mobile Outline Drawer — kitový Drawer řeší overlay i stacking */}
        <Drawer open={mobileOutlineOpen} onOpenChange={setMobileOutlineOpen} swipeDirection="left">
          <DrawerContent className="lg:hidden" aria-label="Tvorba kurzu">
            <CourseStepsCard
              current="content"
              onNavigate={handleStepNavigate}
              hints={stepHints}
              onClose={() => setMobileOutlineOpen(false)}
            >
              <StepModuleList
                items={stepModuleItems(() => setMobileOutlineOpen(false))}
                onAdd={() => setShowAddModuleModal(true)}
              />
            </CourseStepsCard>
            {/* Osnova kurzu — nahrazena kartou „Tvorba kurzu“
            <OutlineHeader
              onAdd={() => setShowAddModuleModal(true)}
              onClose={() => setMobileOutlineOpen(false)}
            />
            <OutlineList
              modules={modules}
              selectedModuleIndex={selectedModuleIndex}
              expandedOutlineItems={expandedOutlineItems}
              moduleContents={moduleContents}
              feedbackCountByModule={feedbackCountByModule}
              onSelect={selectModuleAndClose}
              onToggle={toggleOutlineItem}
              onDelete={handleDeleteModule}
            />
            */}
          </DrawerContent>
        </Drawer>

        {/* Center - Editor */}
        <div className="flex-1 min-h-[400px] lg:min-h-0 bg-card rounded-lg shadow-sm overflow-hidden flex flex-col border border-border">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-4 border-b border-border">
            <h2 className="font-semibold text-foreground">Úpravy podkladů ke kurzu</h2>
            {selectedModule && (
              <Tabs value={editorView} onValueChange={(value) => setEditorView(value as EditorView)} className="w-full gap-0 sm:w-auto">
                <TabsList className={EDITOR_VIEW_LIST}>
                  <TabsTrigger value="text" className={EDITOR_VIEW_TAB}>Text</TabsTrigger>
                  <TabsTrigger value="podcast" className={EDITOR_VIEW_TAB}>Podcast</TabsTrigger>
                  <TabsTrigger value="map" className={EDITOR_VIEW_TAB}>Myšlenková mapa</TabsTrigger>
                  <TabsTrigger value="flashcards" className={EDITOR_VIEW_TAB}>Kartičky</TabsTrigger>
                </TabsList>
              </Tabs>
            )}
          </div>

          {selectedModule && (
            // Panel zustava namontovany, aby bezici generovani mapy a karticek prezilo prepnuti na Text
            <div className={cn('flex-1 overflow-y-auto p-4 sm:p-6', activeEditorView === 'text' && 'hidden')}>
              <ModuleAiMaterialsPanel
                view={activeEditorView === 'text' ? 'podcast' : activeEditorView}
                moduleId={selectedModule.moduleId}
                moduleTitle={selectedModule.title}
                materials={materials[selectedModule.moduleId]}
                blockReason={aiBlockReason}
                ensureSaved={flushAutosave}
                // Chyba ulozeni (napr. kategorie modulu) je videt jen v pohledu Text
                onSaveFailed={() => setEditorView('text')}
                onMindmapGenerated={(moduleId: number, mindmap: MindMap) => setModuleMaterials(moduleId, { mindmap })}
                onFlashcardsGenerated={(moduleId: number, flashcards: Flashcards) => setModuleMaterials(moduleId, { flashcards })}
              />
            </div>
          )}

          <div className={activeEditorView === 'text' ? 'contents' : 'hidden'}>
          {/* Perex a pedagogické zařazení vybraného modulu */}
          {selectedModule && (
            <div className="border-b border-border shrink-0">
              <Button
                variant="plain"
                type="button"
                onClick={() => setModuleMetaOpen(open => !open)}
                aria-expanded={moduleMetaOpen}
                className={cn(BTN_KEEP_BOX, "w-full flex items-center justify-between gap-2 px-4 py-2.5 text-sm text-foreground hover:bg-muted/50")}
              >
                <span className="font-medium truncate">Perex a zařazení modulu</span>
                <span className="flex items-center gap-2 shrink-0">
                  {selectedModuleIncomplete && (
                    <span className="text-xs text-warning">Chybí povinné kategorie</span>
                  )}
                  {moduleMetaOpen ? (
                    <ChevronUp size={16} className="text-muted-foreground" />
                  ) : (
                    <ChevronDown size={16} className="text-muted-foreground" />
                  )}
                </span>
              </Button>
              {moduleMetaError && (
                <div className="mx-4 mb-3 p-2.5 bg-destructive/10 border border-destructive/30 rounded-md text-destructive text-sm">
                  {moduleMetaError}
                </div>
              )}
              {moduleMetaOpen && (
                <div className="px-4 pb-4 space-y-4 max-h-[50vh] overflow-y-auto">
                  <div>
                    <label htmlFor="module-perex" className="block text-sm font-medium text-foreground mb-1">Perex</label>
                    <Textarea
                      id="module-perex"
                      rows={2}
                      maxLength={PEREX_MAX_LENGTH}
                      value={selectedModule.perex}
                      onChange={(e) => updateSelectedModule({ perex: e.target.value })}
                      placeholder="Krátké shrnutí, o čem modul je..."
                      className={cn("field-sizing-fixed min-h-0", "w-full px-3 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-gradient-r/30 text-foreground text-sm resize-none")}
                    />
                    <span className="text-xs text-muted-foreground">{selectedModule.perex.length}/{PEREX_MAX_LENGTH}</span>
                  </div>
                  <ModuleCategoryFields
                    values={selectedModule.categories}
                    onChange={(next) => updateSelectedModule({ categories: next })}
                    neuroPrinciples={neuroPrinciples}
                    krauuCompetences={krauuCompetences}
                    bloomLevels={bloomLevels}
                    showErrors
                    triggerClassName="w-full px-3 py-2 border border-border rounded-md text-sm text-foreground bg-card data-[size=default]:h-auto"
                  />
                </div>
              )}
            </div>
          )}

          <EditorToolbar editor={editor} />

          <div className="flex-1 overflow-y-auto">
            {modules.length > 0 ? (
              <EditorContentComponent editor={editor} className={editorContentClass} />
            ) : (
              <div className="text-center text-muted-foreground py-12">
                Nejsou k dispozici žádné moduly k úpravě
              </div>
            )}
          </div>
          </div>

          <PageFooterActions onBack={handleBack} onContinue={handleContinue} continueLabel="Uložit a pokračovat" />
        </div>

        {/* Komentáře garanta — panel vyjíždí zprava přes obsah (všechny šířky) */}
        {showCommentsPanel && (
          <AuthorCommentsDrawer
            open={commentsOpen}
            onOpenChange={setCommentsOpen}
            anchorRef={reviewHeaderRef}
            subtitle={selectedModule ? `Modul: ${selectedModule.title}` : undefined}
            feedbacks={currentModuleFeedbacks}
            allFeedbacks={feedbacks}
            emptyText="K tomuto modulu nejsou žádné komentáře."
            contextLabel={(fb) => reviewFeedbackLabel(fb)}
            onReply={replyToReviewFeedback}
            onToggleResolve={toggleReviewFeedback}
          />
        )}
        {/* Add Module Modal */}
        <Modal
          isOpen={showAddModuleModal}
          onClose={() => { setShowAddModuleModal(false); setNewModuleTitle(''); }}
          title="Přidat nový modul"
          footer={
            <>
              <Button
                variant="plain"
                onClick={() => { setShowAddModuleModal(false); setNewModuleTitle(''); }}
                className={cn(BTN_KEEP_BOX, "px-4 py-2 text-muted-foreground hover:bg-muted rounded-md transition-colors")}
              >
                Zrušit
              </Button>
              <Button
                variant="brand-solid"
                onClick={handleAddModule}
                disabled={!newModuleTitle.trim()}
                className={cn(BTN_KEEP_BOX, "px-4 py-2 rounded-md transition-colors disabled:bg-muted disabled:cursor-not-allowed")}
              >
                Přidat
              </Button>
            </>
          }
        >
          <Input
            type="text"
            value={newModuleTitle}
            onChange={(e) => setNewModuleTitle(e.target.value)}
            placeholder="Název modulu"
            className={cn("h-auto md:text-base", "w-full px-3 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-gradient-r/30 text-foreground")}
            autoFocus
            onKeyDown={(e) => { if (e.key === 'Enter') handleAddModule(); }}
          />
        </Modal>
      </div>
      </>
      )}
      </div>
    </div>
  );
}

export default CourseContentView;
