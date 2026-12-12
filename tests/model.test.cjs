const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const {test} = require("node:test");
const {createModel} = require("../model");
const runtime = {window:{}};
vm.runInNewContext(fs.readFileSync(__dirname + "/../data/observations.js","utf8"),runtime);
const d=runtime.window.CO2_DATA;
const m=createModel(d);
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8);

test("67 complete years and 804 unique monthly observations",()=>{
  assert.equal(m.years.length,67);assert.equal(d.monthly.length,804);
  assert.equal(new Set(d.monthly.map(r=>r.year+"-"+r.month)).size,804);
  for(const year of m.years){
    const months=m.months(year);
    assert.equal(months.length,12);
    assert.equal(months[0].month,1);
    assert.equal(months[11].month,12);
  }
});
test("first complete year has no previous comparison",()=>{
  assert.equal(m.change(1959),null);assert.equal(m.annual(1958),undefined);
  close(m.annual(1959).ppm,315.98);
});
test("2025 level rose more slowly than 2024",()=>{
  close(m.annual(2025).ppm,427.35);
  close(m.change(2025),2.74);
  close(m.change(2024),3.53);
  assert.ok(m.change(2025)<m.change(2024));
});
test("the May 2025 measurement, adjustment and offset match the source",()=>{
  close(m.months(2025)[4].value,430.51);
  close(m.months(2025,"adjusted")[4].value,427.21);
  close(m.months(2025,"offset")[4].value,3.16);
  close(m.monthGap(2025,2024,5),430.51-m.months(2024)[4].ppm);
});
test("missing and negative metadata are not converted to observed zeros",()=>{
  assert.equal(m.monthGap(2099,2025,5),null);
  assert.equal(m.months(1959)[0].days,null);
  assert.equal(m.months(1959)[0].uncertainty,null);
  assert.equal(m.monthGap(2025,2024,13),null);
});

test("the biggest drop changes with the data view",()=>{
  const measured=m.largestMonthlyDrop(2025);
  assert.equal(measured.from.month,7);assert.equal(measured.to.month,8);
  close(measured.delta,-2.39);
  const adjusted=m.largestMonthlyDrop(2025,"adjusted");
  assert.equal(adjusted.from.month,1);assert.equal(adjusted.to.month,2);
  close(adjusted.delta,-0.24);
  close(m.largestMonthlyDrop(2025,"offset").delta,-2.39);
});

test("drop detection skips gaps and missing values, and uses the earliest tie",()=>{
  const annual=[{year:2001,ppm:300}];
  const make=values=>createModel({annual,monthly:values.map(([month,ppm])=>({year:2001,month,ppm,adjusted:ppm}))});
  assert.equal(make([[1,310],[3,300],[4,null],[5,298]]).largestMonthlyDrop(2001),null);
  assert.equal(make([[1,300],[2,301],[3,302]]).largestMonthlyDrop(2001),null);
  const tie=make([[1,310],[2,309],[3,308]]).largestMonthlyDrop(2001);
  assert.equal(tie.from.month,1);
  close(tie.delta,-1);
});

test("seasonal swing uses the selected series and ignores unavailable values",()=>{
  const observed=m.seasonalSwing(2025);
  assert.equal(observed.high.month,5);
  assert.equal(observed.low.month,9);
  close(observed.amplitude,6.14);
  close(m.seasonalSwing(2025,"adjusted").amplitude,2.31);
  assert.equal(m.seasonalSwing(2099),null);
  const sparse=createModel({annual:[{year:2000,ppm:310}],monthly:[
    {year:2000,month:1,ppm:310,adjusted:null},{year:2000,month:2,ppm:310,adjusted:307},
    {year:2000,month:3,ppm:300,adjusted:null},{year:2000,month:4,ppm:300,adjusted:null}
  ]});
  assert.equal(sparse.seasonalSwing(2000).high.month,1);
  assert.equal(sparse.seasonalSwing(2000).low.month,3);
  assert.equal(sparse.seasonalSwing(2000,"adjusted"),null);
});
