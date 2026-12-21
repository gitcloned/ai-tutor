import {questionRefs,questionSources} from '../../../cms/lesson-questions.mjs';
import { presets, type Preset } from '../../../diagrams/linear/config.mjs';
import { existsSync, readFileSync } from 'fs';
import { join, dirname }            from 'path';
import { fileURLToPath }            from 'url';
import type { PlanStep, PlanStepType } from '../types.js';

const __dir = dirname(fileURLToPath(import.meta.url));

const CONTENT_ROOT = process.env['CMS_CONTENT_DIR']
  ?? join(__dir, '../../../cms/content');

// ── File detection ─────────────────────────────────────────────────────────────

export function probePlanPath(conceptId: string): string {
  return join(CONTENT_ROOT, conceptId, 'probe.md');
}

export function hasProbePlan(conceptId: string): boolean {
  return existsSync(probePlanPath(conceptId));
}

export function loadProbePlan(conceptId: string): MarkdownPlan {
  const md = readFileSync(probePlanPath(conceptId), 'utf8');
  return buildPlanFromMarkdown(md,questionRefs(md).size?loadStateQuestionsFromJson(conceptId,'assessing'):undefined);
}

export function teachPlanPath(conceptId: string): string {
  return join(CONTENT_ROOT, conceptId, 'teach.md');
}

export function hasTeachPlan(conceptId: string): boolean {
  return existsSync(teachPlanPath(conceptId));
}

export function loadTeachPlan(conceptId: string): MarkdownPlan {
  const md = readFileSync(teachPlanPath(conceptId), 'utf8');
  return buildPlanFromMarkdown(md,questionRefs(md).size?loadStateQuestionsFromJson(conceptId,'learning'):undefined);
}

export function masteryPlanPath(conceptId: string): string {
  return join(CONTENT_ROOT, conceptId, 'mastery.md');
}

export function hasMasteryPlan(conceptId: string): boolean {
  return existsSync(masteryPlanPath(conceptId));
}

export function loadMasteryPlan(conceptId: string): MarkdownPlan {
  const md = readFileSync(masteryPlanPath(conceptId), 'utf8');
  return buildPlanFromMarkdown(md);
}

// ── Practice questions from JSON ────────────────────────────────────────────

export function stateQuestionsJsonPath(conceptId: string, state: string): string {
  return join(CONTENT_ROOT, conceptId, 'questions', `${state}.json`);
}

export function hasStateQuestionsJson(conceptId: string, state: string): boolean {
  return existsSync(stateQuestionsJsonPath(conceptId, state));
}

export function loadStateQuestionsFromJson(conceptId: string, state: string): import('../types.js').Question[] {
  const raw = readFileSync(stateQuestionsJsonPath(conceptId, state), 'utf8');
  return JSON.parse(raw) as import('../types.js').Question[];
}

// ── Parser ────────────────────────────────────────────────────────────────────

interface RawStep {
  id:         string;
  type:       PlanStepType;
  content:    Record<string, unknown>;
  ifCorrect:  string | null;
  ifWrong:    string | null;
}

export interface MarkdownPlan {
  diagrams?: Preset[];
  steps:  PlanStep[];
  models: string[];  // model IDs declared via "# Models: a, b" in the preamble
}

// Header pattern: ## N or ## Step N (optional name); supports alpha-numeric and hyphenated IDs like 2a, 6b, 7b-ok, 7b-learn
const HEADER_RE = /^## (?:Step )?([\w][\w-]*)(?:\s+\(([^)]+)\))?\s*$/gm;
const HEADER_SPLIT_RE = /^## (?:Step )?[\w][\w-]*(?:\s+\([^)]+\))?\s*$/m;
const MODELS_RE  = /^#\s+Models:\s*(.+)$/im;

