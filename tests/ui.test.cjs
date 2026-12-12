// Optional: npm install --no-save jsdom; node --test tests/ui.test.cjs
// The actual site has no package dependencies.
const assert=require("node:assert/strict");
const {test}=require("node:test");
const fs=require("node:fs");
const path=require("node:path");
const {JSDOM}=require(process.env.JS_DOM_PATH || "jsdom");
const root=path.join(__dirname,"..");

function prepare(width) {
  const document=fs.readFileSync(path.join(root,"index.html"),"utf8");
  const dom=new JSDOM(document,{runScripts:"outside-only",pretendToBeVisual:true});
  Object.defineProperty(dom.window.SVGElement.prototype,"clientWidth",{get:()=>width});
  for(const f of ["data/observations.js","model.js","app.js"])dom.window.eval(fs.readFileSync(path.join(root,f),"utf8"));
  const get=id=>dom.window.document.getElementById(id);
  const update=(id,val,type="change")=>{
    const el=get(id);el.value=val;el.dispatchEvent(new dom.window.Event(type,{bubbles:true}));
  };
  return {dom,get,update};
}

test("controls update the linked charts, metrics, station note and data table",()=>{
  const {dom,get,update}=prepare(1100);
  assert.match(get("metrics").textContent,/427\.35 ppm/);
  assert.match(get("metrics").textContent,/\+2\.74 ppm/);
  assert.match(get("month-detail").textContent,/430\.51 ppm/);
  get("story-start").click();
  assert.equal(get("focus-year").value,"1959");
  assert.match(get("record-note").textContent,/no comparison bar/);
  assert.equal(get("previous-year").disabled,true);
  get("story-slow").click();
  assert.equal(get("compare-year").value,"2024");
  assert.match(get("record-note").textContent,/3\.53 ppm/);
  update("monthly-mode","adjusted");assert.match(get("month-detail").textContent,/427\.21 ppm/);
  update("monthly-mode","offset");assert.match(get("month-detail").textContent,/\+3\.16 ppm/);
  update("month-select","10");assert.match(get("month-detail").textContent,/October/);
  update("focus-year","2023");assert.equal(get("station-note").hidden,false);
  assert.equal(get("month-table").children.length,12);
  update("year-slider","2022","input");assert.equal(get("focus-year").value,"2022");
  assert.equal(get("change-chart").querySelectorAll('rect').length,67);
  // Emulate the viewport geometry for a point selection at the first year.
  get("annual-chart").getBoundingClientRect=()=>({left:0,width:1100});
  get("annual-chart").querySelector(".interact").dispatchEvent(new dom.window.MouseEvent("click",{clientX:52,bubbles:true}));
  assert.equal(get("focus-year").value,"1959");
  assert.equal(get("month-table").children.length,12);
  dom.window.close();
});

test("narrow chart reduces tick density and all redraws stay numeric",()=>{
  const {dom,get,update}=prepare(340);
  assert.match(get("annual-chart").getAttribute("viewBox"),/^0 0 340/);
  assert.equal(get("monthly-chart").querySelectorAll("path").length,2);
  update("focus-year","2005");update("compare-year","1965");update("monthly-mode","offset");
  assert.match(get("month-detail").textContent,/2005/);
  assert.match(get("month-detail").textContent,/1965/);
  assert.doesNotMatch(get("monthly-chart").outerHTML,/NaN|Infinity/);
  assert.equal(get("monthly-chart").querySelectorAll("path").length,2);
  assert.equal(get("month-table").children.length,12);
  dom.window.close();
});

test("toggle annotates the selected year's largest drop and updates with mode",()=>{
  const {dom,get,update}=prepare(340);
  const button=get("show-drop");
  assert.equal(button.getAttribute("aria-pressed"),"false");
  assert.equal(get("monthly-chart").querySelectorAll(".drop-band").length,0);
  button.click();
  assert.equal(button.getAttribute("aria-pressed"),"true");
  assert.equal(get("monthly-chart").querySelectorAll(".drop-band").length,1);
  assert.match(get("drop-detail").textContent,/2025: Jul to Aug fell by 2\.39 ppm/);
  update("monthly-mode","adjusted");
  assert.match(get("drop-detail").textContent,/2025: Jan to Feb fell by 0\.24 ppm/);
  update("focus-year","2024");
  assert.match(get("drop-detail").textContent,/2024:/);
  button.click();
  assert.equal(button.getAttribute("aria-pressed"),"false");
  assert.equal(get("drop-detail").textContent,"");
  assert.equal(get("monthly-chart").querySelectorAll(".drop-band").length,0);
  dom.window.close();
});

test("the seasonal range caption compares the current view with annual growth",()=>{
  const {dom,get,update}=prepare(900);
  assert.match(get("month-caption").textContent,/May high and September low.*6\.14 ppm/);
  assert.match(get("month-caption").textContent,/annual mean changed by \+2\.74 ppm/);
  update("monthly-mode","adjusted");
  assert.match(get("month-caption").textContent,/2\.31 ppm/);
  update("focus-year","1959");
  assert.match(get("month-caption").textContent,/1959 has no previous complete year/);
  dom.window.close();
});
