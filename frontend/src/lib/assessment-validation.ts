import type { ClosedQuestionItem, PretestSettings } from '@/api';
import type { AssessmentFormatSettings } from './api-client';
import { isSocraticFormat } from './assessment-labels';

// Meze odpovídají schématům na backendu (assessments/*/schemas.py)
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;

// Meze SocraticDialogSettings (topic, first_question)
export const MAX_TOPIC_LENGTH = 200;
export const MAX_FIRST_QUESTION_LENGTH = 500;

export function emptyClosedQuestion(optionCount = 3): ClosedQuestionItem {
  return { question: '', options: Array.from({ length: optionCount }, () => ''), correctIndex: 0 };
}

/** Pevná struktura pretestu: 2 uzavřené otázky + 1 otevřená. */
export function emptyPretest(): PretestSettings {
  return {
    closed: [emptyClosedQuestion(), emptyClosedQuestion()],
    open: { question: '', exampleAnswer: '', keywords: [] },
  };
}

function closedQuestionErrors(q: ClosedQuestionItem, label: string): string[] {
  const errors: string[] = [];
  if (!q.question.trim()) errors.push(`${label}: chybí zadání`);
  if (q.options.length < MIN_OPTIONS || q.options.length > MAX_OPTIONS) {
    errors.push(`${label}: potřebuje ${MIN_OPTIONS}–${MAX_OPTIONS} možnosti`);
  }
  if (q.options.some((o) => !o.trim())) {
    errors.push(`${label}: vyplňte všechny možnosti`);
  } else if (new Set(q.options.map((o) => o.trim())).size !== q.options.length) {
    // Student odpovídá textem možnosti — stejné texty by nešly rozlišit
    errors.push(`${label}: možnosti se opakují`);
  }
  if (q.correctIndex < 0 || q.correctIndex >= q.options.length) {
    errors.push(`${label}: označte správnou odpověď`);
  }
  return errors;
}

/** Chyby, kvůli kterým backend obsah pretestu odmítne (prázdné = jde uložit). */
export function pretestErrors(p: PretestSettings): string[] {
  const errors = p.closed.flatMap((q, i) => closedQuestionErrors(q, `Uzavřená otázka ${i + 1}`));
  if (!p.open.question.trim()) errors.push('Otevřená otázka: chybí zadání');
  if (!p.open.exampleAnswer.trim()) errors.push('Otevřená otázka: chybí vzorová odpověď');
  const keywords = p.open.keywords.map((k) => k.trim()).filter(Boolean);
  if (keywords.length === 0) errors.push('Otevřená otázka: přidejte aspoň jeden klíčový bod');
  else if (new Set(keywords).size !== keywords.length) errors.push('Otevřená otázka: klíčové body se opakují');
  return errors;
}

const isWholeInRange = (v: number | undefined, min: number, max = Infinity): v is number =>
  v !== undefined && Number.isInteger(v) && v >= min && v <= max;

// Elo bounds podle SocraticDialogAISettings (backend schema)
function socraticEloErrors(s: AssessmentFormatSettings): string[] {
  const errors: string[] = [];
  const { startElo, minElo, maxElo, passElo } = s;
  if (!isWholeInRange(startElo, 500, 3000)) errors.push('Počáteční elo musí být 500–3000');
  if (!isWholeInRange(minElo, 500, 3000)) errors.push('Nejnižší elo musí být 500–3000');
  if (!isWholeInRange(maxElo, 1000, 3000)) errors.push('Nejvyšší elo musí být 1000–3000');
  if (!isWholeInRange(passElo, 500, 3000)) errors.push('Elo ke splnění musí být 500–3000');
  if (!isWholeInRange(s.maxStep, 1, 100)) errors.push('Změna elo za kolo musí být 1–100');
  if (minElo === undefined || maxElo === undefined) return errors;
  if (minElo >= maxElo) {
    errors.push('Nejnižší elo musí být menší než nejvyšší');
    return errors;
  }
  if (startElo !== undefined && (startElo < minElo || startElo > maxElo)) {
    errors.push('Počáteční elo musí být mezi nejnižším a nejvyšším');
  }
  if (passElo !== undefined && (passElo < minElo || passElo > maxElo)) {
    errors.push('Elo ke splnění musí být mezi nejnižším a nejvyšším');
  }
  return errors;
}

// Min. počet kol ze start elo na pass elo; null = neplatné elo
export function socraticTurnsToPass(s: AssessmentFormatSettings): number | null {
  const { startElo, passElo, maxStep } = s;
  if (socraticEloErrors(s).length > 0 || startElo === undefined || passElo === undefined || maxStep === undefined) {
    return null;
  }
  return Math.max(0, Math.ceil((passElo - startElo) / maxStep));
}

