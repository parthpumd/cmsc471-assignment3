(function main() {
  "use strict";

  const model = CO2Model.createModel(CO2_DATA);
  const years = model.years;
  const first = years[0];
  const last = years[years.length - 1];
  const $ = id => document.getElementById(id);
  const labels = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const longMonths = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const state = {year:last, compare:last - 1, month:5, mode:"observed", showDrop:false};
  const light = {ink:"#18352f", muted:"#53685f", line:"#d6ded5", mark:"#007d83", background:"#f3f7f3", pointer:"#9a5734"};
  const dark = {ink:"#e7efdf", muted:"#b9ccc4", line:"#49625d", mark:"#7bd2ca", baseline:"#f1b580", pointer:"#c1d2a6"};
  const ppm = v => v == null ? "—" : v.toFixed(2);
  const signed = v => v == null ? "—" : (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(2);

  function addOptions(el, items) {
    el.replaceChildren(...items.map(([value,label]) => {
      const o = document.createElement("option");
      o.value = value; o.textContent = label; return o;
    }));
  }

  addOptions($("focus-year"), years.map(year => [year,year]));
  addOptions($("compare-year"), years.map(year => [year,year]));
  addOptions($("month-select"), longMonths.map((name,i) => [i+1,name]));

  function svgEl(svg, tag, attrs={}, text="") {
    const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k,v] of Object.entries(attrs)) e.setAttribute(k,v);
    if (text !== "") e.textContent = text;
    svg.appendChild(e);
    return e;
  }

  function setup(id, height, accessibleLabel, range, right=24) {
    const svg = $(id);
    const width = Math.max(270, Math.round(svg.clientWidth || svg.parentElement.clientWidth));
    const pane = {l:51, r:width-right, t:38, b:height-41};
    const [lo,hi] = range;
    const y = (value) => pane.b - (value-lo)/(hi-lo)*(pane.b-pane.t);
    svg.replaceChildren();
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("aria-label", accessibleLabel);
    return {svg,pane,y,width,height};
  }

  function line(svg,x1,y1,x2,y2,color,extra={}) {
    svgEl(svg,"line",{x1,y1,x2,y2,stroke:color,...extra});
  }

  function xScale(pane,from,to) {
    return value => pane.l + (value-from)/(to-from)*(pane.r-pane.l);
  }

  function drawGrid(c, xs, yticks, ticks, colors, yTitle, xTitle) {
    const {svg,pane,y,width,height} = c;
    svgEl(svg,"text",{x:14,y:21,fill:colors.ink,"font-size":13,"font-weight":"bold"},yTitle);
    for (const v of yticks) {
      line(svg,pane.l,y(v),pane.r,y(v),colors.line,{"stroke-width":v===0?1.7:1});
      svgEl(svg,"text",{x:pane.l-8,y:y(v)+4,"text-anchor":"end",fill:colors.muted,"font-size":11},String(v));
    }
    for (const [value,label] of ticks) {
      const x=xs(value);
      line(svg,x,pane.b,x,pane.b+4,colors.line);
      svgEl(svg,"text",{x,y:pane.b+17,"text-anchor":"middle",fill:colors.muted,"font-size":11},label);
    }
    svgEl(svg,"text",{x:width/2,y:height-8,"text-anchor":"middle",fill:colors.muted,"font-size":11},xTitle);
  }

  function path(rows,x,y,domain,field) {
    let previous=false;
    return rows.map(row => {
      const val=row[field];
      if (!Number.isFinite(val)) { previous=false; return ""; }
      const command=previous?"L":"M"; previous=true;
      return `${command}${x(row[domain]).toFixed(2)},${y(val).toFixed(2)}`;
    }).join(" ");
  }

  function point(svg,x,y,fill,stroke,r=5) {
    return svgEl(svg,"circle",{cx:x,cy:y,r,fill,stroke,"stroke-width":2});
  }

  function widthTicks(width) {
    return (width<480?[1959,1980,2000,2025]:[1959,1970,1980,1990,2000,2010,2025]).map(n=>[n,n]);
  }

  function pointerLayer(c,x,lo,hi,choose) {
    const {svg,pane,width}=c;
    const cue=svgEl(svg,"line",{x1:0,x2:0,y1:pane.t,y2:pane.b,stroke:"currentColor","stroke-opacity":0.55,"stroke-dasharray":"3 4",visibility:"hidden"});
    const overlay=svgEl(svg,"rect",{x:pane.l,y:pane.t,width:pane.r-pane.l,height:pane.b-pane.t,fill:"transparent",class:"interact","aria-hidden":"true"});
    function locate(ev) {
      const rect=svg.getBoundingClientRect();
      return Math.min(hi,Math.max(lo,Math.round(lo+((ev.clientX-rect.left)*width/rect.width-pane.l)/(pane.r-pane.l)*(hi-lo))));
    }
    overlay.addEventListener("pointermove",ev=>{
      const px=x(locate(ev));
      cue.setAttribute("x1",px);cue.setAttribute("x2",px);cue.setAttribute("visibility","visible");
    });
    overlay.addEventListener("pointerleave",()=>cue.setAttribute("visibility","hidden"));
    overlay.addEventListener("click",ev=>choose(locate(ev)));
  }

  function renderRecord() {
    const focus=model.annual(state.year);
    const inc=model.change(state.year);
    const fromStart=focus.ppm-model.annual(first).ppm;
    const metrics=[
      [`${ppm(focus.ppm)} ppm`,`Mean concentration in ${state.year}`],
      [inc == null ? "—" : `${signed(inc)} ppm`,inc==null ? "No previous complete year" : "Change from previous year"],
      [`${signed(fromStart)} ppm`,"Change since 1959"]
    ];
    $("metrics").replaceChildren(...metrics.map(([value,label])=>{
      const node=document.createElement("div"); node.className="metric";
      const big=document.createElement("strong"); big.textContent=value;
      const small=document.createElement("span"); small.textContent=label;
      node.append(big,small);return node;
    }));
    const a=setup("annual-chart",260,`Annual concentration. In ${state.year}, ${ppm(focus.ppm)} ppm.`,[300,440]);
    const x=xScale(a.pane,first,last);
    drawGrid(a,x,[300,340,380,420,440],widthTicks(a.width),light,"Annual mean (ppm)","Year");
    svgEl(a.svg,"path",{d:path(CO2_DATA.annual,x,a.y,"year","ppm"),fill:"none",stroke:light.mark,"stroke-width":2.7});
    line(a.svg,x(state.year),a.pane.t,x(state.year),a.pane.b,light.pointer,{"stroke-dasharray":"4 4"});
    point(a.svg,x(state.year),a.y(focus.ppm),light.mark,"#fff",5.5);
    pointerLayer(a,x,first,last,setYear);

    const b=setup("change-chart",205,`Change from previous year. In ${state.year}, ${inc==null?"not available":signed(inc)+" ppm"}.`,[0,4]);
    const bx=xScale(b.pane,first,last);
    const bar=(b.pane.r-b.pane.l)/(years.length-1)*.71;
    drawGrid(b,bx,[0,1,2,3,4],widthTicks(b.width),light,"Change vs. prior year (ppm)","Year");
    for (const year of years) {
      const delta=model.change(year);
      if (delta==null) continue;
      svgEl(b.svg,"rect",{x:bx(year)-bar/2,y:b.y(Math.max(delta,0)),width:bar,height:Math.abs(b.y(0)-b.y(delta)),fill:year===state.year?light.rust:"#7faeaa"});
    }
    line(b.svg,bx(state.year),b.pane.t,bx(state.year),b.pane.b,light.pointer,{"stroke-dasharray":"4 4"});
    pointerLayer(b,bx,first,last,setYear);
    const previous=model.change(state.year-1);
    $("record-note").textContent = state.year===first ? "1959 is the first complete year in this view. It has no comparison bar." :
      `${state.year}: the level ${inc>0?"rose":"fell"} by ${ppm(Math.abs(inc))} ppm.${previous!=null ? ` The previous year’s increase was ${ppm(previous)} ppm.`:""} Select a year in either chart, or use the year controls.`;
  }

  function monthTicks(values,mode) {
    const relative=mode==="offset";
    const min=Math.min(...values, ...(relative?[0]:[])), max=Math.max(...values,...(relative?[0]:[]));
    const guess=(max-min)/4;
    const step=[1,2,2.5,5,10,20,25,50,100].find(x=>x>=guess)||100;
    const lo=Math.floor(min/step)*step, hi=Math.max(lo+step,Math.ceil(max/step)*step);
    return [lo,hi,Array.from({length:Math.round((hi-lo)/step)+1},(_,i)=>lo+i*step)];
  }

  function renderMonths() {
    const focus=model.months(state.year,state.mode), prior=model.months(state.compare,state.mode);
    const values=[...focus,...prior].map(o=>o.value).filter(Number.isFinite);
    const [lo,hi,ticks]=monthTicks(values,state.mode);
    const relative=state.mode==="offset";
    const unit=relative?"Difference from each year’s mean (ppm)":"CO₂ concentration (ppm)";
    const drop=state.showDrop?model.largestMonthlyDrop(state.year,state.mode):null;
    const dropText=drop
      ? `${state.year}: ${labels[drop.from.month-1]} to ${labels[drop.to.month-1]} fell by ${ppm(-drop.delta)} ppm, the largest adjacent-month drop in this view.`
      : state.showDrop ? `${state.year}: no drop between adjacent months with available values in this view.` : "";
    $("show-drop").setAttribute("aria-pressed",String(state.showDrop));
    $("drop-detail").textContent=dropText;
    const c=setup("monthly-chart",290,`${unit}, comparing ${state.year} and ${state.compare}.${dropText?" "+dropText:""}`,[lo,hi]);
    const x=xScale(c.pane,1,12);
    const xt=labels.map((name,i)=>[i+1,name]).filter(([i])=>c.width>540||i%2===1||i===12);
    if(drop){
      const left=x(drop.from.month),right=x(drop.to.month);
      svgEl(c.svg,"rect",{x:left,y:c.pane.t,width:right-left,height:c.pane.b-c.pane.t,fill:"#d8ecb8","fill-opacity":.16,class:"drop-band"});
    }
    drawGrid(c,x,ticks,xt,dark,unit,"Month");
    svgEl(c.svg,"path",{d:path(prior,x,c.y,"month","value"),fill:"none",stroke:dark.baseline,"stroke-width":2.5,"stroke-dasharray":"6 5"});
    svgEl(c.svg,"path",{d:path(focus,x,c.y,"month","value"),fill:"none",stroke:dark.mark,"stroke-width":2.8});
    const fx=x(state.month);
    line(c.svg,fx,c.pane.t,fx,c.pane.b,dark.pointer,{"stroke-dasharray":"3 5"});
    const f=focus.find(r=>r.month===state.month), p=prior.find(r=>r.month===state.month);
    if(Number.isFinite(p?.value)) point(c.svg,fx,c.y(p.value),dark.baseline,"#152e30");
    if(Number.isFinite(f?.value)) point(c.svg,fx,c.y(f.value),dark.mark,"#152e30");
    if(drop){
      line(c.svg,x(drop.from.month),c.y(drop.from.value),x(drop.to.month),c.y(drop.to.value),"#d8ecb8",{"stroke-width":4,"stroke-linecap":"round"});
      for(const row of [drop.from,drop.to]) point(c.svg,x(row.month),c.y(row.value),"#d8ecb8","#152e30",4.5);
    }
    pointerLayer(c,x,1,12,setMonth);
    const entries=[[state.year,""],[state.compare," base"]];
    $("month-legend").replaceChildren(...entries.map(([year,css])=>{
      const item=document.createElement("span"), mark=document.createElement("i");
      mark.className="swatch"+css; mark.setAttribute("aria-hidden","true");
      item.append(mark,String(year)); return item;
    }));
    const diff=model.monthGap(state.year,state.compare,state.month,state.mode);
    const fmt=relative?signed:ppm;
    $("month-detail").textContent = `${longMonths[state.month-1]} · ${state.year}: ${fmt(f?.value)} ppm · ${state.compare}: ${fmt(p?.value)} ppm · difference: ${signed(diff)} ppm`;
    $("month-caption").textContent = {
      observed:"Solid and dashed lines show NOAA’s monthly means. The two years share one scale, which adjusts when the years change.",
      adjusted:"NOAA’s adjusted series removes the typical seasonal cycle. Missing values are not drawn.",
      offset:"Zero is each year’s own annual mean. This emphasizes the shape of the seasonal swing; use monthly concentration to compare actual levels."
    }[state.mode];
    const swing = model.seasonalSwing(state.year, state.mode);
    if (swing) {
      const annualChange = model.change(state.year);
      $("month-caption").textContent += ` In ${state.year}, the ${longMonths[swing.high.month - 1]} high and ${longMonths[swing.low.month - 1]} low in this view differ by ${ppm(swing.amplitude)} ppm.`;
      $("month-caption").textContent += annualChange == null
        ? " 1959 has no previous complete year, so there is no annual change to compare."
        : ` That year’s annual mean changed by ${signed(annualChange)} ppm from ${state.year - 1}.`;
    } else {
      $("month-caption").textContent += ` ${state.year} does not have two available monthly values in this view, so the seasonal swing is not shown.`;
    }
    $("station-note").hidden = ![2022,2023].includes(state.year)&&![2022,2023].includes(state.compare);
    $("table-caption").textContent = `Published monthly values for ${state.year}`;
    $("month-table").replaceChildren(...focus.map(row=>{
      const tr=document.createElement("tr");
      [longMonths[row.month-1],ppm(row.ppm),ppm(row.adjusted),row.days??"—"].forEach((value,i)=>{
        const cell=document.createElement(i===0?"th":"td");
        if(i===0)cell.scope="row";
        cell.textContent=value; tr.appendChild(cell);
      });
      return tr;
    }));
  }

  function render() {
    $("focus-year").value=String(state.year);
    $("year-slider").value=String(state.year);
    $("compare-year").value=String(state.compare);
    $("month-select").value=String(state.month);
    $("monthly-mode").value=state.mode;
    $("previous-year").disabled=state.year===first;
    Array.from($("compare-year").options).forEach(option=>{option.disabled=Number(option.value)===state.year;});
    renderRecord();renderMonths();
  }

  function setYear(value) {
    const year=Number(value);
    if(!model.annual(year))return;
    const wasPrevious=state.compare===state.year-1;
    state.year=year;
    if(wasPrevious||state.compare===year)state.compare=year>first?year-1:year+1;
    render();
  }

  function setMonth(value) {
    state.month=Number(value);
    $("month-select").value=String(state.month);
    renderMonths();
  }

  $("focus-year").addEventListener("change",event=>setYear(event.target.value));
  $("year-slider").addEventListener("input",event=>setYear(event.target.value));
  $("compare-year").addEventListener("change",event=>{state.compare=Number(event.target.value);render();});
  $("monthly-mode").addEventListener("change",event=>{state.mode=event.target.value;renderMonths();});
  $("month-select").addEventListener("change",event=>setMonth(event.target.value));
  $("story-start").addEventListener("click",()=>{state.compare=last;setYear(first);});
  $("story-slow").addEventListener("click",()=>{state.compare=last-1;setYear(last);});
  $("previous-year").addEventListener("click",()=>{if(state.year>first){state.compare=state.year-1;render();}});
  $("show-drop").addEventListener("click",()=>{state.showDrop=!state.showDrop;renderMonths();});

  let animationFrame;
  window.addEventListener("resize",()=>{
    cancelAnimationFrame(animationFrame);
    animationFrame=requestAnimationFrame(render);
  });
  render();
})();
