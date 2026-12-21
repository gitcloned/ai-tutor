/**
 * Skill loader — mirrors openworker's skills/base.py pattern.
 *
 * Each skill lives in its own folder under /skills with a SKILL.md file:
 *   skills/probing/SKILL.md
 *   skills/teaching/SKILL.md
 *
 * SKILL.md frontmatter:
 *   name:   <skill name>
 *   state:  <concept state this skill handles>
 *   tools:  <comma-separated tool names>
 *
 * Template variables in the body:
 *   {{concept.title}}   {{probingTree}}   {{plan}}   {{current_question}}   {{memories}}
 */

import {activeStep,tutorContent} from './learning/stepPresentation.js';
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import type { ConceptState } from './types.js';
import { CS } from './types.js';
import type { AgentContext } from './context.js';

export interface Skill {
  name:   string;
  state:  ConceptState;
  tools:  string[];
  prompt: (ctx: AgentContext) => string;
}

export class SkillLoader {
  private skills = new Map<ConceptState, Skill>();

  constructor(dir: string) {
    this.load(dir);
    // assessing is mid-flow probing — reuse the not_assessed skill
    const probing = this.skills.get(CS.NOT_ASSESSED);
    if (probing) this.skills.set(CS.ASSESSING, probing);
  }

  get(state: ConceptState): Skill {
    const skill = this.skills.get(state);
    if (!skill) throw new Error(`No skill registered for state: ${state}`);
    return skill;
  }

  private load(dir: string) {
    for (const folder of readdirSync(dir, { withFileTypes: true })) {
      if (!folder.isDirectory()) continue;
      const skillFile = join(dir, folder.name, 'SKILL.md');
      try {
        const skill = parse(readFileSync(skillFile, 'utf8'));
        this.skills.set(skill.state, skill);
      } catch {
        // skip folders without SKILL.md
      }
    }
  }
}

function parse(raw: string): Skill {
  const match = raw.match(/^---\n([\s\S]+?)\n---\n([\s\S]*)$/);
  if (!match) throw new Error('SKILL.md missing frontmatter');

  const meta  = parseFrontmatter(match[1]);
  const body  = match[2].trim();

  return {
    name:   meta['name'] ?? 'unnamed',
    state:  meta['state'] as ConceptState,
    tools:  (meta['tools'] ?? '').split(',').map(s => s.trim()).filter(Boolean),
    prompt: (ctx) => render(body, ctx),
  };
}

function parseFrontmatter(block: string): Record<string, string> {
  return Object.fromEntries(
    block.split('\n')
      .map(line => line.split(':').map(s => s.trim()))
      .filter(parts => parts.length >= 2)
      .map(([key, ...rest]) => [key, rest.join(':').trim()])
  );
}

function render(template: string, ctx: AgentContext): string {
  const current=activeStep(ctx);
  const planLines = ctx.plan.map(s => `[${s.status}] ${s.id}. ${JSON.stringify(tutorContent(ctx,s,false,current))}`).join('\n');
  const currentQuestion = ctx.practice && ctx.journeyNode.state !== CS.NOT_ASSESSED && ctx.journeyNode.state !== CS.ASSESSING
    ? JSON.stringify(ctx.practice.isDone
      ? { done: true, total: ctx.practice.total, results: ctx.practice.progress }
      : { done: false, index: ctx.practice.progress.length + 1, total: ctx.practice.total, question: ctx.practice.currentQuestion })
    : 'No current question. Use get_next_question when the plan calls for question practice.';
  const memLines  = ctx.memories.length > 0
    ? ctx.memories.map(m => `- [${m.type}] ${m.content}`).join('\n')
    : 'None yet.';

  const prereqContext = ctx.journeyNode.cameFrom
    ? `> **Context:** You are covering this concept as a prerequisite. The student was working on another concept (id: \`${ctx.journeyNode.cameFrom}\`) and could not proceed without understanding this one first. Once the student has a solid grasp of this concept, complete the lesson steps with \`update_step\`, including its final memory step. Returning to the origin and following its authored continuation are automatic; do not merely announce the return.\n`
    : '';

  return template
    .replace('{{concept.title}}',  ctx.concept.title)
    .replace('{{probingTree}}',    JSON.stringify(ctx.concept.probingTree ?? {}, null, 2))
    .replace('{{plan}}',           ()=>planLines)
    .replace('{{current_question}}', currentQuestion)
    .replace('{{memories}}',       memLines)
    .replace('{{prereq_context}}', prereqContext);
}
