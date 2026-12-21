---
name: garage-linear-diagrams
description: Author or update Prodigy Garage teaching plans for straight lines, graphical solutions, intercepts, and consistency with the prodigy-content MCP.
---

1. Read the target plan with content_progression_lesson_plans_get. Preserve unrelated steps, resources and the existing version.
2. Use diagrams_list and diagrams_get to select a diagram. Choose linear-equation for one line, linear-equations-pair for two fixed lines, or linear-equations-explorer for changing k. Existing function-graph lessons keep their original syntax.
3. Copy the selected example block into the plan preamble before any numbered steps. Give each setup a unique short name after `# Diagram:`. Author all equations, labels, targets, snap and ranges here. Omit these prepared diagrams from the legacy `# Models:` list. Never include the setup in the tutor's spoken instructions.
4. In the relevant numbered steps include the two literal lines from the manifest sequence, substituting the chosen alias. Use one action per block, with no other attributes. Start a staged pair with setup, then ask and reveal each line. Wait for a complete graph-point attempt before showing its line. After ask-intersection, allow a point, none or infinite. Do not give away the answer before an attempt. Reveal ratios and classification separately after the student investigates k. Use remove when finished.
5. Ensure the requested answers are reachable within the ranges and snap. An equation with no integer solutions can be displayed with plot even if asking for its points would be impossible. Use a slider range that includes the teaching case.
6. Call content_progression_lesson_plans_validate with the full document. Correct errors before using content_progression_lesson_plans_save with expectedUpdatedAt for an existing plan. Read back the saved markdown. Preview the named block in Diagram Studio using Syntax, then try the actions.

Example plan excerpt

```text
# Diagram: stationery
model: linear-equations-pair
/line1: x + 2y = 8
/line2: 2x - 3y = 2
/labels: Day 1,Day 2
/axis-labels: pencils,pens
/quadrant: first
/snap: 1

## 1 (Compare the two conditions)
Ask what each coloured line represents.
model: @stationery
/action: plot

## 2 (Find the common solution)
Ask the student to mark the point that satisfies both conditions. Wait for their answer.
model: @stationery
/action: ask-intersection

## 3 (Verify)
Check the answer against both conditions, then reveal the solution.
model: @stationery
/action: reveal-solution
```
