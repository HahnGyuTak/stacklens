'use strict';
const $ = selector => document.querySelector(selector);
const fmt = d => d.replaceAll('-', '.');
const uniq = values => [...new Set(values)];
const colors = ['#ff6535','#4c65cb','#1fa89a','#f6b34b','#9974d8','#94a1b3'];
const roles = {required:'필수', preferred:'우대',work:'담당 업무'};
const pages = {overview:'AI 인재 트렌드',companies:'기업별 역량 비교',jobs:'채용 공고'};
const paths = {
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.4',
  down:'m6 9 6 6 6-6',next:'m9 6 6 6-6 6',up:'m6 15 6-6 6 6',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  date:'M3 6q0-2 2-2h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2zM7 2v5M17 2v5M3 10h18',
  company:'M3 21h18M5 21V4q0-2 2-2h8q2 0 2 2v17m0-12h3v12M9 6h.5m3.5 0h.5M9 10h.5m3.5 0h.5M9 14h.5m3.5 0h.5M10 21v-3h2v3',
  stack:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  jobs:'M5 6h14q2 0 2 2v11q0 2-2 2H5q-2 0-2-2V8q0-2 2-2M8 6V3h8v3M3 11q9 4 18 0M12 11v4',
  sliders:'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z',
  reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7', close:'m6 6 12 12M6 18 18 6',
  arrow:'M5 12h14m-6-6 6 6-6 6',external:'M6 18 18 6M7 6h11v11',
  calendar:'M4 5h16v16H4zM7 3v5M17 3v5M4 11h16m-12 5 3 3 5-6',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  bookmark:'M6 3h12v18l-6-4-6 4z', check:'M4 12l5 5L20 6',
  chart:'M3 3v18h18M7 15l5-6 4 3 5-8',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'
};
function icon(name,size=17) {
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
}
const esc = value => String(value).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const standard = {month:'',company:'',skill:'',category:'',group:'',level:'',basis:'',state:''};
let state = {...standard}, page = 'overview', data, search = '', sort = 'deadline', savedOnly = false;
let chartMode = 'rank', expanded=false, chartExpanded=false;
const dialog = $('#panel');
const bookmarks = new Set();
try { JSON.parse(localStorage.getItem('stacklens:saved')||'[]').forEach(id=>bookmarks.add(id)); } catch {}
const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
const monthKey = job => (state.basis==='first' ? job.first : job.posted || job.first).slice(0,7);
const monthLabel = key => Number(key.slice(0,4))+'년 '+Number(key.slice(5))+'월';
function until(j) {
  if (!j.deadline) return Infinity;
  return (Date.parse(j.deadline.slice(0,10))-Date.parse(today()))/86400000;
}
function status(j) {
  const end = j.deadline && Date.parse(j.deadline+(j.deadline.length===10?'T23:59:59':':59')+'+09:00');
  if (j.status==='마감'||(end && end<Date.now())) return '마감';
  if (j.status==='미확인') return '미확인';
  return '모집 중';
}
function due(j) {
  if(status(j)!=='모집 중') return status(j);
  return j.deadline ? (until(j)===0?'오늘 마감':'D-'+until(j)) : j.status==='채용 시 마감'?j.status:'마감일 미공개';
}
const skillsOf = (j,level='') => level ? j.skills[level] : uniq(Object.values(j.skills).flat());
const pool = () => data.jobs.filter(j=>j.status!=='미확인');
const allSkills = jobs => uniq(jobs.flatMap(j=>skillsOf(j))).sort((a,b)=>a.localeCompare(b,'ko'));
const months = () => uniq(data.jobs.flatMap(j=>[j.first.slice(0,7),j.posted?.slice(0,7)]).filter(Boolean)).sort().reverse();
function matches(j) {
  return (!state.month||monthKey(j)===state.month)
    && (state.basis!=='posted'||j.posted)
    && (!state.company||j.company===state.company)
    && (!state.group||j.group===state.group)
    && (!state.category||j.category===state.category)
    && (!state.state||status(j)===state.state)
    && (!state.skill||skillsOf(j,state.level).includes(state.skill))
    && Object.entries(state).every(([k,v])=>!k.startsWith('extra')||!v||skillsOf(j,state.level).includes(v))
    && (!state.level||skillsOf(j,state.level).length>0);
}
function tally(rows,level=state.level) {
  const count = new Map();
  for (const j of rows) {
    for(const skill of skillsOf(j,level)) {
      if(!count.has(skill)) count.set(skill,{name:skill,total:0,required:0,preferred:0,work:0});
      const row=count.get(skill);
      row.total++;
      const role=level||Object.keys(roles).find(key=>j.skills[key].includes(skill));
      row[role]++;
    }
  }
  return [...count.values()].sort((a,b)=>b.total-a.total||b.required-a.required||b.preferred-a.preferred||a.name.localeCompare(b.name,'ko'));
}
function groups(rows,key) {
  const map = new Map();
  for(const j of rows) {
    const k=key(j);
    if(!map.has(k)) map.set(k,[]);
    map.get(k).push(j);
  }
  return [...map].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0],'ko'));
}
function button(action,label,cls='',value='',title='') {
  return '<button type="button" class="'+cls+'" data-action="'+action+'" data-value="'+esc(value)+'"'+(title?' aria-label="'+esc(title)+'" title="'+esc(title)+'"':'')+'>'+label+'</button>';
}
function dropdown(key,label,options,ico='',val=state[key]) {
  const list = [['',label],...options.map(o=>Array.isArray(o)?o:[o,o])];
  const current = list.find(o=>o[0]===val)?.[1]||label;
  return '<label class="select '+(val?'chosen':'')+'">'+(ico?icon(ico,16):'')+'<span>'+esc(current)+'</span>'+icon('down',14)+'<select aria-label="'+label+'" data-key="'+key+'">'+list.map(([v,l])=>'<option value="'+esc(v)+'" '+(val===v?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label>';
}
function renderHeader() {
  document.querySelectorAll('nav a').forEach(a=>{a.setAttribute('aria-current',a.hash==='#'+page?'page':'false')});
  $('#updated').textContent=fmt(data.updated)+' 업데이트';
  $('#heading').innerHTML='<h1>'+pages[page]+'</h1><div class="actions">'+dropdown('month','전체 기간',months().map(m=>[m,monthLabel(m)]),'date')+
   button('filters',icon('sliders')+'필터'+(Object.values(state).some(Boolean)?'<b>'+Object.values(state).filter(Boolean).length+'</b>':''),'control')+
   button('export',icon('download')+'<span>CSV 내보내기</span>','solid','','CSV 내보내기')+'</div>';
  const active=Object.entries(state).filter(([k,v])=>v&&k!=='month');
  const labels={first:'최초 확인월',posted:'게시일 확인 공고',...roles};
  $('#filters').innerHTML=active.length?active.map(([k,v])=>button('clear',esc(labels[v]||v)+icon('close',14),'chip',k)).join('')+button('reset',icon('reset',14)+'초기화','textbutton'):'';
}
const metrics = [
  ['분석 공고','jobs','건',rows=>rows.length,'#ff6438'],
  ['채용 기업','company','곳',rows=>uniq(rows.map(j=>j.company)).length,'#5674dc'],
  ['기술 · 역량','stack','개',rows=>tally(rows).length,'#16a78e'],
  ['모집 중','calendar','건',rows=>rows.filter(j=>status(j)==='모집 중').length,'#9765d9']
];
function spark(rows,metric,index) {
  const dates = uniq(rows.map(j=>j.first)).sort();
  if(dates.length<2) return '';
  const values=dates.map(d=>metric[3](rows.filter(j=>j.first<=d)));
  const max=Math.max(1,...values),points=values.map((value,i)=>[i*96/(values.length-1),36-31*value/max]);
  let line='M'+points[0].join(' ');
  for(let i=1;i<points.length;i++){
    let [x,y]=points[i], [px,py]=points[i-1], mid=(x+px)/2;
    line+=' C'+mid+' '+py+' '+mid+' '+y+' '+x+' '+y;
  }
  const hint='확인일별 누적 · '+dates.map((d,i)=>d.slice(5)+' '+values[i]).join(' / ');
  return '<svg class="spark" viewBox="0 0 100 42" role="img" aria-label="'+hint+'"><title>'+hint+'</title><defs><linearGradient id="area'+index+'" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".21"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path d="'+line+' L96 42 H0Z" fill="url(#area'+index+')"/><path d="'+line+'" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="96" cy="'+points.at(-1)[1]+'" r="2.7" fill="currentColor"/></svg>';
}
function renderMetrics(rows) {
  return '<div class="metrics">'+metrics.map((m,i)=>'<button data-action="metric" data-value="'+i+'" class="metric card" style="--color:'+m[4]+'"><span class="metricName">'+icon(m[1],17)+m[0]+'</span><span class="count">'+m[3](rows)+'<small>'+m[2]+'</small></span>'+spark(rows,m,i)+'</button>').join('')+'</div>';
}
function segmented(action,options,value) {
  return '<div class="seg">'+options.map(([k,l])=>'<button data-action="'+action+'" data-value="'+k+'" aria-pressed="'+(k===value)+'">'+l+'</button>').join('')+'</div>';
}
function legend() {
  return '<div class="legend">'+Object.entries(roles).map(([k,v])=>'<span class="'+k+'"><i></i>'+v+'</span>').join('')+'</div>';
}
const dot=color=>'<i class="dot" style="background:'+color+'"></i>';
function stackBars(rows) {
  const all=tally(rows);
  const items=chartExpanded?all:all.slice(0,7);
  return legend()+'<div class="bars">'+items.map((t,i)=>{
    const summary=Object.keys(roles).map(k=>roles[k]+' '+t[k]+'건').join(' · ');
    const segments=Object.keys(roles).filter(k=>t[k]).map(k=>'<i class="'+k+'" style="width:'+t[k]*100/all[0].total+'%"></i>').join('');
    return button('skill','<span class="rank">'+(i+1)+'</span><span class="skillName">'+esc(t.name)+'</span><span class="track">'+segments+'</span><strong>'+t.total+'<small>건</small></strong>','barRow',t.name,t.name+' · '+summary);
  }).join('')+'</div>';
}
function monthly(rows) {
  const byMonth=groups(rows,monthKey).sort(([a],[b])=>a.localeCompare(b));
  const maximum=Math.max(...byMonth.map(([,list])=>list.length));
  return '<div class="monthRows">'+byMonth.map(([k,list])=>{
    const top=tally(list).slice(0,3).map(t=>esc(t.name)+' '+t.total).join(' · ');
    const known=list.filter(j=>j.posted).length;
    return button('month','<span class="mHead">'+monthLabel(k)+'<strong>'+list.length+'건</strong></span><span class="track"><i class="required" style="width:'+list.length/maximum*100+'%"></i></span><span class="muted">'+(state.basis==='first'?'최초 확인 기준':'게시일 확인 '+known+'건 · 최초 확인 대체 '+(list.length-known)+'건')+'</span><span class="topSkills">'+top+'</span>','month',k);
  }).join('')+'</div>';
}
function ranking(rows) {
  const isRank=chartMode==='rank';
  return '<section class="card graph"><div class="title"><h2>'+(isRank?'기술 스택 수요':'월별 공고 추이')+'</h2>'+segmented('mode',[['rank','기술별'],['month','월별']],chartMode)+'</div>'+(isRank?stackBars(rows):monthly(rows))+'<div class="graphfoot">'+(isRank&&tally(rows).length>7?button('expandSkills',(chartExpanded?'접기':'전체 기술 보기')+icon(chartExpanded?'up':'next',14),'textbutton'):'')+button('info','집계 기준 '+icon('info',14),'textbutton')+'</div></section>';
}
function donut(rows) {
  let offset=0;
  const pieces=groups(rows,j=>j.group);
  const list=pieces.map(([key,jobs],i)=>{
    const percent=jobs.length/rows.length*100;
    const dash=Math.max(.1,percent-(pieces.length>1?.65:0));
    const color=colors[i%colors.length];
    const circle='<circle data-action="group" data-value="'+esc(key)+'" pathLength="100" cx="90" cy="90" r="73" fill="none" stroke="'+color+'" stroke-width="27" stroke-dasharray="'+dash+' '+(100-dash)+'" stroke-dashoffset="'+(-offset)+'"><title>'+esc(key)+' '+jobs.length+'건</title></circle>';
    offset+=percent;
    return {circle,row:button('group',dot(color)+'<span>'+esc(key)+'</span><b>'+jobs.length+'건</b><em>'+Math.round(percent)+'%</em>','group',key)};
  });
  return '<section class="card graph mix"><div class="title"><h2>직무별 분포</h2>'+button('jobs','공고 보기 '+icon('next',14),'textbutton')+'</div><div class="donut" role="img" aria-label="직무별 공고 비중"><svg viewBox="0 0 180 180">'+list.map(x=>x.circle).join('')+'</svg><div><span>전체 공고</span><strong>'+rows.length+'<small>건</small></strong></div></div><div class="groups">'+list.map(x=>x.row).join('')+'</div></section>';
}
const logos={'카카오':['k','#ffe244'],'카카오뱅크':['b','#ffe244'],'카카오모빌리티':['T','#202b43'],'네이버웹툰':['W','#00ce73'],'네이버클라우드':['N','#02c75a'],'네이버제트':['Z','#6464f8'],'LG AI연구원':['LG','#b31c50'],'크래프톤':['K','#222'],'LINE':['L','#02c75a'],'삼일PwC':['p','#e67430'],'당근':['D','#ff7425'],'넥슨':['N','#2683df'],'현대오토에버':['H','#002b65']};
function badge(company) {
 const [letter,bg]=logos[company]||[company[0],'#526886'];
 return '<i class="brand" style="background:'+bg+';color:'+(bg==='#ffe244'?'#252525':'white')+'">'+esc(letter)+'</i>';
}
function matrix(rows,byTime=false) {
 const blocks=byTime?groups(rows,monthKey).sort(([a],[b])=>b.localeCompare(a)):groups(rows,j=>j.company);
 const compact=page==='overview'&&!byTime;
 const names=tally(rows).map(t=>t.name);
 if(state.skill) names.unshift(state.skill);
 const cols=uniq(names).slice(0,expanded&&!compact?undefined:7);
 const body=blocks.slice(0,compact?5:undefined).map(([key,jobs])=>{
   const text=byTime?monthLabel(key):badge(key)+esc(key);
   const counts=tally(jobs);
   return '<tr><th>'+button(byTime?'period':'company',text,'entity',key)+'</th><td>'+jobs.length+'건</td>'+cols.map(name=>{
     const item=counts.find(t=>t.name===name);
     const title=key+' · '+name+' · '+(item?Object.keys(roles).map(k=>roles[k]+' '+item[k]).join(' / '):'0건');
     return '<td>'+(item?button('cell',item.total,'heat h'+Math.min(4,Math.ceil(4*item.total/jobs.length)),JSON.stringify([byTime?'month':'company',key,name]),title):'<span class="zero">–</span>')+'</td>';
   }).join('')+'</tr>';
 }).join('');
 return '<section class="card matrix"><div class="title"><h2>'+(byTime?'월별 기술 스택':'기업별 기술 스택')+'</h2>'+(compact?button('companies','전체 기업 보기 '+icon('next',14),'textbutton'):button('wide',(expanded?'상위 7개만':'전체 기술 보기')+icon(expanded?'up':'next',14),'textbutton'))+'</div><div class="scroller"><table><thead><tr><th>'+(byTime?'집계월':'기업명')+'</th><th>공고 수</th>'+cols.map(n=>'<th>'+button('skill',esc(n),'',n)+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div><div class="footnote">숫자는 언급 공고 수, 색은 '+(byTime?'해당 월':'기업')+' 내 언급 비율입니다.<span>낮음 <i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i> 높음</span></div></section>';
}
const nothing=()=>'<div class="empty">조건에 맞는 공고가 없습니다.'+button('reset','필터 초기화','control')+'</div>';
function jobsView(rows) {
 const list=rows.filter(j=>(!savedOnly||bookmarks.has(j.id))&&[j.company,j.title,j.group,j.required,j.preferred,j.work,...skillsOf(j)].join(' ').toLowerCase().includes(search.toLowerCase().trim()));
 const ord=j=>({'모집 중':0,'마감':1,'미확인':2})[status(j)];
 return list.sort((a,b)=>(sort==='deadline'?ord(a)-ord(b)||until(a)-until(b):0)||(b.posted||b.first).localeCompare(a.posted||a.first));
}
function jobRows(list) {
 return list.length?list.map(j=>'<div class="job">'+button('detail',badge(j.company)+'<span><span class="muted">'+esc(j.company)+' · '+esc(j.group)+' · '+esc(j.category)+'</span><strong>'+esc(j.title)+'</strong><span class="pills">'+skillsOf(j).slice(0,4).map(s=>'<small>'+esc(s)+'</small>').join('')+'</span></span><span class="deadline '+(status(j)==='모집 중'?'active':'')+'">'+due(j)+'<small>'+fmt((j.deadline||j.checked).replace('T',' '))+(j.deadline?'':' 확인')+'</small></span>','jobMain',j.id)+button('save',icon('bookmark',20),'save '+(bookmarks.has(j.id)?'marked':''),j.id,bookmarks.has(j.id)?'저장 취소':'공고 저장')+'</div>').join(''):nothing();
}
const currentRows=()=> (page==='jobs'&&state.state==='미확인'?data.jobs:pool()).filter(matches);
function refreshJobs() {
 const list=jobsView(currentRows());
 $('#total').textContent=list.length+'건';
 $('#results').innerHTML=jobRows(list);
}
function render() {
 if (!data) return;
 renderHeader();
 const rows=currentRows();
 const content=$('#content');
 if(page==='jobs') {
   content.innerHTML='<section class="card listings"><div class="controls"><label class="query">'+icon('search')+'<input placeholder="기업, 공고명, 역량 검색" aria-label="공고 검색" value="'+esc(search)+'"></label>'+dropdown('state','전체 상태',['모집 중','마감',['미확인','미확인 이력']])+button('saved',icon('bookmark')+'저장한 공고','control '+(savedOnly?'marked':''))+'</div><div class="title"><h2 id="total"></h2>'+segmented('sort',[['deadline','마감순'],['new','최신순']],sort)+'</div><div id="results"></div></section>';
   refreshJobs();
 } else if(!rows.length) content.innerHTML='<section class="card">'+nothing()+'</section>';
 else content.innerHTML=page==='overview'? renderMetrics(rows)+'<div class="charts">'+ranking(rows)+donut(rows)+'</div>'+matrix(rows)+matrix(rows,true):matrix(rows)+matrix(rows,true);
}
function show(title,body) {
 dialog.innerHTML='<div class="title"><h2 id="dialogHeading">'+esc(title)+'</h2>'+button('close',icon('close',22),'tool','','닫기')+'</div>'+body;
 if(!dialog.open) dialog.showModal();
 dialog.scrollTop=0;
}
function filters() {
 const options=[
 ['company','기업','전체 기업',uniq(pool().map(j=>j.company)).sort()],
 ['skill','기술 스택','전체 기술',allSkills(pool())],
 ['level','언급 위치','전체 항목',Object.entries(roles)],
 ['group','직무','전체 직무',uniq(pool().map(j=>j.group)).sort()],
 ['category','공고 유형','전체 유형',['인턴','산학장학생']],
 ['basis','집계 기준','게시월 또는 최초 확인월',[['first','최초 확인월'],['posted','게시일 확인 공고만']]],
 ['state','접수 상태','전체 상태',['모집 중','마감',...(page==='jobs'?['미확인']:[])]]];
 show('필터','<div class="options">'+options.map(([key,l,def,choices])=>'<div>'+l+dropdown(key,def,choices)+'</div>').join('')+'</div><div class="actions">'+button('reset','초기화','control')+button('apply','필터 적용','solid')+'</div>');
}
function detail(j) {
 const date=d=>d?fmt(d.replace('T',' ')):'미공개';
 const block=(name,value,key)=>'<h3>'+name+'</h3><p>'+esc(value)+'</p>'+(key?'<div class="pills">'+j.skills[key].map(s=>'<small class="'+key+'">'+esc(s)+'</small>').join('')+'</div>':'');
 show(j.company,'<div class="detail"><h2>'+esc(j.title)+'</h2><p>'+[j.group,j.category,j.type,due(j)].map(esc).join(' · ')+'</p>'+block('지원 조건과 일정',j.terms)+block('필수 역량',j.required,'required')+block('우대사항',j.preferred,'preferred')+block('담당 업무',j.work,'work')+block('경험 및 제출 자료',j.evidence)+'<p class="muted">게시 '+date(j.posted)+' · 최초 확인 '+date(j.first)+'<br>마감 '+date(j.deadline)+' · 최종 확인 '+date(j.checked)+' (한국 시간)</p></div><div class="actions">'+button('save',icon('bookmark')+(bookmarks.has(j.id)?'저장 취소':'공고 저장'),'control',j.id)+'<a class="solid" href="'+esc(j.url)+'" target="_blank" rel="noopener noreferrer">공고 원문 '+icon('external')+'</a></div>');
}
function info() {
 const base=pool(), known=base.filter(j=>j.posted).length;
 show('출처 및 집계 기준','<div class="detail"><h3>공개 채용 공고 '+data.jobs.length+'건</h3><p>공식 채용 페이지와 공공 채용 포털에서 확인한 국내 AI 인턴 및 산학장학생 표본입니다. 동일 공고의 재공지는 합치며, 접수 미확인 '+(data.jobs.length-base.length)+'건은 채용 공고의 미확인 이력에서만 볼 수 있습니다. 전체 시장을 대표하지 않습니다.</p><h3>월별 분류</h3><p>게시일이 있는 '+known+'건은 게시월, 나머지 '+(base.length-known)+'건은 최초 확인월 기준입니다. 필터에서 기준을 바꿀 수 있습니다. 요약 그래프는 선택한 공고를 최초 확인일 순으로 누적한 값입니다. 모집 중 그래프는 현재 모집 중인 공고만 누적합니다.</p><h3>기술별 집계</h3><p>한 공고에서 같은 기술은 한 번만 셉니다. 여러 항목에 나오면 필수, 우대, 담당 업무 순으로 분류합니다. 필수 항목의 선택지와 예시도 언급으로 세므로, 세부 요건은 공고 원문을 확인하세요. 항목 필터를 지정하면 해당 항목만 집계합니다.</p><h3>모집 상태</h3><p>한국 시간 기준으로 마감일을 반영합니다. 시각 미공개 시 해당 날짜까지 표시하며, 수시 채용은 마지막 확인 이후 종료될 수 있습니다. 저장한 공고는 이 브라우저에만 보관합니다.</p></div>');
}
function notify(message) {
 $('#toast').textContent=message;
 clearTimeout(notify.timer);
 notify.timer=setTimeout(()=>$('#toast').textContent='',3000);
}
function download() {
 const list=page==='jobs'?jobsView(currentRows()):currentRows();
 if(!list.length) return notify('내보낼 공고가 없습니다.');
 const keys=['company','title','category','type','group','posted','first','checked','deadline','terms','required','preferred','work','evidence','url'];
 const lines=[['집계월','접수 상태','기업','공고명','유형','세부 유형','직무','게시일','최초 확인','최종 확인','마감(KST)','지원 조건','필수','우대','담당 업무','경험 및 제출 자료','출처','필수 태그','우대 태그','업무 태그'],...list.map(j=>[monthKey(j),status(j),...keys.map(k=>j[k]),...Object.keys(roles).map(k=>j.skills[k].join(' | '))])];
 const csv=lines.map(line=>line.map(x=>'"'+String(x??'').replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n');
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
 a.download='StackLens-'+(state.month||data.updated)+'.csv'; a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function route() {
 page=Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'overview';
 if(page!=='jobs'&&state.state==='미확인') state.state='';
 dialog.close(); search='';savedOnly=false;expanded=false;render();window.scrollTo(0,0);
}
function goJobs(filter={}) {
 if(filter.skill&&state.skill&&state.skill!==filter.skill) {
   const extra=uniq([...Object.entries(state).filter(([k,v])=>k.startsWith('extra')&&v).map(([,v])=>v),state.skill]).filter(x=>x!==filter.skill);
   for(const k of Object.keys(state))if(k.startsWith('extra'))delete state[k];
   extra.forEach((s,i)=>state['extra'+i]=s);
 }
 Object.assign(state,filter);
 if(page==='jobs') route(); else location.hash='jobs';
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-action]');
 if(!el) return;
 const {action,value:v}=el.dataset;
 if(action==='retry') return loadData();
 if(!data) return;
 switch(action) {
 case 'info':return info();
 case 'export':return download();
 case 'filters':return filters();
 case 'close':return dialog.close();
 case 'apply':dialog.querySelectorAll('select').forEach(s=>state[s.dataset.key]=s.value);dialog.close();break;
 case 'reset':dialog.close();state={...standard};search='';savedOnly=false;break;
 case 'clear':state[v]='';break;
 case 'metric':
  if(v==='0')return goJobs();
  if(v==='1'){location.hash='companies';return;}
  if(v==='3')return goJobs({state:'모집 중'});
  chartMode='rank';chartExpanded=true;render();return $('.charts').scrollIntoView({behavior:'smooth'});
 case 'mode':chartMode=v;break;
 case 'month':state.month=v;chartMode='rank';break;
 case 'expandSkills':chartExpanded=!chartExpanded;break;
 case 'wide':expanded=!expanded;break;
 case 'companies':location.hash='companies';return;
 case 'skill':case 'company':case 'group':case 'period':return goJobs({[action==='period'?'month':action]:v});
 case 'cell':{const [k,key,skill]=JSON.parse(v);return goJobs({[k]:key,skill});}
 case 'jobs':return goJobs();
 case 'sort':sort=v;break;
 case 'saved':savedOnly=!savedOnly;break;
 case 'detail':return detail(data.jobs.find(j=>j.id===v));
 case 'save':
  if(bookmarks.has(v)) bookmarks.delete(v); else bookmarks.add(v);
  try {localStorage.setItem('stacklens:saved',JSON.stringify([...bookmarks]));} catch {notify('브라우저 저장소를 사용할 수 없습니다.');}
  if(dialog.open) detail(data.jobs.find(j=>j.id===v));
  return refreshJobs();
 }
 render();
});
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
document.addEventListener('change',e=>{
 if(!e.target.matches('select')||dialog.open) return;
 state[e.target.dataset.key]=e.target.value;render();
});
document.addEventListener('input',e=>{
 if(e.target.matches('.query input')){search=e.target.value;refreshJobs();}
});
window.addEventListener('hashchange',route);
$('[data-icon]').innerHTML=icon('info',19);
let previous='',lastCheck=0;
async function loadData() {
 lastCheck=Date.now();
 try {
  const r=await fetch('./data.json',{cache:'no-store'});
  if(!r.ok)throw Error(r.status);
  const raw=await r.text();
  const incoming=JSON.parse(raw);
  if(!Array.isArray(incoming.jobs))throw Error('데이터 형식');
  const stamp=raw+incoming.jobs.map(status).join()+today();
  if(previous===stamp) {$('#updated').textContent=fmt(data.updated)+' 업데이트';return;}
  previous=stamp; data=incoming; render();
 } catch(err) {
  console.error(err);
  if(!data) $('#content').innerHTML='<div class="card empty">데이터를 불러오지 못했습니다.'+button('retry','다시 시도','control')+'</div>';
  $('#updated').textContent=data?'이전 데이터 · '+fmt(data.updated):'연결 실패';
 }
}
route();loadData();
setInterval(()=>{if(!document.hidden)loadData();},300000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-lastCheck>60000)loadData()});
