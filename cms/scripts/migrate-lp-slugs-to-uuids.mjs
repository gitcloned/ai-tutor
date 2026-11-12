/**
 * One-time migration: replace slug-based IDs in LP MongoDB with Garage UUIDs.
 *
 * Affected collections (in 'prodigy' DB):
 *   sessions             — conceptId, originTopicId, planHistory[].conceptId
 *   learningjourneys     — subjectId
 *   learningjourneynodes — conceptId, goTo, cameFrom, preReqToLearn
 *
 * Run with:  node cms/scripts/migrate-lp-slugs-to-uuids.mjs [--apply]
 * Dry-run by default; pass --apply to write changes.
 */

import { MongoClient } from 'mongodb';

const MONGO_URL = process.env.MONGO_URL ?? 'mongodb://localhost:27017';
const APPLY = process.argv.includes('--apply');

const client = new MongoClient(MONGO_URL);
await client.connect();

const garageDb = client.db('prodigy_cms');
const lpDb     = client.db('prodigy');

// ── Build slug → UUID map from Garage nodes ───────────────────────────────────
const garageNodes = await garageDb.collection('garage_nodes').find({}).toArray();

// conceptSlug → concept node UUID (only nodes where id !== slug, i.e. real UUIDs)
const conceptSlugToId = new Map(
  garageNodes
    .filter(n => n.kind === 'concept' && n.slug && n.id !== n.slug)
    .map(n => [n.slug, n.id])
);

// subject slug → subject node ID
const subjectSlugToId = new Map(
  garageNodes
    .filter(n => n.groupType === 'subject' && n.slug)
    .map(n => [n.slug, n.id])
);

// concept UUID → parent chapter node ID
const conceptToParent = new Map(
  garageNodes
    .filter(n => n.kind === 'concept')
    .map(n => [n.id, n.parentId])
);

console.log(`Slug→UUID mappings: ${conceptSlugToId.size} concepts, ${subjectSlugToId.size} subjects`);
for (const [slug, id] of conceptSlugToId) console.log(`  ${slug} → ${id}`);
console.log('');

let totalChanges = 0;

// ── Migrate sessions ──────────────────────────────────────────────────────────
const sessions = await lpDb.collection('sessions').find({}).toArray();
console.log(`Sessions: ${sessions.length}`);

for (const session of sessions) {
  const updates = {};

  const newConceptId = conceptSlugToId.get(session.conceptId);
  if (newConceptId) updates.conceptId = newConceptId;

  // originTopicId: old ERP format → Garage parent chapter node ID
  if (session.originTopicId) {
    const resolvedConceptId = updates.conceptId ?? session.conceptId;
    const parentId = conceptToParent.get(resolvedConceptId);
    if (parentId && session.originTopicId !== parentId) {
      updates.originTopicId = parentId;
    }
  }

  // Migrate planHistory[].conceptId
  if (Array.isArray(session.planHistory) && session.planHistory.length) {
    let historyChanged = false;
    const migratedHistory = session.planHistory.map(entry => {
      const newId = conceptSlugToId.get(entry.conceptId);
      if (newId) { historyChanged = true; return { ...entry, conceptId: newId }; }
      return entry;
    });
    if (historyChanged) updates.planHistory = migratedHistory;
  }

  if (Object.keys(updates).length) {
    console.log(`  Session ${session._id}: ${JSON.stringify(updates)}`);
    if (APPLY) await lpDb.collection('sessions').updateOne({ _id: session._id }, { $set: updates });
    totalChanges++;
  }
}

// ── Migrate learningjourneynodes ──────────────────────────────────────────────
const journeyNodes = await lpDb.collection('learning_journey_nodes').find({}).toArray();
console.log(`\nJourney nodes: ${journeyNodes.length}`);

for (const node of journeyNodes) {
  const updates = {};
  for (const field of ['conceptId', 'goTo', 'cameFrom', 'preReqToLearn']) {
    const val = node[field];
    if (val) {
      const newId = conceptSlugToId.get(val);
      if (newId) updates[field] = newId;
    }
  }
  if (Object.keys(updates).length) {
    console.log(`  JourneyNode ${node._id}: ${JSON.stringify(updates)}`);
    if (APPLY) await lpDb.collection('learning_journey_nodes').updateOne({ _id: node._id }, { $set: updates });
    totalChanges++;
  }
}

// ── Migrate learningjourneys ──────────────────────────────────────────────────
const journeys = await lpDb.collection('learning_journeys').find({}).toArray();
console.log(`\nLearning journeys: ${journeys.length}`);

for (const journey of journeys) {
  const updates = {};
  const newSubjectId = subjectSlugToId.get(journey.subjectId);
  if (newSubjectId) updates.subjectId = newSubjectId;
  if (Object.keys(updates).length) {
    console.log(`  Journey ${journey._id}: ${JSON.stringify(updates)}`);
    if (APPLY) await lpDb.collection('learning_journeys').updateOne({ _id: journey._id }, { $set: updates });
    totalChanges++;
  }
}

// ── Summary ───────────────────────────────────────────────────────────────────
console.log(`\n${APPLY ? 'Applied' : 'Dry-run'}: ${totalChanges} documents would be updated.`);
if (!APPLY) console.log('Run with --apply to execute changes.');

await client.close();
