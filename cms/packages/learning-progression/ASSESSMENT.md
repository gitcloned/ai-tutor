# Topic assessment

When an Assess plan exits, the agent sends a single asynchronous POST to
`/assessments/evaluate`. Teaching continues immediately. A prerequisite detour
that returns to an unfinished question leaves the assessment open. There is no
queue or retry worker. The service logs failures.

The local service uses `GEMINI_API_KEY` and `GEMINI_MODEL` from the environment
or the local agent's .env file. In production supply the key directly or set
`ASSESSMENT_ENV_FILE` to an env file that contains those settings.
`ASSESSMENT_MODEL` overrides the model. Set matching `LP_SERVICE_SECRET` values
on LP and its callers in a shared deployment. The POST uses the existing
`x-service-secret` header.

## Replaying a completed assessment

The request below writes evidence and may update the student's journey.

```json
{
  "sessionId": "<saved assessment session ID>",
  "topicId": "<Garage topic ID>",
  "assessmentNodeId": "<Garage concept node ID>"
}
```

Repeated requests return the stored evaluation. Set `force` to true to evaluate
the same attempts again and replace the evidence for this session. This does
not undo a previous promotion to clarity. The agent supplies a snapshot of
the attempts during the initial transition, before normal end-of-turn history
persistence. Manual requests reconstruct attempts from the saved session.

The rubric covers sibling concepts and their direct prerequisites. New Garage
previews carry the rubric snapshot. Older sessions fall back to the current
Garage curriculum. Explicit mappings take priority over outline objectives.
The model returns observations. The progression package decides state changes.
Only unassessed nodes and nodes awaiting teaching can change. A targeted
difficulty can schedule teaching. Clarity requires independent demonstration of
every mapped outcome. The evaluator considers matching evidence from up to 40
recent assessments, ignoring earlier evidence when rubric text or indicators
change. Missing or ambiguous evidence alone leaves the state unchanged.

In Learning, **View steps** opens the most recent evidence for a concept.
Session details retain the assessment findings for that particular session.

## Verification

Build types, progression, backend and learning-progression in that order.
Run `node --test test/assessment.test.mjs` from this package. Set
`TEST_LOCAL_MONGO=1` to include the isolated HTTP and database test. It uses a
temporary database on local MongoDB and a simulated Gemini response.
