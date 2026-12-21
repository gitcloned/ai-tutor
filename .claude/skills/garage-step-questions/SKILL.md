---
name: garage-step-questions
description: Attach a single structured question to an Assess or Learn step in Prodigy Content Garage via MCP.
---

Read the current plan with content_progression_lesson_plans_get and preserve its version, routing and unrelated steps.
Choose a standalone Garage question. Check its stem is complete, including any choices. Keep the answer and marking guidance in idealAnswer, stepsToSolve and successCriteria. Avoid changing a shared resource to customise a single assessment.
Link the question resource to the shared concept, node and plan questionResources. Use its Garage resource ID, not the nested data.id.

Place one directive on the first nonblank line after a regular step heading.

```markdown
## 1 (Taxi fare)
question: taxi-fare-01

Assess equation formation and solving separately. Allow an independent attempt.
If both are correct go to step 2. If an equation is missing or incorrect go to step 3.
If only solving is incorrect go to step 5.
```

The canvas displays the saved stem automatically. Keep the step text for private teaching and routing instructions. Omit repeated question text, presentation tags and get_next_question calls. A linked resource is excluded from the practice queue. Use separate steps for practice, play, redirect or state changes.
Validate with content_progression_lesson_plans_validate. Save with content_progression_lesson_plans_save and expectedUpdatedAt. Read the plan back and check its Garage preview.
