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
