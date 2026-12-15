import {routeIdentity} from './japan-route-identity.js';

const jr=['北海道','東日本','東海','西日本','四国','九州'].map(region=>region+'旅客鉄道');
const major=new Set('東武鉄道 西武鉄道 京成電鉄 京王電鉄 小田急電鉄 東急電鉄 京浜急行電鉄 相模鉄道 名古屋鉄道 近畿日本鉄道 南海電気鉄道 京阪電気鉄道 阪急電鉄 阪神電気鉄道 西日本鉄道'.split(' '));
const subway=new Set('札幌市 仙台市 東京地下鉄 東京都 横浜市 名古屋市 京都市 大阪市高速電気軌道 神戸市 福岡市'.split(' '));
const trams=new Set('一般社団法人札幌市交通事業振興公社 函館市 万葉線 京福電気鉄道 阪堺電気軌道 岡山電気軌道 広島電鉄 とさでん交通 長崎電気軌道 熊本市 鹿児島市 筑豊電気鉄道'.split(' '));
const transit=new Set('スカイレールサービス 愛知高速交通 横浜シーサイドライン 広島高速交通 埼玉新都市交通 神戸新交通 山万 名古屋ガイドウェイバス 北九州高速鉄道 ゆりかもめ 舞浜リゾートライン'.split(' '));
// Mixed operators are classified by service before consulting the N02 ownership code.
const streetLines=new Set([21,24,25,26,27,28,361,382,488,489,490,507,573,577,589]);
const groups=[
 ['JR 各社','JR companies'],['大手私铁','Major private railways'],['地方私铁','Local private railways'],
 ['第三部门私铁','Third-sector railways'],['地下铁','Subways'],['地面电车','Trams'],['新交通','New transit & monorails'],
];

export function categoryOf({operator,id,tram,category}) {
  if (jr.includes(operator)) return 0;
  if (tram || streetLines.has(id) || (trams.has(operator) && id!==73)) return 5;
  if (transit.has(operator) || operator.includes('モノレール') || [318,383,580].includes(id)) return 6;
  if (subway.has(operator)) return 4;
  if (major.has(operator)) return 1;
  return category==='5'?3:2;
}

export function filterTree(lines) {
  const buckets=groups.map(()=>new Map());
  for (const line of lines) {
    if (!line) continue;
    const bucket=buckets[categoryOf(line)];
    const {operator,id}=line;
    if (!bucket.has(operator)) bucket.set(operator,new Map());
    const routes=bucket.get(operator);
    const {name,code}=routeIdentity(line);
    // A passenger line may have both physical and service IDs (e.g. JY 403/595).
    if (!routes.has(name)) routes.set(name,{name,code,ids:[]});
    const route=routes.get(name);
    route.ids.push(id);
    if (!route.code) route.code=code;
  }
  return buckets.map((bucket,i)=>{
    const companies=[...bucket].sort(([a],[b])=>i?a.localeCompare(b,'ja'):jr.indexOf(a)-jr.indexOf(b));
    return {title:groups[i],companies:companies.map(([operator,routes])=>({
      name:i?operator:'JR'+operator.replace('旅客鉄道',''),
      operator,routes:[...routes.values()].sort((a,b)=>a.name.localeCompare(b.name,'ja')),
    }))};
  });
}

