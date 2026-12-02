import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readStatus,storedPages} from '../server/link-check.ts';

test('a page is only "gone" on 404 or 410; a refusal is the site declining the check, not a dead page',()=>{
 assert.equal(readStatus(200),'ok');assert.equal(readStatus(301),'ok');
 assert.equal(readStatus(404),'gone');assert.equal(readStatus(410),'gone');
 for(const s of [401,403,429])assert.equal(readStatus(s),'refused');
 for(const s of [500,503,418])assert.equal(readStatus(s),'unknown');
});
test('the pages to check are real product pages: https, no PDFs, and none of the store whose catalogue already covers it',async()=>{
 const pages=await storedPages();
 if(!pages.length)return; // the lists are read from the live site; offline there is nothing to check
 assert.ok(pages.every(u=>/^https:\/\//.test(u)&&!/\.pdf($|\?)/i.test(u)&&!/motosport\.com/.test(u)));
 assert.equal(new Set(pages).size,pages.length);
});
