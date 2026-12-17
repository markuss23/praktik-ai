'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { BookOpen, GraduationCap, Sparkles } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { getMyEnrollments, type MyEnrollmentExtended } from '@/lib/api-client';
import { CourseCatalog } from '@/components/courses';
import { CourseCardSkeleton } from '@/components/ui';
import { ContinueHeroCard } from './ContinueHeroCard';
import { ActivityHeatmap } from '@/components/profile/ActivityHeatmap';
import { QuickStats } from './QuickStats';
import { RecommendedCourses } from './RecommendedCourses';

function HeroSkeleton() {
  return <div className="rounded-2xl bg-muted animate-pulse h-[260px]" />;
}

function GridSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
      {Array.from({ length: 3 }, (_, i) => (
        <CourseCardSkeleton key={i} />
      ))}
    </div>
  );
}

function LoginPrompt() {
  return (
    <div className="max-w-xl mx-auto bg-card rounded-xl border border-border shadow-sm p-8 sm:p-10 text-center">
      <div className="inline-flex items-center justify-center size-14 rounded-full bg-gradient-r/10 text-gradient-r mb-4">
        <GraduationCap size={28} />
      </div>
      <h2 className="text-xl sm:text-2xl font-semibold text-foreground mb-2">Nejprve se přihlaste</h2>
      <p className="text-muted-foreground mb-6">
        Pro zobrazení vašich zapsaných kurzů je potřeba být přihlášen.
      </p>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="max-w-xl mx-auto bg-card rounded-xl border border-border shadow-sm p-8 sm:p-10 text-center">
      <div className="inline-flex items-center justify-center size-14 rounded-full bg-success/10 text-success mb-4">
        <Sparkles size={28} />
      </div>
      <h2 className="text-xl sm:text-2xl font-semibold text-foreground mb-2">
        Zatím nejste zapsán/a do žádného kurzu
      </h2>
      <p className="text-muted-foreground mb-6">Prohlédněte si nabídku kurzů a začněte se učit.</p>
      <Link
        href="/courses"
        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-primary-foreground rounded-md shadow-sm transition-colors"
        style={{ backgroundColor: 'var(--primary)' }}
      >
        <BookOpen size={16} strokeWidth={2} />
        Procházet kurzy
      </Link>
    </div>
  );
}

export default function MojeKurzyPage() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [enrollments, setEnrollments] = useState<MyEnrollmentExtended[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(false);
    getMyEnrollments()
      .then((data) => setEnrollments(data))
      .catch((err) => {
        console.error('Failed to load enrollments:', err);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, [authLoading, isAuthenticated]);

  // Server vrací zápisy seřazené dle skutečné aktivity (last_activity_at),
  // takže resume kurz = první neunfinishovaný v seznamu.
  const resume = useMemo(
    () => enrollments.find((e) => !e.completedAt) ?? null,
    [enrollments],
  );

  const isInitialLoading = authLoading || (isAuthenticated && loading);

  return (
    <div
      className="py-8 sm:py-12 lg:py-14"
      style={{ backgroundColor: 'var(--muted)', minHeight: 'calc(100vh - 80px)' }}
    >
      <div className="mx-auto px-4 sm:px-6 lg:px-[100px]" style={{ maxWidth: '1440px', width: '100%' }}>
        <div className="mb-6 sm:mb-8">
          <p className="text-sm text-muted-foreground">Home / Moje kurzy</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground mt-2">Moje kurzy</h1>
          <p className="text-sm text-muted-foreground mt-1">Váš učební prostor — pokračujte tam, kde jste skončili.</p>
        </div>

        {isInitialLoading ? (
          <div className="space-y-6">
            <HeroSkeleton />
            <GridSkeleton />
          </div>
        ) : !isAuthenticated ? (
          <LoginPrompt />
        ) : error ? (
          <div className="max-w-xl mx-auto bg-destructive/10 border border-destructive/30 rounded-lg p-6 text-center">
            <p className="text-destructive font-medium">Nepodařilo se načíst vaše kurzy.</p>
            <p className="text-sm text-destructive mt-1">Zkuste obnovit stránku.</p>
          </div>
        ) : enrollments.length === 0 ? (
          <>
            <EmptyState />
            <RecommendedCourses />
          </>
        ) : (
          <div className="space-y-8">
            {resume && <ContinueHeroCard enrollment={resume} />}

            <QuickStats enrollments={enrollments} />

            {/* Stejný katalog jako na úvodní stránce, jen nad zápisy uživatele. */}
            <CourseCatalog
              scope="enrolled"
              title="Všechny moje kurzy"
              enrollments={enrollments}
              className="pt-2"
            />

            <ActivityHeatmap />

            <RecommendedCourses />
          </div>
        )}
      </div>
    </div>
  );
}
