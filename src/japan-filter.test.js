import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {categoryOf,createRailFilter,filterTree} from './japan-filter.js';

const {lines}=JSON.parse(readFileSync(new URL('../public-japan/japan/network.json',import.meta.url)));

test('the seven filter groups cover the network once, including six separate JR companies',()=>{
  const groups=filterTree(lines);
  assert.equal(groups.length,7);
  assert.deepEqual(groups[0].companies.map(c=>c.name),['JR北海道','JR東日本','JR東海','JR西日本','JR四国','JR九州']);
  const ids=groups.flatMap(g=>g.companies.flatMap(c=>c.routes.flatMap(r=>r.ids)));
  assert.deepEqual(ids.sort((a,b)=>a-b),lines.map(l=>l.id));
  const jy=groups[0].companies[1].routes.find(r=>r.name==='山手線');
  assert.deepEqual(jy.ids,[403,595]);
  assert.deepEqual([365,226,0,378,382,580].map(id=>categoryOf(lines[id])),[1,2,6,4,5,6]);
  assert.equal(categoryOf({operator:'ハピラインふくい',category:'5'}),3);
});

function setup(){
  const {document}=parseHTML('<main><button id="filter-toggle" disabled></button></main>');
  const changes=[];
  const panel=createRailFilter(document.querySelector('main'),zh=>zh,ids=>changes.push(ids));
  panel.load(lines.filter(l=>[595,403,222,223,224,225,226,217,365].includes(l.id)));
  const get=q=>document.querySelector(q);
  const check=(name,checked)=>{
    const input=get('input[aria-label="'+name+'"]');
    input.checked=checked;
    input.onchange();
  };
  return {get,check,changes,click:q=>get(q).click()};
}

test('draft selection, partial checkboxes, company/line union, cancel and both reset entries',()=>{
  const {get,check,changes,click}=setup();
  click('#filter-toggle');
  check('JR東日本',true);
  check('KB · 粟生線',true);
  assert.equal(get('input[aria-label="神戸電鉄"]').indeterminate,true);
  assert.equal(changes.length,0);
  click('[data-apply]');
  assert.deepEqual(changes[0],new Set([403,595,222]));
  assert.equal(get('.rail-reset').hidden,false);
  click('#filter-toggle');
  click('[data-other]');
  click('[data-close]');
  assert.equal(changes.length,1);
  click('#filter-toggle');
  assert.ok(get('input[aria-label="KB · 粟生線"]').checked);
  click('[data-reset]');
  assert.equal(changes.at(-1),null);
  click('#filter-toggle');
  click('[data-jr]');
  click('[data-apply]');
  assert.deepEqual(changes.at(-1),new Set([403,595]));
  click('.rail-reset');
  assert.equal(changes.at(-1),null);
  assert.equal(get('.rail-reset').hidden,true);
});

test('select all twice applies an empty set, while applying all clears filtering',()=>{
  const {get,changes,click}=setup();
  click('#filter-toggle');
  click('[data-all]');
  assert.equal(get('[data-all]').textContent,'全不选');
  click('[data-all]');
  click('[data-apply]');
  assert.deepEqual(changes.at(-1),new Set());
  click('#filter-toggle');
  click('[data-all]');
  click('[data-apply]');
  assert.equal(changes.at(-1),null);
  click('#filter-toggle');
  click('[data-other]');
  click('[data-apply]');
  assert.deepEqual(changes.at(-1),new Set([222,223,224,225,226,217,365]));
});