export function buildPlanFromMarkdown(markdown: string, questions?: import('../types.js').Question[]): MarkdownPlan {
  const {refs,banks}=questionSources(markdown);
  const headers = [...markdown.matchAll(HEADER_RE)];
  if (!headers.length) return { steps: [], models: [] };

  const parts = markdown.split(HEADER_SPLIT_RE);
  // parts[0] is preamble — parse model declarations from it
  const preamble = parts[0] ?? '';
  const modelsMatch = MODELS_RE.exec(preamble);
  const models = modelsMatch
    ? modelsMatch[1].split(',').map(m => m.trim()).filter(Boolean)
    : [];

  // parts[1..] are step bodies
  const raw: RawStep[] = headers.map((h, i) =>
    parseStep(h[1], h[2]?.trim() ?? null, refs.has(h[1])||banks.has(h[1])
      ? parts[i+1].trimStart().replace(/^questions?:[^\n]*/i,'') : parts[i+1]??''),
  );

  // Auto-append store_memory with a fixed ID. State advancement is automatic —
  // when the plan exhausts (no next step), update_step calls transitionState().
  raw.push(
    { id: '__store', type: 'store_memory', content: { instruction: 'Store what you learned about this student' }, ifCorrect: null, ifWrong: null },
  );

  // Authored steps: ifCorrect/ifWrong stay null — LLM navigates via nextStep.
  // store_memory has null pointers so after it the plan exhausts → auto-advance.
  const steps: PlanStep[] = raw.map((r, idx) => ({
    id:        r.id,
    type:      r.type,
    content:   r.content,
    status:    idx === 0 ? 'in_progress' : 'pending',
    ifCorrect: r.ifCorrect,
    ifWrong:   r.ifWrong,
  }));

  for(const step of steps){
    if(banks.has(step.id))step.content.questionBank='assessing';
    const id=refs.get(step.id);
    if(!id)continue;
    const q=questions?.find(question=>question.id===id);
    if(!q?.stem?.trim())throw Error('Step '+step.id+' needs question '+id+'.');
    step.content.questionId=id;
    step.card={id,stem:q.stem,type:q.type,choices:q.choices,multiple:q.multiple,illustration:q.illustration,idealAnswer:q.idealAnswer,stepsToSolve:q.stepsToSolve,successCriteria:q.successCriteria};
  }
  const diagrams=presets(markdown);
  return { steps, models, ...(diagrams.length?{diagrams}:{}) };
}

const KV_RE      = /^(redirect|mode|reason|play|then|state|practice):\s*(.+)$/i;

function parseStep(id: string, name: string | null, body: string): RawStep {
  const lines = body.split('\n').map(l => l.trim()).filter(Boolean);

  const kv: Record<string, string> = {};
  const prose: string[] = [];

  for (const line of lines) {
    if (line.startsWith('#')) continue;
    const m = KV_RE.exec(line);
    if (m) kv[m[1].toLowerCase()] = m[2].trim();
    else   prose.push(line);
  }

  // Video resource step — play: <url> maps to type 'resource'.
  if (kv['play']) {
    const content: Record<string, unknown> = {};
    if (name) content.name = name;
    content.resources  = [{ youtubeUrl: kv['play'], title: name ?? kv['play'] }];
    if (prose.length) content.instruction = prose.join('\n');
    return { id, type: 'resource', content, ifCorrect: null, ifWrong: null };
  }

  // Redirect to prereq — switches to another concept.
  if (kv['redirect']) {
    const content: Record<string, unknown> = {};
    if (name) content.name = name;
    content.conceptId    = kv['redirect'];
    content.conceptTitle = kv['redirect']; // title not available in md; redirect.ts uses conceptId as fallback
    // state: specifies the initial state for the prereq node (replaces mode:).
    // mode: probe → not_assessed, mode: teach → learning (backward compat).
    if (kv['state'])       content.state = kv['state'];
    else if (kv['mode'])   content.state = kv['mode'] === 'probe' ? 'not_assessed' : 'learning';
    if (kv['reason'])      content.reason     = kv['reason'];
    if (kv['then'])        content.resumeStep = kv['then'];
    if (prose.length)      content.instruction = prose.join('\n');
    return { id, type: 'redirect', content, ifCorrect: null, ifWrong: null };
  }

  // State directive — advance the current node to a specific state (no concept switch).
  if (kv['state']) {
    const content: Record<string, unknown> = {};
    if (name) content.name = name;
    content.state = kv['state'];
    return { id, type: 'redirect', content, ifCorrect: null, ifWrong: null };
  }

  // Practice step — drives the get_next_question loop.
  if (kv['practice']) {
    const content: Record<string, unknown> = {};
    if (name) content.name = name;
    if (prose.length) content.instruction = prose.join('\n');
    return { id, type: 'practice', content, ifCorrect: null, ifWrong: null };
  }

  const content: Record<string, unknown> = {};
  if (name) content.name = name;
  content.instruction = prose.join('\n');

  return { id, type: 'step', content, ifCorrect: null, ifWrong: null };
}