// Nastavení, se kterým formát nejde splnit ani samými nejlepšími odpověďmi
export function unpassableErrors(code: string, s: AssessmentFormatSettings): string[] {
  if (!isSocraticFormat(code)) return [];
  const turnsToPass = socraticTurnsToPass(s);
  if (turnsToPass === null) return [];
  if (turnsToPass > 10) {
    return ['S tímto elo nejde dialog splnit ani za 10 kol — zvyšte max. změnu elo za kolo nebo snižte elo ke splnění'];
  }
  if (isWholeInRange(s.maxTurns, 2, 10) && s.maxTurns < turnsToPass) {
    return [`Největší počet kol musí být aspoň ${turnsToPass}, jinak dialog nejde splnit`];
  }
  return [];
}

/**
 * Chyby nastavení formátu, kvůli kterým ho backend odmítne. Prázdné pole je taky cyhba
 */
export function formatSettingsErrors(code: string, s: AssessmentFormatSettings): string[] {
  const errors: string[] = [];
  if (code === 'closed_questions') {
    (s.questions ?? []).forEach((q, i) => errors.push(...closedQuestionErrors(q, `Otázka ${i + 1}`)));
  }
  if (code === 'closed_questions_ai' && !isWholeInRange(s.questionCount, 1, 20)) {
    errors.push('Počet otázek musí být 1–20');
  }
  if (code === 'socratic_dialog') {
    if ((s.topic ?? '').trim().length > MAX_TOPIC_LENGTH) errors.push(`Téma může mít nejvýš ${MAX_TOPIC_LENGTH} znaků`);
    if ((s.firstQuestion ?? '').trim().length > MAX_FIRST_QUESTION_LENGTH) {
      errors.push(`První otázka může mít nejvýš ${MAX_FIRST_QUESTION_LENGTH} znaků`);
    }
  }
  if (isSocraticFormat(code)) {
    const min = s.minTurns;
    const max = s.maxTurns;
    if (!isWholeInRange(min, 1, 10)) errors.push('Nejmenší počet kol musí být 1–10');
    if (!isWholeInRange(max, 2, 10)) errors.push('Největší počet kol musí být 2–10');
    errors.push(...unpassableErrors(code, s));
    if (min !== undefined && max !== undefined && min > max) errors.push('Nejmenší počet kol nesmí být větší než největší');
    errors.push(...socraticEloErrors(s));
  } else {
    if (!isWholeInRange(s.maxAttempts, 1)) errors.push('Počet pokusů musí být aspoň 1');
    if (!(s.passThreshold !== undefined && s.passThreshold >= 0 && s.passThreshold <= 1)) {
      errors.push('Potřebné skóre musí být 0–100 %');
    }
  }
  return errors;
}

/** Chyby, se kterými nejde krok Testy dokončit — navíc proti uložení. */
export function formatFinishErrors(code: string, s: AssessmentFormatSettings): string[] {
  const errors = formatSettingsErrors(code, s);
  if (code === 'closed_questions' && (s.questions ?? []).length === 0) {
    errors.push('Přidejte aspoň jednu otázku');
  }
  if (code === 'socratic_dialog') {
    if (!(s.topic ?? '').trim()) errors.push('Chybí téma rozhovoru');
    if (!(s.firstQuestion ?? '').trim()) errors.push('Chybí první otázka');
  }
  return errors;
}

const trimClosed = (q: ClosedQuestionItem): ClosedQuestionItem => ({
  ...q,
  question: q.question.trim(),
  options: q.options.map((o) => o.trim()),
});

/** Ořízne texty před odesláním — backend porovnává možnosti doslova. */
export function normalizePretest(p: PretestSettings): PretestSettings {
  return {
    closed: p.closed.map(trimClosed),
    open: {
      question: p.open.question.trim(),
      exampleAnswer: p.open.exampleAnswer.trim(),
      keywords: p.open.keywords.map((k) => k.trim()).filter(Boolean),
    },
  };
}

export function normalizeFormatSettings(s: AssessmentFormatSettings): AssessmentFormatSettings {
  const next = { ...s };
  if (s.questions) next.questions = s.questions.map(trimClosed);
  if (s.topic !== undefined) next.topic = s.topic.trim();
  if (s.firstQuestion !== undefined) next.firstQuestion = s.firstQuestion.trim();
  return next;
}
