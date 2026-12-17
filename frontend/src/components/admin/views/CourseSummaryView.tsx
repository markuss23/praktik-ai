'use client';

import { useState, useEffect, useRef } from 'react';
import { Module, Course, Status } from '@/api';
import { AuthorCommentsDrawer, useAuthorReviewFeedback, useAutoOpenReviewComments } from '@/components/admin/ReviewComments';
import { reviewFeedbackLabel } from '@/lib/review-feedback';
import { getCourse, updateCourse, updateModule, listCourseFiles, downloadCourseFile, type CourseFileItem } from '@/lib/api-client';
import {
  CoursePageHeader, PageFooterActions, LoadingState, ErrorState, CourseCreationTabs, CourseRubric, CourseCategoryFields, ModuleModal,
  CourseStepsCard, courseStepLabel, moduleCountHint, finalTestHint, useCourseStepNavigation, useAdminChrome,
  type CreationTab, type CourseStep, type ModuleFormData,
} from '@/components/admin';
import { StudentPreview } from '@/components/admin/StudentPreview';
// AI obrázky jsou dočasně vypnuté
// import { CourseImageField } from '@/components/admin/CourseImageField';
import { CatalogSelect, Drawer, DrawerContent, Button, Input, Textarea, ModuleCategories } from '@/components/ui';
import { useAdminNavigation } from '@/hooks/useAdminNavigation';
import { useCatalogData } from '@/hooks/useCatalogData';
import { useCourseAssessments } from '@/hooks/useCourseAssessments';
import { czechPlural, BTN_KEEP_BOX, cn } from '@/lib/utils';
import {
  courseCategoryValues, courseToUpdate, crossSubjectsRule, subjectAllowed, validateCourseCategories,
  moduleCategoryValues, moduleToUpdate, validateModuleCategories,
  type CourseCategoryValues,
} from '@/lib/course-categories';
import { readApiErrorDetail } from '@/lib/api-error';
import {
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Pencil,
  X,
} from 'lucide-react';

interface CourseSummaryViewProps {
  courseId: number;
}

// Stejný trigger jako u KRAUU / Bloom / průřezových oborů níž
const CATALOG_TRIGGER_CLASS = 'w-full px-3 py-2 border border-border rounded-lg text-sm text-foreground bg-card data-[size=default]:h-auto';

