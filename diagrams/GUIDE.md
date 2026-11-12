# Creating a diagram

A diagram has a renderer, a definition and a reference. Keep them together in
`diagrams/library/<name>/`. Studio discovers each folder’s default export from
`index.ts`; no diagram-specific UI code is needed.

## Files

- `index.ts`: export a `DiagramDefinition` from `../../types`.
- `Renderer.tsx`: render using config, state and callbacks; no canvas/tldraw imports.
- `reference.ts`: export a `DiagramReference` from `../../reference`.
- `logic.ts` and `styles.css`: optional calculation and presentation helpers.
- `manifest.json`: optional public lesson resource, with a stable resource ID.

Use `function-graph/` as the interactive example, `unit-cubes/` for animation,
and `svg/` for static markup.

## Syntax: commands, attributes and actions

A command chooses the diagram/resource. Subsequent slash-prefixed lines configure it:

```text
model: function-graph
/equation: y = 2*x + 1
/action: ask
/targets: 0,2,3
/x-range: -5,9
/y-range: -2,10
/snap: 1
```

- **Command:** `model: function-graph`, or `model3d: cuboid-volume-01`.
  A renderer name and resource ID can differ.
- **Attribute:** an exact key such as `/equation`, followed by `:` and a value.
  Attribute values enter the parser as strings; validation produces typed config.
- **Action:** a string literal passed through `/action`, such as `ask` or
  `build-volume`. It can select a mode or run a routine.
- **Body:** some commands accept content directly, e.g. `svg: <svg>…</svg>`.
  Do not invent slash attributes for body content.

Implement `syntax(values)` to serialize and `parseSyntax(source)` to parse.
The parser returns `{values, action?}`: return an action only when Studio should
execute a routine after applying the config. Graph modes are configuration;
cube routines are executable actions.

Use `parseAttributes` from `../../syntax` for slash-attribute commands. It checks
the command, unknown keys and duplicate keys. Validate supported action literals
and numeric constraints before changing the preview. Never evaluate source as JavaScript.

Studio runs one block for the selected diagram. Run replaces the preview with
initial state. Lesson canvas updates can preserve state; document that difference.
Studio button IDs need not be valid lesson literals: graph’s `reveal` button
corresponds to `/action: plot`. Clearly label button-only and canvas-only actions.

## Renderer and state

The renderer receives `config`, `state`, `enabled`, `active`, `instanceId`,
`onState` and `onEvent`. Treat config/state as immutable and send new state through
`onState`. Keep calculation logic independent of the host.

Define `validate`, `initial`, fields, defaults, examples and action buttons.
An async `act` receives an AbortSignal, setState and emit callbacks. Check the
signal during animation; stop updates after cancellation. Return the final state
and any updated config/values. Respect reduced-motion preferences.

## Events

Events report something that happened; they are not commands.

Use a stable `type` discriminator with a JSON-serializable payload. For each event
document its exact name, firing conditions (including when it does not fire),
purpose, delivery and every payload field’s name/type/meaning, plus an example.

For example, `graph-point` reports x, y, correctness and remaining target x values.
A graph attempt uses the boolean result of `onEvent` to decide whether the host
accepted it. Hover does not submit an answer.

Studio logs callbacks. This does **not** mean the lesson tutor receives them:
the canvas adapter must explicitly forward supported events. Camera movement
and animation completion are not proof of student understanding.

The Studio’s own configuration-applied, syntax-applied and action-completed
events are local diagnostics, separate from diagram interaction events.

## Reference contract

Populate `reference` in the definition:

- `command` and optional `note`.
- `attributes`: exact name, value format, description, usage example and default.
- `actions`: exact literal/ID, behavior, example and supported host/scope.
- `events`: name, when, purpose, delivery, parameter schema and example payload.

The Reference UI reads these records directly. Keep descriptions accurate to
implementation; distinguish Studio defaults from lesson defaults. Update this
metadata whenever behavior or payloads change.

## Connecting to lessons

Studio discovery alone does not create a tutor command. A new renderer type needs
a canvas adapter for saved shapes, layout, playback and event forwarding. Keep
existing IDs and saved shape properties stable. A manifest exposes reusable
resource metadata through the catalog; it does not execute remote JavaScript.

## Verify

1. Build Studio: `pnpm --dir diagrams build`.
2. Run Studio and canvas, then exercise parameters, syntax, actions and errors.
3. Ensure syntax can round-trip and invalid input preserves the working preview.
4. Check emitted payloads against the reference, including cancellation.
5. Run the relevant canvas tests if renderer behavior or adapters changed.

Existing browser coverage lives in `canvas/e2e/diagram-studio.spec.ts`.
