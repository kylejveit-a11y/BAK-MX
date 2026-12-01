import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalogRow,mpnKey,safe} from '../server/store-catalog.ts';

test('a catalogue product becomes one clean row keyed by the maker part number',()=>{
 const r=catalogRow({CatalogItemId:'HOE1ZI8-X001-Y001',Name:'Honda Genuine Cap, Rr. Bumper - 84103-392-000',Mpn:'84103-392-000',ImageUrl:'https://content.motosport.com/images/items/900/HOE/HOE1ZI8/X001-Y001.jpg',CurrentPrice:'5.13',OriginalPrice:'5.13',StockAvailability:'InStock',Url:'https://motosport.sjv.io/c/1/2/3?u=https%3A%2F%2Fwww.motosport.com%2Fx',Category:'OEM'},'2026-12-01T00:00:00Z');
 assert.ok(r);assert.equal(r!.mpn_key,'84103392000');assert.equal(r!.price,5.13);assert.equal(r!.in_stock,true);
 assert.equal(mpnKey('4nk-w2587-02-00'),'4NKW25870200');
});
test('rows without a link or with a bad picture address are dropped or cleaned, never guessed',()=>{
 assert.equal(catalogRow({CatalogItemId:'A',Name:'x',Url:'javascript:1'},'t'),null);
 assert.equal(catalogRow({CatalogItemId:'',Name:'x',Url:'https://a.b/c'},'t'),null);
 const r=catalogRow({CatalogItemId:'A',Name:'x',Url:'https://a.b/c',ImageUrl:'http://plain',CurrentPrice:'free',StockAvailability:'OutOfStock'},'t');
 assert.equal(r!.image_url,'');assert.equal(r!.price,null);assert.equal(r!.in_stock,false);
});
test('nothing that can carry sign-in details leaves the server',()=>{
 const out=safe({Name:'c',FTPLocations:['ftp://u:p@h'],Locations:['x'],nested:[{AuthToken:'t',ok:1}]}) as Record<string,unknown>;
 assert.deepEqual(out,{Name:'c',nested:[{ok:1}]});
});
import {applyCatalog,sameProduct} from '../server/store-catalog.ts';
import type {FoundPart} from '../shared/parts-hunter.ts';
const row=(o:Record<string,unknown>)=>({sku:'S',name:'',mpn_key:'',image_url:'',price:10,list_price:10,in_stock:true,url:'https://motosport.sjv.io/c/1/2/3?prodsku=S&u=https%3A%2F%2Fwww.motosport.com%2Fp',category:'Dirt Bike Parts',...o}) as never;
test('a part gets the store photo, price and stock only when number and maker both agree',()=>{
 const pipe:FoundPart={kind:'aftermarket',brand:'FMF',name:'Fatty Pipe',part_number:'025207',numbers:['025207'],where:'exhaust',stores:[{store:'MotoSport',url:'https://www.motosport.com/old',how:'listing',price:300},{store:'Other',url:'https://o.example/x',how:'listing',price:280}]};
 const [hit]=applyCatalog([pipe],[row({name:'FMF Fatty Pipe',mpn_key:'025207',image_url:'https://content.motosport.com/a.jpg',price:259.99,list_price:289.99})],'ios');
 assert.equal(hit.image,'https://content.motosport.com/a.jpg');
 assert.deepEqual(hit.stores.map(s=>s.store),['MotoSport','Other']);
 assert.equal(hit.stores[0].price,259.99);assert.equal(hit.stores[0].was,289.99);assert.equal(hit.stores[0].in_stock,true);
 assert.match(hit.stores[0].url,/subId1=ios$/);
 const [miss]=applyCatalog([pipe],[row({name:'Wiseco Piston',mpn_key:'025207'})],'ios');
 assert.equal(miss,pipe);
});
test('factory parts match only the same maker family and never show the parts-bag label as a photo',()=>{
 const f:FoundPart={kind:'factory',brand:'Husqvarna',name:'HARNESS',part_number:'A46011075100',numbers:['A46011075100'],where:'Wiring',stores:[]};
 assert.equal(sameProduct(f,{name:'KTM Genuine Wiring Harness - A46011075100',category:'OEM'}),true);
 assert.equal(sameProduct(f,{name:'Honda Genuine Harness - A46011075100',category:'OEM'}),false);
 assert.equal(sameProduct(f,{name:'KTM Wiring Harness',category:'Dirt Bike Parts'}),false);
 const [hit]=applyCatalog([f],[row({name:'KTM Genuine Wiring Harness',mpn_key:'A46011075100',category:'OEM',image_url:'https://content.motosport.com/label.jpg',in_stock:false})],'web',false);
 assert.equal(hit.image,undefined);assert.equal(hit.stores[0].in_stock,false);assert.equal(hit.stores[0].url,'https://www.motosport.com/p');
});
import {pageKey,numberKeys} from '../server/store-catalog.ts';
test('a part with the store page on file takes photo, price and stock from the same page in the catalogue',()=>{
 assert.equal(pageKey('https://motosport.sjv.io/c/1/2/3?prodsku=S&u=https%3A%2F%2Fwww.motosport.com%2FRide-Engineering-Brake-Line%3Fvariant%3DX'),'ride-engineering-brake-line');
 assert.equal(pageKey('https://example.com/x'),'');
 const p:FoundPart={kind:'aftermarket',brand:'Ride Engineering',name:'Brake Line',part_number:'BL-0000',numbers:['BL-0000'],where:'brakes',stores:[{store:'MotoSport',url:'https://www.motosport.com/ride-engineering-brake-line',how:'listing'}]};
 const rows=[row({name:'Ride Engineering Front Brake Line - Clear',mpn_key:'ZZZ1',page_key:'ride-engineering-brake-line',price:64.95,in_stock:false,image_url:'https://content.motosport.com/b.jpg'}),row({name:'Ride Engineering Front Brake Line - Black',mpn_key:'ZZZ2',page_key:'ride-engineering-brake-line',price:59.95,in_stock:true})];
 const [hit]=applyCatalog([p],rows,'web');
 assert.equal(hit.stores[0].price,59.95);assert.equal(hit.stores[0].in_stock,true);assert.equal(hit.image,'https://content.motosport.com/b.jpg');
 assert.match(hit.stores[0].url,/^https:\/\/motosport\.sjv\.io\/R0M9G9\?subId1=web&u=/);
});
test('numbers printed in groups or with slashes are tried every sensible way',()=>{
 const k=numberKeys({part_number:'FXAF 10001 55NO',numbers:['011396/11396','8483700002 8483700003']});
 for(const want of ['FXAF1000155NO','011396','11396','8483700002','8483700003'])assert.ok(k.includes(want),want);
});