// Souhrn kurzu s přehledem modulů — od sloučení i popis, obrázek a zařazení kurzu (dřív krok Popis kurzu)
export function CourseSummaryView({ courseId }: CourseSummaryViewProps) {
  const { goToCourseFinal, goToCourses } = useAdminNavigation();
  const goToStep = useCourseStepNavigation(courseId);
  // Testy kurzu (pretest a připojené formáty) pro souhrn
  const courseAssessments = useCourseAssessments(courseId);
  const testCount = (moduleId?: number) =>
    (courseAssessments ?? []).filter((c) => moduleId === undefined || c.moduleId === moduleId).length;
  const { focusMode } = useAdminChrome();
  const [previewOpen, setPreviewOpen] = useState(false);
  
  const [activeTab, setActiveTab] = useState<CreationTab>('general');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [course, setCourse] = useState<Course | null>(null);
  const [modules, setModules] = useState<Module[]>([]);
  const [expandedOutlineItems, setExpandedOutlineItems] = useState<Set<number>>(new Set());
  const [editedTitle, setEditedTitle] = useState('');
  const [editedDescription, setEditedDescription] = useState('');
  const [editedCategories, setEditedCategories] = useState<CourseCategoryValues>({
    krauuCompetenceIds: [],
    bloomLevelIds: [],
    crossSubjectIds: [],
  });
  // Zařazení z bývalého kroku Popis kurzu; 0 = „Neurčeno"
  const [editedCatalog, setEditedCatalog] = useState({
    courseBlockId: 0,
    courseTargetId: 0,
    courseSubjectId: 0,
    courseRequirementId: 0,
    courseEqfLevelId: 0,
    courseTypeId: 0,
  });
  // Chyba uložení se ukazuje u formuláře — `error` přepíná celý pohled na ErrorState.
  const [saveError, setSaveError] = useState('');
  const {
    blocks, targets, subjects, requirements, eqfLevels, types, neuroPrinciples, krauuCompetences, bloomLevels, crossSubjects,
    loading: catalogsLoading,
  } = useCatalogData();
  const [mobileOutlineOpen, setMobileOutlineOpen] = useState(false);
  // Úprava modulu (název, perex, číselníky) — AI je naplní, autor je ale musí
  // umět opravit i tady, ne jen v editoru obsahu. `null` = modal zavřený.
  const [moduleForm, setModuleForm] = useState<ModuleFormData | null>(null);
  const [moduleSaving, setModuleSaving] = useState(false);
  const [moduleError, setModuleError] = useState('');
  const [showModuleCategoryErrors, setShowModuleCategoryErrors] = useState(false);
  const [courseFiles, setCourseFiles] = useState<CourseFileItem[]>([]);
  const [filesLoading, setFilesLoading] = useState(true);
  const [downloadingFileId, setDownloadingFileId] = useState<number | null>(null);

  // Komentáře garanta u vráceného kurzu — v souhrnu všechny najednou, s názvem modulu
  const { feedbacks, reply: replyToReviewFeedback, toggleResolve: toggleReviewFeedback } = useAuthorReviewFeedback(courseId);
  const [commentsOpen, setCommentsOpen] = useState(false);
  // Panel komentářů začíná pod hlavičkou stránky
  const reviewHeaderRef = useRef<HTMLDivElement>(null);
  const showCommentsPanel = course?.status === Status.Edited && feedbacks.length > 0;
  useAutoOpenReviewComments(courseId, showCommentsPanel, feedbacks, feedbacks, setCommentsOpen);

  useEffect(() => {
    async function loadCourse() {
      try {
        const courseData = await getCourse(courseId);
        setCourse(courseData);
        setModules(courseData.modules || []);
        setEditedTitle(courseData.title || '');
        setEditedDescription(courseData.description || '');
        setEditedCategories(courseCategoryValues(courseData));
        setEditedCatalog({
          courseBlockId: courseData.courseBlockId ?? 0,
          courseTargetId: courseData.courseTargetId ?? 0,
          courseSubjectId: courseData.courseSubjectId ?? 0,
          courseRequirementId: courseData.courseRequirementId ?? 0,
          courseEqfLevelId: courseData.courseEqfLevelId ?? 0,
          courseTypeId: courseData.courseTypeId ?? 0,
        });
        // Rozbalit všechny moduly
        setExpandedOutlineItems(new Set((courseData.modules || []).map((_, i) => i)));
      } catch (err) {
        console.error('Failed to load course:', err);
        setError('Nepodařilo se načíst kurz');
      } finally {
        setLoading(false);
      }
    }
    loadCourse();
  }, [courseId]);

  useEffect(() => {
    async function loadFiles() {
      setFilesLoading(true);
      try {
        const files = await listCourseFiles(courseId);
        setCourseFiles(files);
      } catch (err) {
        console.error('Failed to load course files:', err);
      } finally {
        setFilesLoading(false);
      }
    }
    loadFiles();
  }, [courseId]);

  const handleDownloadFile = async (file: CourseFileItem) => {
    setDownloadingFileId(file.fileId);
    try {
      await downloadCourseFile(courseId, file.fileId, file.filename);
    } catch (err) {
      console.error('Failed to download course file:', err);
      setError('Soubor se nepodařilo stáhnout');
    } finally {
      setDownloadingFileId(null);
    }
  };

  const toggleOutlineItem = (index: number) => {
    setExpandedOutlineItems(prev => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const handleBack = () => {
    goToCourseFinal(courseId);
  };

  const openModuleEdit = (module: Module) => {
    setModuleForm({
      moduleId: module.moduleId,
      title: module.title,
      perex: module.perex ?? '',
      courseId: module.courseId,
      // Chybějící KRAUU / Bloom modul zdědí z kurzu — autor je vidí a může upravit.
      categories: moduleCategoryValues(module, course, neuroPrinciples),
    });
    setModuleError('');
    setShowModuleCategoryErrors(false);
  };

  const closeModuleEdit = () => {
    if (moduleSaving) return;
    setModuleForm(null);
    setModuleError('');
    setShowModuleCategoryErrors(false);
  };

  const handleModuleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moduleForm?.moduleId) return;
    const existing = modules.find(m => m.moduleId === moduleForm.moduleId);
    if (!existing) {
      setModuleError('Modul se nepodařilo najít. Obnovte stránku a zkuste to znovu.');
      return;
    }
    if (!moduleForm.title.trim()) {
      setModuleError('Zadejte název modulu.');
      return;
    }
    // Backend chce u modulu alespoň jeden princip, KRAUU i Bloom —
    // chybějící položky zvýrazníme přímo ve formuláři.
    const categoryError = validateModuleCategories(moduleForm.categories);
    if (categoryError) {
      setShowModuleCategoryErrors(true);
      setModuleError(categoryError);
      return;
    }

    setModuleSaving(true);
    setModuleError('');
    try {
      const updated = await updateModule(
        moduleForm.moduleId,
        moduleToUpdate(existing, moduleForm.categories, {
          title: moduleForm.title.trim(),
          perex: moduleForm.perex.trim(),
        }),
      );
      // PUT vrací modul bez bloků — ty si necháme z načteného kurzu (náhled je potřebuje)
      setModules(prev => prev.map(m => (
        m.moduleId === updated.moduleId
          ? { ...m, ...updated, learnBlocks: m.learnBlocks }
          : m
      )));
      setModuleForm(null);
      setShowModuleCategoryErrors(false);
    } catch (err) {
      setModuleError(
        (await readApiErrorDetail(err))
          ?? (err instanceof Error && err.message ? err.message : 'Nepodařilo se uložit modul'),
      );
    } finally {
      setModuleSaving(false);
    }
  };

  // Přepnutí mezi kroky tvorby přes kartu „Tvorba kurzu"
  const handleStepNavigate = async (step: CourseStep) => {
    if (step === 'summary') return;
    try {
      await saveCourseChanges();
    } catch (err) {
      await reportSaveError(err);
      return;
    }
    goToStep(step);
  };

  const [savingOnly, setSavingOnly] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);

  const crossRule = crossSubjectsRule(blocks, editedCatalog.courseBlockId);
  const subjectEnabled = subjectAllowed(blocks, editedCatalog.courseBlockId);

  const saveCourseChanges = async () => {
    if (!course) return;
    const categoryError = validateCourseCategories(editedCategories, crossRule);
    if (categoryError) {
      setActiveTab('general');
      throw new Error(categoryError);
    }
    setSaveError('');
    await updateCourse(courseId, courseToUpdate(course, {
      title: editedTitle,
      description: editedDescription,
      // 0 = „Neurčeno", null hodnotu na backendu vymaže
      courseBlockId: editedCatalog.courseBlockId || null,
      courseTargetId: editedCatalog.courseTargetId || null,
      courseSubjectId: subjectEnabled ? editedCatalog.courseSubjectId || null : null,
      courseRequirementId: editedCatalog.courseRequirementId || null,
      courseEqfLevelId: editedCatalog.courseEqfLevelId,
      courseTypeId: editedCatalog.courseTypeId,
      ...editedCategories,
      crossSubjectIds: editedCategories.crossSubjectIds,
    }));
  };

  const reportSaveError = async (err: unknown) => {
    console.error('Failed to save course:', err);
    setSaveError(
      (await readApiErrorDetail(err))
        ?? (err instanceof Error && err.message ? err.message : 'Nepodařilo se uložit kurz'),
    );
  };

  const handleSave = async () => {
    if (savingOnly) return;
    setSavingOnly(true);
    try {
      await saveCourseChanges();
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 2000);
    } catch (err) {
      await reportSaveError(err);
    } finally {
      setSavingOnly(false);
    }
  };

  const handleFinish = async () => {
    if (!course) return;

    setSaving(true);
    try {
      await saveCourseChanges();
      goToCourses();
    } catch (err) {
      await reportSaveError(err);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingState />;
  }

  if (error || !course) {
    return <ErrorState message={error || 'Kurz nenalezen'} />;
  }

  const totalTests = testCount();
  // Pretest i závěrečný test mají vlastní krok
  const stepTests = (courseAssessments ?? []).filter((c) => c.assessmentTypeCode !== 'pretest' && c.context !== 'course_final').length;
  const finalTests = (courseAssessments ?? []).filter((c) => c.context === 'course_final').length;
  const stepHints = {
    content: moduleCountHint(modules.length),
    ...(courseAssessments && {
      tests: `${stepTests} ${czechPlural(stepTests, 'test', 'testy', 'testů')} celkem`,
      final: finalTestHint(finalTests),
    }),
  };

  // Náhled pro studenta — rozpracovaný název, popis a zařazení kurzu
  const previewCourse = {
    title: editedTitle,
    description: editedDescription,
    krauuCompetences: krauuCompetences.filter((k) => editedCategories.krauuCompetenceIds.includes(k.krauuId)),
    bloomLevels: bloomLevels.filter((b) => editedCategories.bloomLevelIds.includes(b.bloomId)),
    crossSubjects: crossSubjects.filter((c) => editedCategories.crossSubjectIds.includes(c.crossId)),
    imageUrl: course?.imageUrl,
    courseBlock: blocks.find((b) => b.blockId === editedCatalog.courseBlockId) ?? null,
    difficulty: course?.difficulty,
    durationMinutes: course?.durationMinutes,
  };

  // Osnova kurzu — nahrazena kartou „Tvorba kurzu“ (viz zakomentované použití v JSX).
  // const outlinePanelInner = (
  //   <>
  //     <div className="p-4 border-b border-border flex items-center justify-between shrink-0">
  //       <h2 className="font-semibold text-foreground">Osnova kurzu</h2>
  //       <Button
  //         variant="plain"
  //         className={cn(BTN_KEEP_BOX, "lg:hidden p-1 hover:bg-muted rounded")}
  //         onClick={() => setMobileOutlineOpen(false)}
  //         aria-label="Zavřít osnovu"
  //       >
  //         <X size={16} className="text-muted-foreground" />
  //       </Button>
  //     </div>
  //     <div className="flex-1 overflow-y-auto">
  //       {modules.map((module, index) => (
  //         <div key={module.moduleId} className="border-b border-border last:border-b-0">
  //           <div
  //             className="flex items-center gap-2 px-4 py-3 cursor-pointer hover:bg-muted/50 border-l-4 border-l-transparent"
  //             onClick={() => toggleOutlineItem(index)}
  //           >
  //             {expandedOutlineItems.has(index) ? (
  //               <ChevronDown size={16} className="text-muted-foreground" />
  //             ) : (
  //               <ChevronUp size={16} className="text-muted-foreground" />
  //             )}
  //             <span className="text-sm text-foreground font-medium truncate">{module.title}</span>
  //           </div>
  //           {expandedOutlineItems.has(index) && (
  //             <div className="pb-2 pl-10 pr-4">
  //               <span className="text-xs text-muted-foreground">
  //                 {module.practiceQuestions?.length || 0} {czechPlural(module.practiceQuestions?.length || 0, 'otázka', 'otázky', 'otázek')}
  //               </span>
  //             </div>
  //           )}
  //         </div>
  //       ))}
  //
  //       {modules.length === 0 && (
  //         <div className="p-4 text-center text-muted-foreground text-sm">
  //           Žádné moduly
  //         </div>
  //       )}
  //     </div>
  //   </>
  // );

  return (
    <div className="flex-1 flex flex-col h-full bg-muted">
      <CoursePageHeader
        breadcrumb={`Kurzy / ${course.title} / Souhrn kurzu`}
        title="Souhrn kurzu"
        stepLabel={courseStepLabel('summary')}
        preview={{ active: previewOpen, onToggle: () => setPreviewOpen((open) => !open) }}
        showFullscreenToggle
        onSave={handleSave}
        saving={savingOnly}
        saved={savedFeedback}
        showButtons={true}
        onMenuClick={() => setMobileOutlineOpen(true)}
        onCommentsClick={showCommentsPanel ? () => setCommentsOpen((open) => !open) : undefined}
        commentsCount={showCommentsPanel ? feedbacks.filter((fb) => !fb.isResolved).length : undefined}
        commentsOpen={commentsOpen}
        headerRef={reviewHeaderRef}
      />

      {showCommentsPanel && (
        <AuthorCommentsDrawer
          open={commentsOpen}
          onOpenChange={setCommentsOpen}
          anchorRef={reviewHeaderRef}
          subtitle="Všechny komentáře kurzu"
          feedbacks={feedbacks}
          allFeedbacks={feedbacks}
          emptyText="Kurz nemá žádné komentáře."
          contextLabel={(fb) => reviewFeedbackLabel(fb, { withModule: true })}
          onReply={replyToReviewFeedback}
          onToggleResolve={toggleReviewFeedback}
        />
      )}
      {/* Lišta „Fáze tvorby“ je nahrazená kartou „Tvorba kurzu“ */}
      {/* <CourseStepNav current="summary" onNavigate={handleStepNavigate} /> */}
      {previewOpen ? (
        <StudentPreview
          course={previewCourse}
          courseId={courseId}
          modules={modules}
          start={{ screen: 'catalog' }}
          onExit={() => setPreviewOpen(false)}
        />
      ) : (
      <>
      <CourseCreationTabs activeTab={activeTab} onChange={setActiveTab} />

      <div className="flex-1 flex flex-col lg:flex-row lg:overflow-hidden p-3 sm:p-4 lg:p-6 gap-3 sm:gap-4 lg:gap-6 min-h-0 view-fade-in">
        {/* Karta „Tvorba kurzu“ — nahrazuje Osnovu kurzu (ta byla vpravo) */}
        {!focusMode && (
          <CourseStepsCard current="summary" onNavigate={handleStepNavigate} hints={stepHints} />
        )}

        {/* Left Content - Summary */}
        <div className="flex-1 min-h-[400px] lg:min-h-0 bg-card rounded-lg shadow-sm overflow-hidden flex flex-col border border-border">
          <div className="p-4 border-b border-border">
            <h2 className="font-semibold text-foreground">Přehled kurzu</h2>
          </div>

          <div key={activeTab} className="flex-1 overflow-y-auto p-6 space-y-6 view-fade-in">
            {activeTab === 'general' && (
            <>
            {saveError && (
              <div className="p-3 bg-destructive/10 border border-destructive/30 rounded-md text-destructive text-sm">
                {saveError}
              </div>
            )}

            {/* Editable Course Info */}
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Název kurzu</label>
                <Input
                  type="text"
                  value={editedTitle}
                  onChange={(e) => setEditedTitle(e.target.value)}
                  className={cn("h-auto md:text-base", "w-full px-3 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-gradient-r/30 focus:border-transparent text-foreground")}
                  placeholder="Zadejte název kurzu"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Popis kurzu</label>
                <Textarea
                  value={editedDescription}
                  onChange={(e) => setEditedDescription(e.target.value)}
                  rows={3}
                  className={cn("field-sizing-fixed min-h-0 md:text-base", "w-full px-3 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-gradient-r/30 focus:border-transparent resize-none text-foreground")}
                  placeholder="Zadejte popis kurzu"
                />
              </div>

              {
                // AI obrázky jsou dočasně vypnuté
                // <CourseImageField
                //   // Ukládá se hned po vygenerování/odebrání, nezávisle na iložit
                //   courseId={courseId}
                //   imageUrl={course.imageUrl}
                //   onChange={(imageUrl) => setCourse((prev) => (prev ? { ...prev, imageUrl } : prev))}
                //   labelClassName="block text-sm font-medium text-foreground mb-1"
                //   // Stejné stavy jako úpravy kurzu na backendu (koncept / vygenerovaný / editovaný)
                //   locked={!([Status.Draft, Status.Generated, Status.Edited] as Status[]).includes(course.status as Status)}
                // />
              }

              {!catalogsLoading && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1">Blok</label>
                    <CatalogSelect
                      value={editedCatalog.courseBlockId}
                      onValueChange={(next) => setEditedCatalog((prev) => ({ ...prev, courseBlockId: next }))}
                      options={blocks.map((b) => ({ value: b.blockId, label: b.name }))}
                      emptyLabel="Neurčeno"
                      aria-label="Blok"
                      className={CATALOG_TRIGGER_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1">Cílová skupina</label>
                    <CatalogSelect
                      value={editedCatalog.courseTargetId}
                      onValueChange={(next) => setEditedCatalog((prev) => ({ ...prev, courseTargetId: next }))}
                      options={targets.map((t) => ({ value: t.targetId, label: t.name }))}
                      emptyLabel="Neurčeno"
                      aria-label="Cílová skupina"
                      className={CATALOG_TRIGGER_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1">Předmět</label>
                    <CatalogSelect
                      value={subjectEnabled ? editedCatalog.courseSubjectId : 0}
                      onValueChange={(next) => setEditedCatalog((prev) => ({ ...prev, courseSubjectId: next }))}
                      disabled={!subjectEnabled}
                      options={subjects.map((s) => ({ value: s.subjectId, label: s.name }))}
                      emptyLabel="Neurčeno"
                      aria-label="Předmět"
                      className={CATALOG_TRIGGER_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1">EQF úroveň *</label>
                    <CatalogSelect
                      value={editedCatalog.courseEqfLevelId}
                      onValueChange={(next) => setEditedCatalog((prev) => ({ ...prev, courseEqfLevelId: next }))}
                      options={eqfLevels.map((l) => ({ value: l.eqfLevelId, label: `${l.code} – ${l.name}` }))}
                      aria-label="EQF úroveň"
                      className={CATALOG_TRIGGER_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1">Typ kurzu *</label>
                    <CatalogSelect
                      value={editedCatalog.courseTypeId}
                      onValueChange={(next) => setEditedCatalog((prev) => ({ ...prev, courseTypeId: next }))}
                      options={types.map((t) => ({ value: t.typeId, label: t.name }))}
                      aria-label="Typ kurzu"
                      className={CATALOG_TRIGGER_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1">Povinnost kurzu</label>
                    <CatalogSelect
                      value={editedCatalog.courseRequirementId}
                      onValueChange={(next) => setEditedCatalog((prev) => ({ ...prev, courseRequirementId: next }))}
                      options={requirements.map((r) => ({ value: r.requirementId, label: r.name }))}
                      emptyLabel="Neurčeno"
                      aria-label="Povinnost kurzu"
                      className={CATALOG_TRIGGER_CLASS}
                    />
                  </div>
                </div>
              )}

              {!catalogsLoading && (
                <CourseCategoryFields
                  values={editedCategories}
                  onChange={setEditedCategories}
                  krauuCompetences={krauuCompetences}
                  bloomLevels={bloomLevels}
                  crossSubjects={crossSubjects}
                  crossRule={crossRule}
                  // Starší kurzy tyto kategorie nemají — rovnou ukážeme, co je třeba doplnit.
                  showErrors
                  labelClassName="block text-sm font-medium text-foreground mb-1"
                  triggerClassName="w-full px-3 py-2 border border-border rounded-lg text-sm text-foreground bg-card data-[size=default]:h-auto"
                />
              )}
            </div>

            {/* Statistics - compact inline */}
            <div className="text-sm text-muted-foreground">
              {modules.length} {czechPlural(modules.length, 'modul', 'moduly', 'modulů')}
              {courseAssessments && ` • ${totalTests} ${czechPlural(totalTests, 'test', 'testy', 'testů')}`}
            </div>

            {/* Modules List */}
            <div className="border border-border rounded-lg overflow-hidden">
              <div className="p-3 bg-muted/50 border-b border-border">
                <h4 className="font-medium text-foreground text-sm">Přehled modulů</h4>
              </div>
              <div className="divide-y divide-border">
                {modules.map((module, index) => (
                  <div key={module.moduleId} className="p-3 flex items-start gap-3">
                    <div className="shrink-0 size-6 bg-muted rounded-full flex items-center justify-center">
                      <span className="text-xs font-medium text-foreground">{index + 1}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{module.title}</p>
                      {courseAssessments && (
                        <p className="text-xs text-muted-foreground">
                          {testCount(module.moduleId)} {czechPlural(testCount(module.moduleId), 'test', 'testy', 'testů')}
                        </p>
                      )}
                      {module.perex && (
                        <p className="text-xs text-muted-foreground mt-1 break-words">{module.perex}</p>
                      )}
                      <ModuleCategories module={module} className="mt-2" />
                    </div>
                    <Button
                      variant="plain"
                      type="button"
                      onClick={() => openModuleEdit(module)}
                      disabled={catalogsLoading}
                      className={cn(BTN_KEEP_BOX, "shrink-0 p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-50")}
                      title="Upravit název, perex a zařazení modulu"
                      aria-label={`Upravit modul ${module.title}`}
                    >
                      <Pencil size={14} />
                    </Button>
                  </div>
                ))}
                
                {modules.length === 0 && (
                  <div className="p-6 text-center text-muted-foreground text-sm">
                    Kurz zatím nemá žádné moduly
                  </div>
                )}
              </div>
            </div>

            {/* Podkladové materiály — z čeho byl kurz vygenerován */}
            <div className="border border-border rounded-lg overflow-hidden">
              <div className="p-3 bg-muted/50 border-b border-border">
                <h4 className="font-medium text-foreground text-sm">Podkladové materiály</h4>
                <p className="text-xs text-muted-foreground mt-0.5">Soubory, ze kterých byl kurz vygenerován</p>
              </div>
              {filesLoading ? (
                <div className="p-4 text-sm text-muted-foreground">Načítám soubory...</div>
              ) : courseFiles.length === 0 ? (
                <div className="p-4 text-sm text-muted-foreground">Ke kurzu nejsou připojeny žádné podklady</div>
              ) : (
                <ul className="divide-y divide-border">
                  {courseFiles.map((file) => (
                    <li key={file.fileId} className="p-3 flex items-center gap-3">
                      <FileText className="size-4 text-muted-foreground shrink-0" />
                      <span className="flex-1 min-w-0 text-sm text-foreground truncate" title={file.filename}>
                        {file.filename}
                      </span>
                      <Button
                        variant="plain"
                        type="button"
                        onClick={() => handleDownloadFile(file)}
                        disabled={downloadingFileId === file.fileId}
                        className={cn(BTN_KEEP_BOX, "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-gradient-r/10 text-gradient-r hover:bg-gradient-r/20 text-xs font-medium transition-colors disabled:opacity-50")}
                      >
                        <Download className="size-3.5" />
                        {downloadingFileId === file.fileId ? 'Stahuji...' : 'Stáhnout'}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            </>
            )}

            {activeTab === 'rubric' && (
              <CourseRubric />
            )}

          </div>

          <PageFooterActions
            onBack={handleBack}
            onContinue={handleFinish}
            continueLabel={saving ? 'Ukládám...' : 'Dokončit'}
            backLabel="Zpět k závěrečnému testu"
            continueDisabled={saving}
          />
        </div>

        {/* Right Sidebar - Course Outline (desktop) — nahrazeno kartou „Tvorba kurzu“
        <div className="hidden lg:flex w-64 shrink-0 bg-card rounded-lg shadow-sm overflow-hidden border border-border flex-col">
          {outlinePanelInner}
        </div>
        */}

        {/* Mobile Drawer — kitový Drawer řeší overlay i stacking */}
        <Drawer open={mobileOutlineOpen} onOpenChange={setMobileOutlineOpen} swipeDirection="left">
          <DrawerContent className="lg:hidden" aria-label="Tvorba kurzu">
            <CourseStepsCard
              current="summary"
              onNavigate={handleStepNavigate}
              hints={stepHints}
              onClose={() => setMobileOutlineOpen(false)}
            />
            {/* {outlinePanelInner} — Osnova kurzu nahrazena kartou „Tvorba kurzu“ */}
          </DrawerContent>
        </Drawer>
      </div>
      </>
      )}

      {/* Úprava modulu — stejný formulář jako v přehledu kurzů */}
      {moduleForm && (
        <ModuleModal
          isOpen
          mode="edit"
          formData={moduleForm}
          courses={[course]}
          neuroPrinciples={neuroPrinciples}
          krauuCompetences={krauuCompetences}
          bloomLevels={bloomLevels}
          showCategoryErrors={showModuleCategoryErrors}
          loading={moduleSaving}
          error={moduleError}
          onClose={closeModuleEdit}
          onSubmit={handleModuleSubmit}
          onChange={setModuleForm}
        />
      )}
    </div>
  );
}

export default CourseSummaryView;
