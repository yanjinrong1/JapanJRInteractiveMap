import test from 'node:test';
import assert from 'node:assert/strict';
import {trainTag} from './train-tag.js';

test('named services take precedence over operating numbers',()=>{
  assert.deepEqual(trainTag({type:'特急 成田エクスプレス1号'},'2001M',['成田空港']),
    {grade:'特急',service:"N'EX 1",destination:'成田空港'});
  assert.deepEqual(trainTag({type:'普通'},'501G',['東京テレポート','大船']),
    {grade:'普通',service:'501G',destination:'東京テレ…・大船'});
});
test('both shinkansen data formats use the icon',()=>{
  for(const type of ['こまち12','新幹線 こまち12号']){
    assert.deepEqual(trainTag({type,shinkansen:true},'3012M',['東京']),
      {grade:'',service:'こまち 12',destination:'東京'});
  }
});
test('unnumbered services show origin above destination',()=>{
  assert.deepEqual(trainTag({type:'特快速',origin:'三田'},'',['新開地']),
    {grade:'特快',service:'三田',destination:'新開地'});
});
