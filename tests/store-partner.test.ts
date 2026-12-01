import {test} from 'node:test';
import assert from 'node:assert/strict';
import {partnerUrl,isPartnerUrl,PARTNER_NOTE,setPartners,DEFAULT_PARTNERS} from '../shared/store-partner.ts';
import {storeLinks} from '../shared/parts-hunter.ts';

test('a MotoSport page is reached through the partner address and lands on the same page',()=>{
 const page='https://www.motosport.com/search?textsearch=rear%20brake%20pads';
 const via=partnerUrl(page);
 assert.ok(via.startsWith('https://motosport.sjv.io/R0M9G9?u='));
 assert.equal(new URL(via).searchParams.get('u'),page);
 assert.ok(isPartnerUrl(via));
});
test('other stores, odd input and an already wrapped link are left alone',()=>{
 for(const u of ['https://www.partzilla.com/search?q=1','https://notmotosport.com/x','https://motosport.com.evil.example/x','http://www.motosport.com/x','not a link',''])assert.equal(partnerUrl(u),u);
 const once=partnerUrl('https://motosport.com/oem-parts/part-number/A46011075100');
 assert.equal(partnerUrl(once),once);
 assert.equal(isPartnerUrl('https://www.motosport.com/x'),false);
});
test('every MotoSport link the parts finder builds can be wrapped, and the note says what happens',()=>{
 const links=storeLinks({kind:'factory',brand:'KTM',name:'Harness',part_number:'A46011075100'});
 const ms=links.find(l=>l.store==='MotoSport');assert.ok(ms);
 assert.ok(isPartnerUrl(partnerUrl(ms!.url)));
 assert.match(PARTNER_NOTE,/commission/);
});
test('the tap source is carried, and the server can switch partner links off and on',()=>{
 const page='https://www.motosport.com/oem-parts/part-number/A46011075100';
 const via=new URL(partnerUrl(page,'ios'));
 assert.equal(via.searchParams.get('subId1'),'ios');assert.equal(via.searchParams.get('u'),page);
 setPartners([]);assert.equal(partnerUrl(page,'ios'),page);
 setPartners([{host:'motosport.com',via:'javascript:alert(1)'},{host:'x',via:'https://a.b/c'},null]);assert.equal(partnerUrl(page),page);
 setPartners(DEFAULT_PARTNERS);assert.ok(isPartnerUrl(partnerUrl(page)));
});