export function createRailFilter(area,t,apply) {
  const document=area.ownerDocument;
  const trigger=area.querySelector('#filter-toggle');
  const reset=document.createElement('button');
  reset.className='rail-reset';
  reset.hidden=true;
  area.append(reset);
  const panel=document.createElement('section');
  panel.className='rail-filter';
  panel.id='rail-filter';
  panel.hidden=true;
  panel.setAttribute('role','dialog');
  panel.setAttribute('aria-labelledby','filter-title');
  panel.innerHTML=`
    <header><h2 id="filter-title"></h2><button data-reset></button><button data-close>×</button></header>
    <input type="search" autocomplete="off">
    <div class="rail-presets"><button data-all></button><button data-jr></button><button data-other></button></div>
    <div class="rail-tree"></div>
    <footer><output></output><button data-apply></button></footer>`;
  area.append(panel);
  const get=selector=>panel.querySelector(selector);
  const search=get('input'), tree=get('.rail-tree'), all=get('[data-all]');
  let categories=[],routes=[],draft=new Set(),active=null;
  const setLabel=(node,label)=>{node.title=label;node.setAttribute('aria-label',label);};
  function translate() {
    const title=t('线路筛选','Filter lines');
    setLabel(trigger,title);
    setLabel(get('[data-close]'),t('关闭筛选','Close filters'));
    get('h2').textContent=title;
    reset.textContent=get('[data-reset]').textContent=t('重置筛选','Reset filters');
    search.placeholder=t('搜索公司、线路或编号','Company, line or code');
    setLabel(search,search.placeholder);
    get('[data-jr]').textContent=t('仅 JR','JR only');
    get('[data-other]').textContent=t('仅非 JR','Non-JR only');
    get('[data-apply]').textContent=t('应用','Apply');
    if (!panel.hidden) render();
  }
  function update() {
    for (const box of tree.querySelectorAll('input')) {
      const count=box.routes.filter(route=>draft.has(route)).length;
      box.checked=count===box.routes.length;
      box.indeterminate=count>0&&!box.checked;
    }
    all.textContent=draft.size===routes.length?t('全不选','Clear all'):t('全选','Select all');
    get('output').textContent=t(`已选 ${draft.size} / ${routes.length} 条`,`${draft.size} / ${routes.length} selected`);
  }
  function row(parent,name,items,branch) {
    const node=document.createElement(branch?'details':'label');
    const head=branch?document.createElement('summary'):node;
    if (branch) {
      node.open=!!search.value.trim();
      node.append(head);
    }
    const box=document.createElement('input');
    box.type='checkbox';
    box.routes=items;
    box.setAttribute('aria-label',name);
    box.onchange=()=>{
      for (const item of items) box.checked?draft.add(item):draft.delete(item);
      update();
    };
    head.append(box,document.createTextNode(name));
    if (branch) {
      const count=document.createElement('small');
      count.textContent=items.length;
      head.append(count);
    }
    parent.append(node);
    return node;
  }
  const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/\s/g,'');
  function render() {
    tree.replaceChildren();
    const query=normalize(search.value);
    for (const category of categories) {
      const title=t(...category.title);
      const companies=category.companies.map(c=>({...c,routes:c.routes.filter(r=>
        normalize([title,c.name,c.operator,r.code,r.name].join(' ')).includes(query))
      })).filter(c=>c.routes.length);
      if (!companies.length) continue;
      const group=row(tree,title,companies.flatMap(c=>c.routes),true);
      for (const c of companies) {
        const company=row(group,c.name,c.routes,true);
        for (const r of c.routes) row(company,[r.code,r.name].filter(Boolean).join(' · '),[r],false);
      }
    }
    if (!tree.childElementCount) tree.textContent=t('未找到匹配的公司或线路','No matching companies or lines');
    update();
  }
  function close(focus=true) {
    panel.hidden=true;
    trigger.setAttribute('aria-expanded','false');
    if (focus) trigger.focus();
  }
  function commit(selection) {
    active=selection;
    reset.hidden=!active;
    trigger.classList.toggle('filtered',!!active);
    close();
    apply(active && new Set([...active].flatMap(r=>r.ids)));
  }
  trigger.onclick=()=>{
    if (!panel.hidden) return close();
    draft=new Set(active??[]);
    search.value='';
    render();
    panel.hidden=false;
    trigger.setAttribute('aria-expanded','true');
    tree.scrollTop=0;
    get('[data-close]').focus();
  };
  search.oninput=render;
  all.onclick=()=>{draft=new Set(draft.size===routes.length?[]:routes);update();};
  function preset(jrOnly) {
    draft=new Set(categories.filter((_,i)=>(i===0)===jrOnly).flatMap(g=>g.companies.flatMap(c=>c.routes)));
    update();
  }
  get('[data-jr]').onclick=()=>preset(true);
  get('[data-other]').onclick=()=>preset(false);
  get('[data-close]').onclick=()=>close();
  get('[data-apply]').onclick=()=>commit(draft.size===routes.length?null:draft);
  reset.onclick=get('[data-reset]').onclick=()=>commit(null);
  document.addEventListener('pointerdown',e=>{
    if (!panel.hidden && !panel.contains(e.target) && !trigger.contains(e.target)) close(false);
  });
  document.addEventListener('keydown',e=>{
    if (!panel.hidden && e.key==='Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
    }
  },true);
  translate();
  return {translate,load(lines){
    categories=filterTree(lines);
    routes=categories.flatMap(g=>g.companies.flatMap(c=>c.routes));
    trigger.disabled=false;
  }};
}
