import test from 'node:test';
import assert from 'node:assert/strict';
import {canonical, inventory, folder} from './scrape-files.mjs';
test('canonical source rejects other hosts and credentials',()=>{
  assert.equal(canonical('https://khanacademy.org/science/course/unit/?ref=x'),'https://www.khanacademy.org/science/course/unit');
  for(const url of ['http://www.khanacademy.org/a','https://evil.test/a','https://user:password@www.khanacademy.org/a'])assert.throws(()=>canonical(url));
});
test('inventory deduplicates tracking URLs and excludes sibling units',()=>{
 const root='https://www.khanacademy.org/science/course/unit';
 const rows=inventory([{url:root+'/lesson/e/skill',text:'Using lenses'},{url:root+'/lesson/e/skill?referrer=upsell',text:'Start'},{url:root+'/e/skill',text:'Start'},{url:root+'-other/lesson/v/video',text:'Other'},{url:'https://evil.test/science/course/unit/lesson/a/a',text:'External'}],root);
 assert.equal(rows.length,1);assert.equal(rows[0].title,'Using lenses');assert.equal(rows[0].type,'exercise');assert.equal(rows[0].lessonUrl,root+'/lesson');
});
test('filesystem names stable, safe, and distinct for same slug in different paths',()=>{
 const a=folder('https://www.khanacademy.org/a/unit');const b=folder('https://www.khanacademy.org/b/unit');assert.notEqual(a,b);assert.match(a,/^[a-zA-Z0-9_-]+$/);assert.equal(a,folder('https://www.khanacademy.org/a/unit'));
});
