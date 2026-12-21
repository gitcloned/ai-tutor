# Diagrams

Shared diagram renderers and a standalone playground. From `prodigy/`:

```sh
pnpm --dir diagrams install
pnpm --dir diagrams dev
```

Open http://127.0.0.1:32003. Select a diagram, edit its parameters, apply them, and try its actions. Switch Configuration to **Syntax** to paste or edit a lesson block, then click **Run syntax** (Ctrl/⌘ + Enter). Running replaces the current preview; invalid input keeps the last working preview. Parameter Apply and action buttons update the syntax, while running syntax updates the parameter fields. One block for the selected diagram is supported at a time. Inspect lesson syntax, state and emitted events in the inspector. State survives switching diagrams within the page; Reset starts over. Reload starts a fresh playground.

For production: `pnpm --dir diagrams build`, then `pnpm --dir diagrams start` (port 32003, or `PORT`). CMS admin uses port 32004.

## Structure

```text
diagrams/
  App.tsx, styles.css       Generic playground UI
  types.ts                 Diagram definition and renderer contract
  registry.ts              Discovers library/*/index.ts automatically
  library/
    function-graph/         JSXGraph renderer, logic, styles, definition, manifest
    unit-cubes/             Cube renderer, geometry, actions, definition, manifest
    svg/                    SVG renderer, sanitizer and definition
  resources.mjs            Existing model catalog and manifest URLs
  server.mjs               Production site and resource server
  test/                    Resource compatibility tests
  docs/                    Supporting documents
```

## Add a diagram

See [the authoring guide](GUIDE.md) for syntax, attributes, actions, events, reference metadata and canvas integration.

Create `library/<name>/index.ts` exporting a `DiagramDefinition` (see `types.ts`) and its renderer. Define parameters, defaults, examples, validation, initial state, actions, events, lesson syntax and its parser (parseSyntax) in that folder. The playground discovers it without changes to App.tsx. Renderers receive config/state and callbacks; they must not import the canvas or tldraw.

Add a `manifest.json` if the diagram needs a public lesson resource. The catalog discovers manifests automatically. Keep its resource ID stable: the Unit cubes renderer uses the existing `cuboid-volume-01` resource ID.

Canvas adapters remain in `canvas/src/models/`. They own saved shapes, positioning, tutor playback, and student-event submission while importing these renderers. A new renderer type still needs a canvas adapter to use it in lessons; adding a playground entry alone does not register a new tutor command.

## Compatibility

- `/interactive-models/catalog.json`
- `/interactive-models/cuboid-volume-01/manifest.json`
- `/interactive-models/function-graph/manifest.json`

These URLs work in the playground server and CMS backend. `cms/packages/resources/server.mjs` is a compatibility launcher. Canvas builds copy manifests into `dist/api/models/` for deployed lessons. Existing model IDs, tutor commands and saved shape properties are unchanged.

## Optics lessons

[Optics examples and current scope](docs/optics-lessons.md) map the new diagrams to Garage lessons and show their canvas syntax.

## Checks

```sh
pnpm --dir diagrams build
pnpm --dir diagrams test
cd canvas
pnpm exec vitest run tests/model.test.ts tests/functionGraph.test.ts
PLAYWRIGHT_CHANNEL=chromium pnpm exec playwright test e2e/diagram-studio.spec.ts e2e/function-graph.spec.ts e2e/model-layout.spec.ts e2e/model-content-layout.spec.ts
```

Browser tests require the playground on 32003 and canvas on 32000. The real replay test additionally needs its replay server; it skips when that URL is not configured.

## Linear diagrams in teaching plans

Open [one equation](http://127.0.0.1:32003/diagrams/linear-equation), [a pair](http://127.0.0.1:32003/diagrams/linear-equations-pair) or [the parameter explorer](http://127.0.0.1:32003/diagrams/linear-equations-explorer). Choose an example, edit the parameters and apply. Scroll the controls to try the actions. The inspector shows the student's events. You can also run a two-line step command such as `model: @pair` followed by `/action: ask-intersection` in Syntax after applying a setup named pair. Copy the lesson syntax into a Garage plan before its first numbered step. Each named setup is specific to that plan. The [sample plan](../.claude/skills/garage-linear-diagrams/SKILL.md) shows how to call it from teaching steps.
