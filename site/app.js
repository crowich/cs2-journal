const db=window.JOURNAL_DB,$=s=>document.querySelector(s),P=db.players.filter(p=>p.id),T=(a,b)=>en?b:a,e=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),name=id=>e(P.find(p=>p.id===id)?.name||id)
let en=false,page=0,id=P[0].id,mode='',group='',map='',mi=0,ri=0,clock,ms=[],D=[],period=0
const tab=()=>T(['Состав','Игроки','Матчи','Аналитика','Тренер','Тактики'],['Roster','Players','Matches','Analysis','Coach','Playbook'])
const btn=(a,b,c='')=>'<button class="'+c+'" onclick="'+e(a)+'">'+b+'</button>',go=n=>{matchScreen='list';page=n;draw();scrollTo(0,0)},profile=i=>{rosterSelection=P.indexOf(db.players[i]);go(0)},opt=(items,v,action)=>'<select onchange="'+action+'">'+items.map(([a,b])=>'<option value="'+e(a)+'" '+(String(a)===String(v)?'selected':'')+'>'+e(b)+'</option>').join('')+'</select>'
const title=x=>'<h2>'+x+'</h2>',box=x=>'<div class="panel">'+x+'</div>',tiles=xs=>'<div class="tiles">'+xs.map(([a,b])=>'<div class="tile"><p>'+a+'</p><b>'+b+'</b></div>').join('')+'</div>',table=(h,rs)=>box('<table><tr>'+h.map(x=>'<th>'+x+'</th>').join('')+'</tr>'+rs.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</table>'),empty=()=>box('<h3>'+T('Пока нет матчей','No matches yet')+'</h3><p>'+T('Измените фильтры или добавьте демку через агента.','Change filters or add a demo through your agent.')+'</p>'+guide()),guide=()=>'<a href="https://github.com/crowich/cs2-journal#readme">'+T('Как добавить матч ↗','How to add matches ↗')+'</a>'
const sum=(list,s)=>{let x={};for(let m of list)for(let r of m.rounds)for(let [k,v] of Object.entries(r.stats[s]||{}))x[k]=(x[k]||0)+v;return new Proxy(x,{get:(o,k)=>k==='periodScore'?rating(s,'9999',list,Infinity).score:o[k]||0})}
const round=Math.round,ov=x=>x.periodScore,kd=x=>x.d?(x.k/x.d).toFixed(2):x.k?'∞':'—',pct=(a,b)=>b?round(a/b*100)+'%':'—',adr=x=>x.n?(x.damage/x.n).toFixed(1):'—'
// db.matches ordered by session and match order, newest first. External data never enters this calculation.
const weights=[25,20,15,10,10,10,5,5]
const attributeNames=()=>T(['Фраги за раунд','Урон','Первые дуэли','Размены','Мультикиллы','Выживаемость','Ассисты','Гранаты'],['Kills per round','Damage','Openings','Trades','Multikills','Survival','Assists','Utility'])
const metrics=x=>[x.k,x.damage,x.op-x.fd,x.tr,x.multi,x.survive,x.a,x.ud,x.goodflash-x.badflash]
const core=v=>weights.reduce((sum,w,i)=>sum+w*v[i],0)/100
const grade=v=>Math.min(99,round(v))
function comparison(m,s){
 const x=m.lobby?.[s], eligible=y=>y&&y.n>0&&2*y.n>=m.rounds.length
 if(!eligible(x))return null
 const others=Object.entries(m.lobby).filter(([id,y])=>id!==s&&eligible(y)).map(([,y])=>y)
 if(!others.length)return null
 // Cross products keep equal rates tied even with unequal round counts.
 const results=metrics(x).map((value,i)=>50+50*others.reduce((a,y)=>{
  const diff=value*y.n-metrics(y)[i]*x.n
  const rank=Math.sign(diff)
  if(i>=2)return a+rank
  // One extra kill or 100 extra HP per round saturates the margin component.
  const margin=diff/(x.n*y.n*(i===0?1:100))
  return a+(rank+Math.max(-1,Math.min(1,margin)))/2
 },0)/others.length)
 const ranks=[...results.slice(0,7),(results[7]+results[8])/2]
 return {m,x,ranks,points:core(ranks),peers:others.length}
}
function rating(s,until='9999',games=db.matches,limit=20){
 const rows=[],seen=new Set()
 for(const m of games){
  if(m.session>until||!m.players.includes(s)||seen.has(m.id))continue
  seen.add(m.id)
  const row=comparison(m,s)
  if(row)rows.push(row)
  if(rows.length===limit)break
 }
 const count=rows.length,n=rows.reduce((a,r)=>a+r.x.n,0)
 if(!n)return {score:'—',pot:'—',count,n,attributes:[],rows}
 const ordered=rows.map(r=>r.points).sort((a,b)=>a-b)
 const median=(ordered[Math.floor((count-1)/2)]+ordered[Math.floor(count/2)])/2
 // The same robust weight applies to all eight attributes. Period awards stay raw.
 for(const row of rows){
  const gap=Math.abs(row.points-median)
  row.weight=row.x.n*(limit===20&&count>=3&&gap>15?15/gap:1)
 }
 const total=rows.reduce((a,r)=>a+r.weight,0)
 const means=rows[0].ranks.map((_,i)=>rows.reduce((a,r)=>a+r.ranks[i]*r.weight,0)/total)
 const pot=count>=4?grade(ordered[Math.ceil(.75*count)-1]):'—'
 return {score:grade(core(means)),pot,count,n,median,total,attributes:means.map(grade),rows}
}
const overall=s=>rating(s).score,potential=s=>rating(s).pot
function form(s,until='9999',games=db.matches){
 const {rows,count}=rating(s,until,games,5)
 if(!count)return {score:'—',count,rows}
 // Split the half-weight discount evenly among ties at either end.
 const points=rows.map(r=>r.points),lo=Math.min(...points),hi=Math.max(...points)
 const total=count<3?count:count-1
 for(const row of rows){
  row.weight=1
  if(count>=3)for(const edge of [lo,hi]){
   if(row.points===edge)row.weight-=.5/points.filter(v=>v===edge).length
  }
 }
 const score=round(rows.reduce((sum,r)=>sum+r.points*r.weight,0)/total)
 return {score,count,rows,total}
}
const formText=f=>f.count?f.score+'/100':'—'
function formDetails(f){
 if(!f.count)return ''
 return '<details><summary>'+T('Форма за последние игры','Recent form')+' · '+f.count+'/5</summary><p>'+
 T('Последние пять игр. От трёх игр лучший и худший результаты получают половину обычного веса. При равенстве снижение делится поровну.','Last five games. From three games onward the highest and lowest scores get half weight. Ties share the reduction.')+'</p>'+
 table([T('Сессия','Session'),T('Карта','Map'),T('Балл','Score'),T('Вес','Weight')],f.rows.map(({m,points,weight})=>[e(m.session),e(m.map)+' #'+e(m.order??m.id),points.toFixed(2),(100*weight/f.total).toFixed(1)+'%']))+'</details>'
}
function opponents(list){
 const entries=list.filter(m=>db.opponents?.[m.id])
 if(!entries.length)return ''
 return title(T('Соперники · CSStats','Opponents · CSStats'))+'<p>'+T('Среднее ADR пяти соперников в конкретной игре. Только для справки, без влияния на карточки.','Mean ADR of the five opponents in each game. Context only, no impact on cards.')+'</p>'+table(['Session','Map','Score','ADR','CSStats'],entries.map(m=>{
 const o=db.opponents[m.id]
 return [e(m.session),e(m.map),score(m).join(' : '),(o.adr.reduce((a,b)=>a+b,0)/o.adr.length).toFixed(1),'<a href="https://csstats.gg/match/'+e(o.match)+'" target="_blank" rel="noreferrer">'+T('Табло','Scoreboard')+' ↗</a>']
 }))
}
const icons=['M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','M16 21v-2a5 5 0 0 0-5-5H8a5 5 0 0 0-5 5v2 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M17 4q6 3 0 7 M18 14q4 1 4 6','M3 5h18v14H3z M10 9l5 3-5 3z','M4 20v-7 M12 20V4 M20 20V9','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 1v6 M12 17v6 M1 12h6 M17 12h6','M2 5l7-2 6 2 7-2v16l-7 2-6-2-7 2z M9 3v16 M15 5v16','M9 5l7 7-7 7','M6 3h12v5a6 6 0 0 1-12 0z M6 5H2q0 7 5 7 M18 5h4q0 7-5 7 M12 14v6 M7 21h10']
const icon=i=>'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[i]+'"/></svg>'
const avatar=p=>'<span class="avatar" aria-hidden="true">'+e(p.name.slice(0,2).toUpperCase())+(p.avatar?'<img alt="" src="'+e(p.avatar)+'" onerror="this.remove()">':'')+'</span>'
const identity=p=>'<span class="ident">'+avatar(p)+'<span><strong>'+e(p.name)+'</strong><small>'+e(p.role)+'</small></span></span>'
function plot(f,i,s){
 const data=f.rows.slice().reverse().map(({m})=>({m,points:form(s,'9999',db.matches.slice(db.matches.indexOf(m))).score}))
 if(!data.length)return '<span class="plot"></span>'
 const pts=data.map(({points},j)=>[data.length===1?150:18+264*j/(data.length-1),55-points*.48])
 const line='M'+pts.join(' L')
 return '<svg class="plot" viewBox="0 0 300 65" preserveAspectRatio="none" role="img"><title>'+data.map(r=>e(r.m.map)+' '+round(r.points)).join(' → ')+'</title><defs><linearGradient id="area'+i+'" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".3"/><stop offset="1" stop-color="currentColor" stop-opacity=".02"/></linearGradient></defs><path d="'+line+' V66 H'+pts[0][0]+'Z" fill="url(#area'+i+')"/><path d="'+line+'" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>'+pts.map(([x,y],j)=>'<circle cx="'+x+'" cy="'+y+'" r="'+(j===pts.length-1?4.8:3.5)+'"/>').join('')+'</svg>'
}
let rosterSelection=-1
function portrait(p,i){
 return '<span class="roster-art" aria-hidden="true"><span>'+e(p.name.slice(0,2).toUpperCase())+'</span>'+
 (i<4?'<i style="--portrait-x:'+i*100/3+'%"></i>':'')+'</span>'
}
function card(p,i){
 return '<button class="card" type="button" aria-expanded="'+(rosterSelection===i)+'" aria-controls="roster-profile" onclick="toggleRoster('+i+')">'+portrait(p,i)+
 '<span class="card-label"><span><small>'+e(p.role)+'</small><strong>'+e(p.name)+'</strong></span><span class="card-rating"><small>OVR</small><b>'+overall(p.id)+'</b></span></span></button>'
}
function toggleRoster(i){
 rosterSelection=rosterSelection===i?-1:i
 if(rosterSelection>=0)id=P[i].id
 const panel=$('#roster-profile')
 document.querySelectorAll('.roster .card').forEach((card,j)=>card.setAttribute('aria-expanded',String(j===rosterSelection)))
 if(rosterSelection>=0)panel.firstElementChild.innerHTML=rosterProfile()
 panel.inert=rosterSelection<0
 panel.classList.toggle('is-open',rosterSelection>=0)
}
function playerSkills(roll){
 if(!roll.attributes.length)return []
 const [kills,damage,opening,trades,multi,survival,assists,utility]=roll.attributes
 return [
  [T('Стрельба','Shooting'),round((kills+multi)/2)],
  [T('Урон','Damage'),damage],
  [T('Первые дуэли','Opening duels'),opening],
  [T('Командная игра','Team play'),round((trades+assists)/2)],
  [T('Гранаты','Utility'),utility],
  [T('Выживаемость','Survival'),survival]
 ]
}
function skillOverview(roll){
 const skills=playerSkills(roll).sort((a,b)=>b[1]-a[1])
 if(!skills.length)return ''
 const bars=skills.map(([label,value])=>
  '<div class="skill"><div>'+label+'<b>'+value+'</b></div><div class="skill-track"><i style="width:'+value+'%"></i></div></div>'
 ).join('')
 return '<section class="skill-section"><h2>'+T('Сильные стороны и зоны роста','Strengths and opportunities')+'</h2>'+
  '<p>'+T('50 — середина лобби · по матчам рейтинга','50 is the lobby midpoint · rated games')+'</p>'+
  '<div class="skills">'+bars+'</div></section>'
}
function rosterProfile(){
 const p=P[rosterSelection],list=ms.filter(m=>m.players.includes(p.id))
 const x=sum(list,p.id),f=form(p.id),roll=rating(p.id)
 const wins=list.filter(m=>resultOf(m)==='win').length
 const facts=[['K/D',kd(x)],['ADR',adr(x)],['HS%',pct(x.hs,x.k)],[T('Победы','Wins'),pct(wins,list.length)]]
 let change=''
 if(roll.count>1){
  const previous=rating(p.id,'9999',db.matches.slice(db.matches.indexOf(roll.rows[0].m)+1))
  const delta=roll.score-previous.score
  change='<small class="rating-change '+(delta<0?'bad':delta>0?'good':'')+'">'+
   (delta>0?'+':'')+delta+' '+T('за игру','last game')+'</small>'
 }
 const recent=list.slice(0,5).map(m=>btn('page=2;inspectMatch('+ms.indexOf(m)+')',
  '<span>'+e(mapName(m.map))+'</span><b class="'+resultOf(m)+'">'+score(m).join(' : ')+'</b>'+icon(6),'recent-game')).join('')
 return '<div class="roster-content"><section class="roster-hero" aria-labelledby="roster-name">'+portrait(p,rosterSelection)+
  '<div class="roster-stats"><div class="roster-player"><h2 id="roster-name">'+e(p.name)+'</h2>'+
  '<div class="profile-rating"><small>OVR</small><b>'+roll.score+'</b>'+change+'</div></div>'+
  '<div class="roster-facts">'+facts.map(([label,value])=>'<div><small>'+label+'</small><b>'+value+'</b></div>').join('')+'</div>'+
  (f.count?'<div class="roster-form"><small>'+T('Форма','Form')+' · '+formText(f)+'</small>'+plot(f,'roster',p.id)+'</div>':'')+'</div>'+
  '<div class="recent-player"><h3>'+T('Последние матчи','Recent matches')+'</h3>'+
  (recent||T('Нет игр по выбранным фильтрам','No games match the filters'))+'</div></section>'+
  skillOverview(roll)+
  '<details class="roster-details"><summary>'+T('Подробная статистика','Detailed stats')+'</summary>'+profilePage(true)+'</details></div>'
}
function pickMember(s){id=s;draw()}
function switches(){
 return '<div class="switches">'+P.map(p=>btn("pickMember('"+p.id+"')",avatar(p)+e(p.name),'row '+(id===p.id?'on':''))).join('')+'<a href="https://steamcommunity.com/profiles/'+id+'" target="_blank" rel="noreferrer">Steam ↗</a></div>'
}
function resetFilters(){resultFilter="";heightMode=0;mode=map=group='';period=mi=ri=0;draw()}
function heading(label){
 return '<div class="heading"><div><span class="tag">'+e(db.name)+'　/　CS2</span><h1>'+label+'</h1></div>'+(page===5?'':'<details class="filter-menu"><summary>'+T('Фильтры','Filters')+((mode||group||map||period)?' · '+[mode,group,map,period].filter(Boolean).length:'')+'</summary>'+filters()+'</details>')+'</div>'
}
function filters(){
 return '<div class="row filters">'+opt([['',T('Все режимы','All modes')],...['FACEIT','Premier','MM','Wingman'].map(x=>[x,x])],mode,'mode=this.value;mi=ri=0;draw()')+opt([['',T('Все группы','All parties')],['solo','Solo'],['stack',T('Команда 2+','Team 2+')]],group,'group=this.value;mi=ri=0;draw()')+opt([['',T('Все карты','All maps')],...[...new Set(db.matches.map(m=>m.map))].map(x=>[x,mapName(x)])],map,'map=this.value;mi=ri=0;draw()')+opt([[0,T('Всё время','All time')],[1,T('День','Day')],[7,T('Неделя','Week')],[30,T('30 дней','30 days')]],period,'period=+this.value;mi=ri=0;draw()')+((mode||map||group||period)?btn('resetFilters()',T('Сбросить','Reset')):'')+'</div>'
}
function score(m){let w=m.rounds.filter(r=>r.win).length;return [w,m.rounds.length-w]}
const mapName=k=>({de_cbble:'Cobblestone',de_dust2:'Dust II'}[k]||k.replace(/^(cs|de)_/,'').replace(/^./,c=>c.toUpperCase()))
function art(k){
 const [sky,light,shade,base]=({de_anubis:['#80cbec','#ffdb95','#b46d44','#5d433f'],de_ancient:['#98d5d4','#aeb677','#537158','#253d37'],de_cbble:['#b5cce6','#bbb2af','#797481','#39384c'],cs_office:['#b1cef3','#ebe8db','#8495ab','#425269'],de_mirage:['#99d6ff','#ffd397','#c97958','#664852']}[k]||['#b2ceec','#e8c291','#a67760','#554340'])
 const scene=k==='de_anubis'?'M9 55V12H6V7H28V12H25V55 M70 55V17H66V12H89V17H85V55 M37 49L45 22H60L66 49':k==='de_ancient'?'M9 55V42H18V32H29V24H38V14H64V24H74V32H84V42H94V55':k==='de_cbble'?'M7 52V9H14V14H20V9H26V14H32V9H38V32H64V16H70V21H76V16H82V21H88V16H94V52':k==='cs_office'?'M4 55V7L62 15V55 M68 55V22H97V55':'M0 55V21H12V15H33V55 M63 55V6H82V19H100V55'
 return '<svg class="art" viewBox="0 0 100 56" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="100" height="56" fill="'+sky+'"/><circle cx="53" cy="12" r="7" fill="#fff5c9"/><path fill="'+shade+'" d="M0 33L25 20 46 36 83 21 100 31V56H0Z"/><path fill="'+light+'" d="'+scene+'"/><path fill="'+shade+'" d="M23 56V15L33 19V53 M75 56V21L87 25V56 M0 49L100 43V56H0Z"/><path fill="'+base+'" d="M0 39L41 49 30 56H0 M100 33L65 50 72 56H100 M44 47V37a6 6 0 0 1 12 0V47Z"/>'+(k==='cs_office'?'<path stroke="#647696" stroke-width="5" d="M6 18L60 23 M6 28L60 32 M6 38L60 41"/>':'')+'</svg>'
}
function history(list){
 return list.length?'<div class="block">'+list.map(m=>{
 const [a,b]=score(m),win=a>b,tie=a===b
 return btn('page=2;inspectMatch('+ms.indexOf(m)+')',art(m.map)+'<span class="meta"><strong>'+e(mapName(m.map))+'</strong><small>'+e(m.mode)+' · '+e(m.session.slice(0,10).split('-').reverse().join('.'))+'</small></span><span class="people">'+m.players.map(s=>avatar(P.find(p=>p.id===s))).join('')+'</span><span class="result '+(tie?'muted':win?'good':'bad')+'">'+a+' : '+b+'<i>'+(tie?'D':win?'W':'L')+'</i></span>'+icon(6),'game')
 }).join('')+'</div>':empty()
}
let matchScreen='list', resultFilter='', listScroll=0
function resultOf(m){
 const [a,b]=score(m)
 return a>b?'win':a<b?'loss':'tie'
}
function resultLabel(key){
 return {win:T('Победа','Win'),loss:T('Поражение','Loss'),tie:T('Ничья','Draw')}[key]
}
function matchDate(m){
 return new Date(m.session.slice(0,10)+'T12:00:00').toLocaleDateString(en?'en-GB':'ru-RU',{day:'numeric',month:'long',year:'numeric'})
}
function matchList(){
 const options=[['',T('Все','All')],['win',T('Победы','Wins')],['loss',T('Поражения','Losses')],['tie',T('Ничьи','Draws')]]
 const tabs=options.map(([key,label])=>{
  const count=key?ms.filter(m=>resultOf(m)===key).length:ms.length
  if(!count&&key&&key!==resultFilter)return ''
  return '<button aria-pressed="'+(resultFilter===key)+'" onclick="filterResults(this.value)" value="'+key+'">'+label+' <small>'+count+'</small></button>'
 }).join('')
 let date='',rows=''
 for(const [index,m] of ms.entries()){
  const result=resultOf(m)
  if(resultFilter&&result!==resultFilter)continue
  if(date!==matchDate(m)){
   date=matchDate(m)
   rows+='<h2 class="match-date">'+e(date)+'</h2>'
  }
  rows+=btn('inspectMatch('+index+')',art(m.map)+
   '<span class="game-name"><strong>'+e(mapName(m.map))+'</strong><small>'+e(m.mode)+' · '+m.players.map(name).join(', ')+'</small></span>'+
   '<span class="game-score '+result+'"><b>'+score(m).join(' : ')+'</b><small>'+resultLabel(result)+'</small></span>'+icon(6),'journal-game')
 }
 return '<div class="segments">'+tabs+'</div>'+(rows||'<div class="no-games">'+T('По этим фильтрам матчей нет.','No games match these filters.')+btn('resetFilters()',T('Показать все','Show all'))+'</div>')
}
function filterResults(value){
 resultFilter=value
 draw()
}
function inspectMatch(index){
 listScroll=window.scrollY
 mi=index
 ri=heightMode=0
 matchScreen='summary'
 draw()
 scrollTo(0,0)
}
function backToList(){
 reviewContext=null
 matchScreen='list'
 draw()
 scrollTo(0,listScroll)
}
function openCoach(player,session){
 id=player
 coachSession=session
 coachSide=''
 go(4)
}
function matchSummary(m){
 const result=resultOf(m)
 const rows=m.players.map(s=>{
  const x=sum([m],s)
  return [name(s),x.k,x.d,x.a,adr(x),pct(x.hs,x.k)]
 })
 const notes=m.notes.map(n=>btn('openMatch(mi,'+(n.round-1)+')',
  '<b>'+name(n.player)+' · '+T('Раунд ','Round ')+n.round+' ↗</b><span>'+e(en?n.en:n.ru)+'</span>','match-note')).join('')
 return '<section class="match-summary"><div><small>'+e(matchDate(m))+' · '+e(m.mode)+'</small><h1>'+e(mapName(m.map))+'</h1></div>'+
  '<div class="game-score '+result+'"><b>'+score(m).join(' : ')+'</b><small>'+resultLabel(result)+'</small></div></section>'+
  btn('openMatch(mi,0)',T('▶ Смотреть повтор','▶ Watch replay'),'watch')+
  '<div class="row">'+m.players.map(s=>btn("openCoach('"+s+"','"+m.session+"')",T('Тренер · ','Coach · ')+name(s)+' ↗','back-link')).join('')+'</div>'+
  title(T('Игроки команды','Team players'))+
  '<div class="match-players">'+rows.map(([player,kills,deaths,assists,damage,headshots])=>
   '<article><strong>'+player+'</strong><dl>'+
   [[T('Убийства','Kills'),kills],[T('Смерти','Deaths'),deaths],[T('Помощь','Assists'),assists],[T('Урон за раунд','Damage per round'),damage],[T('В голову','Headshots'),headshots]]
    .map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('')+
   '</dl></article>').join('')+'</div>'+
  clipList(m)+title(T('Выбрать раунд','Choose a round'))+
  '<div class="round-list">'+m.rounds.map((r,j)=>btn('openMatch(mi,'+j+')','<b>'+T('Раунд ','Round ')+(j+1)+'</b><small>'+e(r.side)+' · '+fmt(duration(r))+'</small><span class="'+(r.win?'good':'bad')+'">'+resultLabel(r.win?'win':'loss')+' ›</span>','round-choice')).join('')+'</div>'+
  (notes?title(T('Разбор эпизодов','Round notes'))+notes:'')+
  (m.sources.length?'<details><summary>'+T('Источники','Sources')+'</summary>'+m.sources.map(a=>'<a rel="noreferrer" href="'+e(a.url)+'">'+e(a.label)+' ↗</a>').join(' · ')+'</details>':'')
}
function summaryPanel(){
 const games=ms.length,w=ms.filter(m=>score(m)[0]>score(m)[1]).length,l=ms.filter(m=>score(m)[0]<score(m)[1]).length
 const palette=['#84dfbe','#ff6036','#515257']
 const ring=games?'conic-gradient('+palette[0]+' '+100*w/games+'%,'+palette[1]+' 0 '+100*(w+l)/games+'%,'+palette[2]+' 0)':'#292937'
 return '<section class="block"><div class="row between"><h2>'+T('Результаты','Results')+'</h2><small>'+ms.reduce((a,m)=>a+m.rounds.length,0)+' '+T('раундов','rounds')+'</small></div><div class="summaryBody"><div class="donut" style="background:'+ring+'"><span>'+pct(w,games)+'<small>'+T('Побед','Win rate')+'</small></span></div><div class="legend"><div>'+T('Матчи','Matches')+'<b>'+games+'</b></div>'+[w,l,games-w-l].map((v,i)=>'<div><i style="background:'+palette[i]+'"></i>'+T(['Победы','Поражения','Ничьи'],['Wins','Losses','Draws'])[i]+'<b>'+v+'</b></div>').join('')+'</div></div></section>'
}
function home(){
 if(rosterSelection>=0)id=P[rosterSelection].id
 return '<section class="roster">'+heading(T('Состав','Roster'))+'<div class="cards">'+P.map(card).join('')+'</div>'+
 '<div id="roster-profile" class="roster-profile'+(rosterSelection>=0?' is-open':'')+'"'+(rosterSelection<0?' inert':'')+'><div>'+(rosterSelection>=0?rosterProfile():'')+'</div></div></section>'+
 '<div class="dashboard"><div class="block"><div class="row between"><h2>'+T('Последние матчи','Recent matches')+'</h2>'+btn('go(2)',T('Все матчи →','All matches →'),'link')+'</div>'+history(ms.slice(0,3))+'</div><div class="side">'+summaryPanel()+overview()+'</div></div>'
}
function sessions(list){return [...new Set(list.map(m=>m.session))].sort()}
function profilePage(embedded=false){
 let list=ms.filter(m=>m.players.includes(id)),x=sum(list,id),ss=sessions(list),attrs=attributeNames()
 let roll=rating(id),recent=form(id),head=embedded?'':switches()
 const pl=P.find(p=>p.id===id)||{name:id,role:''}
 if(!x.n)return head+empty()
 let gun=Object.keys(x).filter(k=>k.startsWith('shot/')).map(k=>[e(k.slice(5)),x[k],x['gun/'+k.slice(5)]])
 let hist=ss.map(s=>{let z=rating(id,s);return [e(s),form(id,s).score,z.score,...z.attributes]})
 if(!embedded)head+='<section class="hero reveal" style="--i:0"><div class="hero-id">'+avatar(pl)+'<div><h1>'+e(pl.name)+'</h1><small class="tag">'+e(pl.role)+'　·　'+list.length+' '+T('матчев','matches')+'</small></div></div><div class="hero-ovr"><b>'+roll.score+'</b><small>OVR · '+roll.count+'/20 '+T('игр','games')+'</small><div class="hero-progress"><i style="width:'+roll.score+'%"></i></div></div><div class="hero-facts">'+[[formText(recent),T('Форма','Form')+' · '+recent.count+'/5'],[potential(id),'P75'],[kd(x),'K/D'],[adr(x),'ADR'],[pct(x.hs,x.k),'HS%'],[x.clutchwin+'/'+x.clutch,T('Клатчи','Clutches')]].map(([v,k])=>'<div><b>'+v+'</b><small>'+k+'</small></div>').join('')+'</div></section>'
 head+='<details class="fold"><summary>'+T('Из чего состоят оценки','Skill breakdown')+'</summary><p>'+T('Стрельба — среднее баллов за фраги и мультикиллы. Командная игра — среднее за размены и ассисты.','Shooting averages kills and multikills. Team play averages trades and assists.')+'</p><section><h2>'+T('Атрибуты','Attributes')+'</h2><p>'+roll.n+' '+T('раундов в OVR','OVR rounds')+' · 50 — '+T('середина лобби','lobby midpoint')+'</p>'+roll.attributes.map((v,i)=>'<div class="attr"><div class="row between"><span>'+attrs[i]+' <small>· '+weights[i]+'%</small></span><b>'+v+'<small>+'+(v*weights[i]/100).toFixed(1)+' '+T('вклад','pts')+'</small></b></div><div class="bar"><div style="width:'+v+'%"></div></div></div>').join('')+'</section></details>'
 if(embedded)head+=tiles([['P75',potential(id)],[T('Клатчи','Clutches'),x.clutchwin+'/'+x.clutch]])
 head+=formDetails(recent)
 head+='<details class="fold reveal"><summary>'+T('Как посчитан OVR','How OVR is computed')+' · '+roll.count+' '+T('игр','games')+'</summary>'+breakdown(roll)+'</details>'
 head+='<details class="fold reveal"><summary>'+T('Механика','Mechanics')+'</summary>'+[['K / D / A',[x.k,x.d,x.a].join(' / ')],['HS',pct(x.hs,x.k)],['KAST',pct(x.kast,x.n)],['Opening',x.op+' / '+x.fd],[T('Выстрелы на скорости >80','Shots at speed >80'),pct(x.moving,x.shots)],[T('Переводы за ≤2 с','Switches ≤2 s'),x.switch],[T('Средний угол','Mean yaw change'),x.switch?round(x.angle/x.switch)+'°':'—'],[T('Между попаданиями','Between hits'),x.switch?round(x.delay*1000/64/x.switch)+' ms':'—'],[T('Союзник при смерти','Ally at death'),x.sample?round(x.near/x.sample)+' u':'—'],[T('Рекорд фрагов','Kill record'),Math.max(...list.map(m=>sum([m],id).k))],['XP',10*x.n+20*x.win],[T('Уровень','Level'),1+Math.floor((10*x.n+20*x.win)/500)]].map(([a,b])=>'<p class="row between">'+a+'<b>'+b+'</b></p>').join('')+'</details>'
 let guns=gun.slice().sort((a,b)=>b[2]-a[2]).slice(0,5),gmax=Math.max(1,...gun.map(g=>g[2]))
 head+='<details class="fold reveal"><summary>'+T('Оружие и гранаты','Weapons & utility')+'</summary><div>'+guns.map(([w,sh,kl])=>'<div class="attr"><div class="row between"><span>'+w+'</span><b>'+kl+'<small> / '+sh+' '+T('выстрелов','shots')+'</small></b></div><div class="bar"><div style="width:'+round(kl/gmax*100)+'%"></div></div></div>').join('')+'</div>'+tiles([['Flash · '+T('враги','enemy'),x.enemy],['Flash · '+T('свои','team'),x.ally],['Flash · self',x.self],['HE + Fire',x.ud]])+table(['Utility','Smoke','HE','Flash','Fire','Decoy'],[[T('Броски','Throws'),x['util/smokegrenade'],x['util/hegrenade'],x['util/flashbang'],x['util/molotov']+x['util/incgrenade'],x['util/decoy']]])+'</details>'
 head+='<details class="fold"><summary>'+T('Динамика после сессий','After each session')+'</summary><div class="spark">'+hist.map(h=>'<div style="height:'+h[1]+'px">'+h[1]+'</div>').join('')+'</div>'+table(['Session',T('Форма','Form'),'OVR',...attrs],hist.slice(-5))+(hist.length>5?'<details class="fold"><summary>'+T('Все сессии','All sessions')+' · '+hist.length+'</summary>'+table(['Session',T('Форма','Form'),'OVR',...attrs],hist)+'</details>':'')+'</details>'
 head+='<details class="fold reveal"><summary>'+T('Ранги и рекорды','Ranks & records')+'</summary>'+extra(list,x)+'</details>'
 head+='<details class="fold reveal"><summary>'+T('История матчей','Match history')+' · '+list.length+'</summary>'+history(list)+'</details>'
 let opp=list.filter(m=>db.opponents?.[m.id])
 if(opp.length)head+='<details class="fold reveal"><summary>'+T('Соперники','Opponents')+' · CSStats</summary>'+opponents(list)+'</details>'
 return head
}
function extra(list,x){
 let points=list.flatMap(m=>m.rounds.map((r,j)=>[m,j,r.stats[id]]).filter(a=>a[2])),cl=points.filter(a=>a[2].clutch)
 let top=Math.max(...points.map(a=>a[2].k||0)),badges=[top>=4?'4K+':'',x.clutchwin?'Clutch':'',x['gun/awp']>=10?'Sniper':'',x.tr>=5?'Trade':'',x.op>=5?'Opener':''].filter(Boolean)
 let best=points.filter(a=>a[2].k===top)
 let rankings=list.map(m=>[m,m.ranks?.[id]]).filter(a=>a[1]&&a[1].after)
 let cards=cl.map(([m,j,y])=>btn('openMatch('+ms.indexOf(m)+','+j+')',e(m.map)+' R'+(j+1)+' · 1v'+y.opp+(y.clutchwin?' ✓':' ×'))).join(' ')
 
 return (rankings.length?title(T('Ранг в игре','In-game rank'))+table(['Session','Mode','Map','Before','After'],rankings.map(([m,r])=>[e(m.session),m.mode,e(m.map),r.before||'—',r.after])):'')+title(T('Рекорды и достижения','Records & achievements'))+box('<b class="tag">'+(badges.join('　 /　 ')||'—')+'</b><p>'+T('Лучший раунд','Best round')+' · '+top+'</p>'+best.slice(0,5).map(([m,j])=>btn('openMatch('+ms.indexOf(m)+','+j+')',e(m.map)+' R'+(j+1))).join(' '))+tiles([[T('Первая пуля ≈','First shot ≈'),pct(x.firsthit,x.burst)],[T('Клатчи','Clutches'),x.clutchwin+'/'+x.clutch],[T('Размены','Trades'),x.tr],[T('Тебя разменяли','Traded'),pct(x.traded,x.d)]])+(cards?box(cards):'')+table(['Utility','Smoke','HE','Flash','Fire','Decoy'],[[T('Броски','Throws'),x['util/smokegrenade'],x['util/hegrenade'],x['util/flashbang'],x['util/molotov']+x['util/incgrenade'],x['util/decoy']]]) +box(T('Выборка','Sample')+' · '+x.n+' R')
}
function overview(){
 if(!ms.length)return ''
 let list=ms.filter(m=>m.session===ms[0].session),best=P.map(p=>[p,sum(list,p.id)]).filter(a=>a[1].n).sort((a,b)=>ov(b[1])-ov(a[1]))[0]
 if(!best)return ''
 const [p,x]=best
 return '<section class="block mvp"><div class="row between"><span class="tag">'+icon(7)+T('MVP СЕССИИ','SESSION MVP')+'</span><small>'+e(ms[0].session)+'</small></div><div class="row">'+btn('profile('+db.players.indexOf(p)+')',identity(p),'who')+'</div><div class="row">'+[[kd(x),'K/D'],[adr(x),'ADR'],[ov(x),T('Балл','Score')]].map(([v,k])=>'<span><b>'+v+'</b><small>'+k+'</small></span>').join('')+'</div></section>'
}
function breakdown(roll){
 if(!roll.n)return ''
 return title(T('Из чего сложился OVR','OVR breakdown'))+
 '<p>'+T('Все игры окна без фильтров. Значения за раунд, в скобках баллы. Для гранат показаны урон и баланс ослеплений. R — раунды, N — другие игроки. Если игр хотя бы три, при отклонении от медианы более чем на 15 баллов вес раундов умножаем на 15 / отклонение. Медиана окна','Unfiltered rating window. Per-round metrics with scores in brackets. Utility shows damage and flash balance. R is rounds, N counts peers. From three games, scores over 15 points away from the median have round weight multiplied by 15 / distance. Window median')+' · '+roll.median.toFixed(2)+'</p>'+
 table([T('Карта','Map'),'R','N',T('Балл','Score'),T('Вес','Weight'),...attributeNames()],roll.rows.map(({m,x,peers,ranks,points,weight})=>
   [e(m.session)+' · '+e(mapName(m.map))+' #'+(m.order??e(m.id)),x.n,peers,points.toFixed(2),(100*weight/roll.total).toFixed(1)+'%',...ranks.map((v,i)=>{
    const raw=metrics(x).map(a=>(a/x.n).toFixed(2))
    return (i===7?raw[7]+' / '+raw[8]:raw[i])+' ('+v.toFixed(1)+')'
   })]))
}
function help(){
 return '<details><summary>'+T('Как читать показатели','Reading the numbers')+'</summary><p>'+T('Берём последние 20 демок, где игрок и хотя бы один другой участник сыграли минимум половину раундов каждый. Сравниваем показатели за раунд с каждым таким участником обеих команд. За лучший результат — 1, равенство — ½, худший — 0. Среднее умножаем на 100. Вес игры зависит от числа раундов. От трёх игр снижаем вес результатов дальше 15 баллов от медианы в обе стороны. В OVR входят фраги 25%, ADR 20%, баланс первых дуэлей 15%, размены, раунды с 2+ фрагами и выживаемость по 10%, ассисты и гранаты по 5%. У фрагов и ADR половину балла задаёт величина отрыва за раунд. Гранаты поровну учитывают урон HE и огня и баланс ослеплений врагов и союзников от 2 с. Округляем только в конце, максимум 99. Форма от 0 до 100 учитывает последние пять игр. От трёх игр крайние баллы получают половинный вес. На графике показана форма после каждой игры. P75 — балл на позиции ⌈0,75 × число игр⌉ по возрастанию, от четырёх игр. Это наблюдение, без прогноза роста. Сила лобби и роль не нормируются. CSStats на баллы не влияет.','Last 20 eligible demos. Compare per-round stats against each other eligible participant on both teams. Each must play at least half the rounds. At least one peer required. Higher earns 1, equal ½, lower 0. Average × 100, weighted by rounds. From three games, scores more than 15 points from the median are downweighted symmetrically. OVR includes kills 25%, ADR 20%, opening balance 15%, trades, multikill rounds and survival 10% each, assists and utility 5% each. Half of kill and damage scores reflect the per-round margin. Utility combines HE and fire damage with enemy minus ally blinds of at least 2s equally. Round only at the end, capped at 99. Form (0–100) uses the last five games. From three games, extremes receive half weight. The chart shows rolling form after each game. P75 is observed score at ascending rank ⌈0.75 × games⌉ from four games onward. No role, lobby strength or CSStats adjustment.')+'</p><p>'+T('KAST учитывает размен за 5 секунд. Перевод — два попадания по разным игрокам за 2 секунды, угол измеряется по горизонтали. Первая пуля — попадание в тот же или следующий тик после паузы более 0,5 с. Время реакции и видимость из этого не следуют.','KAST uses a 5s trade window. Switches are consecutive hits on different players within 2s, measured horizontally. First-shot proxy uses hits within one tick after a pause over 0.5s. It does not measure reaction or visibility.')+'</p></details>'
}
const replayWait=new Map()
function loadReplay(m){
 if(m._replay)return Promise.resolve(m)
 if(!replayWait.has(m.id)){
  replayWait.set(m.id,new Promise((ok,bad)=>{
   const s=document.createElement('script');s.src='replays/'+m.id+'.js'
   s.onload=()=>{
    const blob=(window.JOURNAL_REPLAYS||{})[m.id]
    if(!blob){bad(Error('Replay missing: '+m.id));return}
    m.rounds.forEach((r,i)=>{if(blob.rounds[i])Object.assign(r,blob.rounds[i])})
    m._replay=true;delete window.JOURNAL_REPLAYS[m.id];ok(m)
   }
   s.onerror=()=>bad(Error('Replay failed: '+m.id))
   ;(document.head||document.documentElement).appendChild(s)
  }).catch(err=>{replayWait.delete(m.id);throw err}))
 }
 return replayWait.get(m.id)
}
function openMatch(j,k,onReady){
 if(mi!==j)heightMode=0;mi=j;ri=k
 const m=ms[j];if(!m)return
 function showMatch(){
  prepareRadar(m.map)
  if(['de_nuke','de_vertigo'].includes(m.map))prepareRadar(m.map+'_lower')
  page=2
  matchScreen='replay'
  draw()
  scrollTo(0,0)
  if(onReady)onReady()
 }
 if(m._replay){showMatch();return}
 const status=$('#status');if(status)status.textContent=T('Загрузка повтора…','Loading replay…')
 const sourcePage=page,sourceScreen=matchScreen
 loadReplay(m).then(()=>{if(page===sourcePage&&matchScreen===sourceScreen&&ms[mi]===m&&ri===k)showMatch()}).catch(err=>{
  console.error(err)
  const main=$('main');if(main)main.insertAdjacentHTML('afterbegin','<p class="sample">'+T('Не удалось загрузить повтор. Обнови страницу или открой сайт через GitHub Pages.','Could not load the replay. Refresh or open the site over GitHub Pages.')+'</p>')
 })
}
function matches(){
 if(matchScreen==='list'||!ms.length)return matchList()
 const m=ms[mi]
 if(matchScreen==='summary')return btn('backToList()',T('‹ Все матчи','‹ All matches'),'back-link')+matchSummary(m)
 const r=m.rounds[ri]
 const back=reviewContext?btn('returnToCoach()',T('‹ К разбору','‹ Back to coach'),'back-link'):
  btn("matchScreen='summary';draw();scrollTo(0,0)",'‹ '+e(mapName(m.map))+' · '+score(m).join(' : '),'back-link')
 const rounds=m.rounds.map((q,j)=>'<button aria-pressed="'+(j===ri)+'" onclick="openMatch(mi,'+j+')" class="'+(q.win?'good':'bad')+(j===ri?' on':'')+'" aria-label="'+T('Раунд ','Round ')+(j+1)+' · '+resultLabel(q.win?'win':'loss')+'">'+(j+1)+'</button>').join('')
 return back+'<div class="round-heading"><h1>'+T('Раунд ','Round ')+(ri+1)+' / '+m.rounds.length+'</h1><span class="'+(r.win?'good':'bad')+'">'+e(r.side)+' · '+resultLabel(r.win?'win':'loss')+'</span></div><div class="rounds">'+rounds+'</div>'+clipList(m,true)+replay(m,r)
}
let heat=false,board=null,speed=1,nowTick=0,selected='',showNames=true,lastFeed=-1,continuous=false
const current=()=>ms[mi].rounds[ri],duration=r=>r.end-r.t
const fmt=t=>[Math.floor(t/3840),Math.floor(t/64)%60].map(v=>String(v).padStart(2,'0')).join(':')
const teamColor=n=>n===3?'#61dbff':'#ffb45c'
const members=r=>Object.keys(r.teams).sort((a,b)=>r.teams[b]-r.teams[a]||a.localeCompare(b))
const eventName=([t,k,s,v,w])=>k==='K'?name(s)+' → '+name(v):k==='G'?name(s):k==='C4'?T('Установка C4','Bomb planted'):k==='DEF'?T('C4 обезврежена','Bomb defused'):T('Взрыв C4','C4 exploded')
function lineup(r){
 const ids=members(r)
 return [3,2].map(n=>'<section style="--side:'+teamColor(n)+'"><div class="row between"><b>'+(n===3?'CT':'T')+'</b><small id="live'+n+'"></small></div>'+ids.map((s,i)=>r.teams[s]!==n?'':btn('trackPlayer('+i+')','<span class="num">'+(i+1)+'</span><span class="info"><strong>'+(r.mvp?.[1]===s?'<em class="award-star" title="MVP">★ </em>':'')+name(s)+'</strong><small id="gun'+i+'"></small><span class="health"><i id="hp'+i+'"></i></span></span><b id="val'+i+'"></b>','unit unit'+i)).join('')+'</section>').join('')
}
function highlights(m){
 const clips=[]
 m.rounds.forEach((r,j)=>{
  for(const [i,s] of m.players.entries()){
   const z=r.stats[s]
   if(!z)continue
   const kills=r.log.filter(([,kind,k,v])=>kind==='K'&&k===s&&r.teams[v]&&r.teams[v]!==r.teams[s])
   const mvp=r.mvp?.[1]===s
   const clutch=z.clutchwin&&z.opp>=2
   if(!mvp&&!clutch&&kills.length<2)continue
   const tags=[]
   if(mvp)tags.push('★ MVP')
   if(clutch)tags.push('1v'+z.opp)
   if(kills.length>=2)tags.push(kills.length===5?'ACE':kills.length+'K')
   const action=kills[0]||r.log.find(a=>a[2]===s&&['C4','DEF'].includes(a[1]))
   clips.push({j,i,t:action?.[0]??duration(r),tags,rank:10*Number(mvp)+5*Number(!!clutch)+kills.length})
  }
 })
 return clips.sort((a,b)=>b.rank-a.rank||a.j-b.j)
}
function clipList(m,compact=false){
 const clips=highlights(m)
 if(!clips.length)return ''
 const cards=clips.map(({j,i,t,tags})=>btn('playClip('+j+','+i+','+t+')',
  '<b>'+tags.join(' · ')+'</b><strong>'+name(m.players[i])+'</strong><small>▶ '+T('Раунд ','Round ')+(j+1)+' · '+fmt(t)+'</small>','clip')).join('')
 const heading=T('Хайлайты команды','Team highlights')+' · '+clips.length
 const rail='<div class="clip-rail" tabindex="0" aria-label="'+e(heading)+'">'+cards+'</div>'
 return compact?'<details class="clip-drawer"><summary>'+heading+'</summary>'+rail+'</details>':title(heading)+rail
}
window.addEventListener('resize',()=>{
 if(!manualFeed&&page===2&&matchScreen==='replay'&&$('#feed'))centerEvent(lastFeed)
})
function playClip(j,i,t){
 heightMode=0
 const s=ms[mi].players[i]
 openMatch(mi,j,()=>{
  selected=s
  speed=1
  $('.playbar select').value='1'
  seek(Math.max(0,t-256))
  $('.center').scrollIntoView({block:'center'})
  play()
 })
}
let killsOnly=false,manualFeed=false
function timeline(r){
 return '<div class="timeline"><div class="feed-head"><h3>'+T('События','Events')+'</h3>'+
 '<button id="kill-filter" aria-pressed="'+killsOnly+'" onclick="filterFeed()">'+T('Убийства','Kills')+'</button>'+
 '<button id="follow" aria-pressed="true" onclick="followFeed(!manualFeed)">'+T('Авто','Auto')+'</button></div>'+
 '<div id="feed" onwheel="followFeed(true)" ontouchmove="followFeed(true)" onpointerdown="if(event.target===this)followFeed(true)">'+
 r.log.map((a,i)=>'<button class="event'+i+(a[1]==='K'?' frag':' utility')+(ms[mi].players.includes(a[2])?' squad':'')+'" onclick="followFeed(false);seek('+a[0]+')"><small>'+fmt(a[0])+'</small> '+eventName(a)+(a[4]?'<span>'+e(a[4])+'</span>':'')+'</button>').join('')+
 '<p class="empty-feed">'+T('Нет событий','No events')+'</p></div></div>'
}
function followFeed(manual){
 manualFeed=manual
 $('#follow').setAttribute('aria-pressed',String(!manual))
 if(!manual)centerEvent(lastFeed)
}
function filterFeed(){
 if(lastFeed>=0)$('.event'+lastFeed).classList.remove('on')
 killsOnly=!killsOnly
 $('#kill-filter').setAttribute('aria-pressed',String(killsOnly))
 lastFeed=-2
 manualFeed=false
 $('#follow').setAttribute('aria-pressed','true')
 paint(nowTick)
}
function centerEvent(idx){
 const feed=$('#feed'),el=idx>=0?$('.event'+idx):null
 if(!feed?.scrollTo)return
 const horizontal=feed.scrollWidth>feed.clientWidth+1
 const top=el&&!horizontal?el.offsetTop+(el.offsetHeight-feed.clientHeight)/2:0
 const left=el&&horizontal?el.offsetLeft+(el.offsetWidth-feed.clientWidth)/2:0
 feed.scrollTo({top:Math.max(0,top),left:Math.max(0,left),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
}
function replay(m,r){
 if(heightMode>bands(m.map).length+1)heightMode=0
 return '<div class="arena"><div class="scoreline"><b style="color:'+teamColor(3)+'">CT　<span id="ctScore"></span></b><div><small>'+e(mapName(m.map))+' · R'+(ri+1)+'</small><strong id="time"></strong></div><b style="color:'+teamColor(2)+'"><span id="tScore"></span>　T</b></div>'+
 '<div class="pitch"><div class="lineup">'+lineup(r)+'</div><div class="center">'+mapTools(m)+'<div class="screen"><canvas width="1120" height="1000"></canvas><span id="status"></span></div>'+
 '<div class="playbar"><div class="rail"><input aria-label="'+T('Время раунда','Round time')+'" type="range" min="0" max="'+duration(r)+'" value="0" oninput="seek(+this.value)">'+r.log.map(([t,k])=>k==='K'||k==='C4'?'<i style="left:'+100*t/duration(r)+'%;background:'+(k==='K'?'#ff8b89':'#ffde68')+'"></i>':'').join('')+'</div>'+
 '<div class="row between"><div class="row">'+btn('seek(nowTick-320)','−5s')+'<button id="toggle" onclick="play()">▶</button>'+btn('seek(nowTick+320)','+5s')+'</div>'+
 opt([.25,.5,1,2,4,8].map(v=>[v,v+'×']),speed,'speed=+this.value')+'<small id="elapsed"></small></div></div></div>'+
 timeline(r)+'</div>'+
 '<div class="tools row">'+btn('showNames=!showNames;this.classList.toggle("on");paint(nowTick)',T('Ники','Names'),showNames?'on':'')+'<button id="heat" onclick="toggleHeat()">'+T('Карта смертей','Deaths')+'</button>'+btn('continuous=!continuous;this.classList.toggle("on")',T('Автопереход','Auto-next'),continuous?'on':'')+btn('wideView()',T('Развернуть ⛶','Expand ⛶'))+'<small>'+T('Пробел — пауза · ← → пять секунд','Space to pause · ← → five seconds')+'</small></div></div>'+radarForm(m)+
 '<p class="caption">'+T('Новые матчи — шаг 0,125 с, старые — 0,5 с. Пунктир — прицел, точка — выстрел, кольцо — ослепление, пунктирный круг — прыжок, число — урон, пунктирная дуга — полёт гранаты. Радиусы эффектов условные. Выбери игрока для подсветки.','New matches use 0.125 s steps, old ones 0.5 s. Dashed line — scoped, dot — firing, ring — flashed, dashed circle — airborne, number — damage, dashed arc — grenade path. Effect radii are approximate. Select a player to highlight.')+'</p>'
}
let heightMode=0,placesOn=true
const ranges={de_vertigo:[11700],de_nuke:[-495],de_anubis:[-75],cs_office:[-240],de_mirage:[-222,-110],de_dust2:[-50,73],de_cbble:[-59,78],de_ancient:[-45,112]}
function bands(key){return ranges[key]||[0]}
function altitude(key,z){
 return 1+bands(key).filter(h=>z>=h).length
}
const localPlans=new Map()
const planKey=(key,band)=>key+':'+band
function radarForm(m){
 const plan=localPlans.get(planKey(m.map,heightMode))
 return '<details class="radarForm"><summary>'+T('Своя схема карты','Custom map')+' · '+e(mapName(m.map))+'</summary><p>'+T('Выбери высоту над картой, затем загрузи квадратную схему без поворота. Укажи X и Y верхнего левого угла и масштаб для ширины 1024 px. Файл виден только в этой вкладке до перезагрузки.','Select a height, then load a square north-up map. Enter its top-left X and Y and scale at 1024 px. The file stays in this tab until reload.')+'</p><form class="row" onsubmit="loadPlan(event)"><input aria-label="PNG, JPEG, WebP" type="file" accept="image/png,image/jpeg,image/webp" required>'+['pos_x','pos_y','scale'].map((k,i)=>'<label>'+k+' <input type="number" step="any" name="'+k+'" value="'+(plan?.values[i]??'')+'" required></label>').join('')+'<button>'+T('Применить','Apply')+'</button><button type="button" onclick="removePlan()">'+T('Убрать','Remove')+'</button><output></output></form></details>'
}
function removePlan(){
 localPlans.delete(planKey(ms[mi].map,heightMode))
 redrawMap()
}
async function loadPlan(ev){
 ev.preventDefault()
 const form=ev.target,output=form.querySelector('output'),key=planKey(ms[mi].map,heightMode)
 const values=['pos_x','pos_y','scale'].map(k=>Number(form.elements[k].value))
 const file=form.querySelector('input[type=file]').files[0]
 try{
  if(!file||file.size>16000000||!['image/png','image/jpeg','image/webp'].includes(file.type)||!values.every(Number.isFinite)||values[2]<=0)throw Error()
  const image=await createImageBitmap(file)
  if(image.width!==image.height||image.width>8192)throw Error()
  if(!form.isConnected||key!==planKey(ms[mi].map,heightMode))return
  localPlans.set(key,{image,values})
  redrawMap()
  output.textContent=T('Схема подключена','Map loaded')
 }catch{output.textContent=T('Проверь масштаб и квадратное изображение до 16 МБ и 8192 px.','Check scale and square image up to 16 MB and 8192 px.')}
}
function changeLevel(value){heightMode=value;redrawMap();$('.radarForm').outerHTML=radarForm(ms[mi])}
function mapTools(m){
 const options=m.map==='de_nuke'?T(['Все на схеме A','Нижний · B','Верхний · A'],['All on A map','Lower · B','Upper · A']):bands(m.map).length===1?T(['Все высоты','Низ','Верх'],['All heights','Low','High']):T(['Все высоты','Низ','Середина','Верх'],['All heights','Low','Middle','High'])
 return '<div class="row maptools">'+opt(options.map((v,i)=>[i,v]),heightMode,'changeLevel(+this.value)')+btn('placesOn=!placesOn;this.classList.toggle("on");redrawMap()',T('Позиции','Callouts'),placesOn?'on':'')+'<span id="levelHint"></span></div>'
}
function redrawMap(){board=null;paint(nowTick)}
const zones={
 BombsiteA:'A',BombsiteB:'B',Middle:'Мид',Bridge:'Мост',Canal:'Вода',CTSpawn:'CT',TSpawn:'T',
 Connector:'Коннектор',Underpass:'Подземка',LongA:'Лонг',Catwalk:'Шорт',UpperTunnel:'Тёмка',MidDoors:'Двери',
 PalaceInterior:'Палас',Apartments:'Апарты',Jungle:'Джангл',Shop:'Маркет',SnipersNest:'Окно',
 Main:'Мейн',Ruins:'Руины',Ramp:'Рампа',Tunnel:'Туннель',Water:'Вода',BackWay:'Обход',
 Garage:'Гараж',ConferenceRoom:'Переговорная',Kitchen:'Кухня',MainHall:'Холл',Office:'Офис',FrontCourtyard:'Двор',
 Drop:'Дроп',BMain:'B мейн',BPlatform:'Платформа',Courtyard:'Двор',Tower:'Башня',Crypt:'Склеп'
}
function callouts(c,groups,X,Y){
 const labels=[]
 for(const key of Object.keys(zones)){
  const list=groups.get(key)
  if(!list?.length)continue
  const site=key.startsWith('Bombsite')
  if(!site&&list.length<32)continue
  const text=site?zones[key]:T(zones[key],key.replace(/([a-z])([A-Z])/g,'$1 $2'))
  const a=list.reduce((s,p)=>s+p[1],0)/list.length,b=list.reduce((s,p)=>s+p[2],0)/list.length
  const dist=p=>(p[1]-a)**2+(p[2]-b)**2
  const pos=list.reduce((best,p)=>dist(p)<dist(best)?p:best)
  const w=site?56:text.length*13+26,x=Math.max(w/2+6,Math.min(1114-w/2,X(pos[1]))),y=Y(pos[2])
  if(!site&&labels.some(([u,v,width])=>Math.abs(u-x)<(width+w)/2+22&&Math.abs(v-y)<68))continue
  labels.push([x,y,w])
  c.save();c.translate(x,y)
  c.textAlign='center';c.textBaseline='middle'
  c.fillStyle=site?'#352819c9':'#101520aa'
  c.beginPath();c.roundRect(-w/2,site?-27:-16,w,site?54:32,site?10:7);c.fill()
  if(site){c.lineWidth=3;c.strokeStyle='#ffce79';c.stroke()}
  c.fillStyle=site?'#ffcd70':'#f1f1f2de';c.font=site?'bold 38px Arial':'600 20px Segoe UI, sans-serif'
  c.fillText(text,0,1,w-8);c.restore()
 }
 return labels
}
// CS2 resource/overviews: world X at left, world Y at top, units per 1024-grid pixel.
const radarOrigins={
 de_overpass:[-4831,1781,5.2],de_vertigo:[-3168,1762,4],de_vertigo_lower:[-3168,1762,4],
 de_nuke:[-3453,2887,7],de_nuke_lower:[-3453,2887,7],
 "de_cache": [-2000.0, 3250.0, 5.5],
 "de_cbble": [-3615.0, 2712.0, 4.724792],
 "de_dust2": [-2476.0, 3239.0, 4.4],
 "de_mirage": [-3230.0, 1713.0, 5.0],
 "de_ancient": [-2953.0, 2164.0, 5.0],
 "de_anubis": [-2796.0, 3328.0, 5.22],
 "de_inferno": [-2087.0, 3870.0, 4.9],
 "cs_office": [-1838.0, 1858.0, 4.1]
}
const radarImages=new Map()
function prepareRadar(key){
 if(!Object.hasOwn(radarOrigins,key)||radarImages.has(key)||typeof Image==='undefined')return
 const image=new Image()
 const entry={image,values:radarOrigins[key],state:'loading'}
 radarImages.set(key,entry)
 function finish(state){
  entry.state=state
  if(page===2&&matchScreen==='replay'&&ms[mi]?._replay&&ms[mi].map===key.replace(/_lower$/,'')&&$('canvas'))redrawMap()
 }
 image.onload=()=>finish(image.naturalWidth===image.naturalHeight?'ready':'missing')
 image.onerror=()=>finish('missing')
 image.src='assets/radars/'+key+'.png'
}
// Bounds of the visible radar art in the 1024 grid. Crop only empty padding.
const radarBounds={
 de_cache:[31,176,966,876],de_mirage:[78,95,990,939],de_ancient:[127,77,873,937],
 cs_office:[11,144,1015,992],de_anubis:[152,27,887,986],de_inferno:[70,66,973,949],
 de_dust2:[54,14,974,1005]
}
function radarProjection([left,top,unit],[l,t,r,b]=[0,0,1024,1024]){
 // Reserve a margin for markers. Never stretch or fit to the players' paths.
 const zoom=Math.min(1056/(r-l),936/(b-t))
 const dx=560-(l+r)*zoom/2,dy=500-(t+b)*zoom/2
 return {X:x=>dx+(x-left)*zoom/unit,Y:y=>dy+(top-y)*zoom/unit,span:1024*zoom,dx,dy}
}
function buildBoard(m){
 const layer=document.createElement('canvas')
 layer.width=1120;layer.height=1000
 const c=layer.getContext('2d')
 c.fillStyle='#0c101b';c.fillRect(0,0,1120,1000)
 const plan=localPlans.get(planKey(m.map,heightMode))||localPlans.get(planKey(m.map,0))||radarImages.get(['de_nuke','de_vertigo'].includes(m.map)&&heightMode===1?m.map+'_lower':m.map)
 if(!plan||plan.state==='missing'||plan.state==='loading'){
  c.fillStyle='#f0f3fa';c.font='600 26px Arial';c.textAlign='center'
  c.fillText(plan?.state==='loading'?T('Загрузка карты…','Loading map…'):T('Карта недоступна. Загрузи схему ниже.','Map unavailable. Load a custom map below.'),560,500)
  return {layer,unavailable:true}
 }
 const {X,Y,span,dx,dy}=radarProjection(plan.values,plan.state?radarBounds[m.map]:undefined)
 c.imageSmoothingQuality='high'
 c.drawImage(plan.image,dx,dy,span,span)
 const groups=new Map()
 function add(x,y,z,place){
  if(!zones[place]||heightMode&&altitude(m.map,z)!==heightMode)return
  if(!groups.has(place))groups.set(place,[])
  groups.get(place).push([null,x,y])
 }
 if(placesOn)for(const r of m.rounds){
  if(r.tracks){
   for(const keys of decodeRound(r).values())for(const k of keys)add(k[1],k[2],k[3],m.places[k[8]])
  }else for(const [,players] of r.frames)for(const p of players)add(p[1],p[2],p[6],p[7])
 }
 return {layer,X,Y,labels:placesOn?callouts(c,groups,X,Y):[]}
}
function roundOf(r){return r._m||(r._m=db.matches.find(m=>m.rounds.includes(r)))}
function decodeRound(r){
 if(r._d)return r._d
 const out=new Map(),step=roundOf(r).step||8
 for(const [s,rows] of Object.entries(r.tracks)){
  const keys=[];let prev=null
  for(const k of rows){
   const q=!prev?[k[0]*step,k[1],k[2],k[3],k[4],k[5]||0,k[6],k[7],k[8],k[9]||0,k[10]||0]:
    [prev[0]+k[0]*step,prev[1]+(k[1]||0),prev[2]+(k[2]||0),prev[3]+(k[3]||0),prev[4]+(k[4]||0),prev[5]+(k[5]||0),prev[6]+(k[6]||0),prev[7]+(k[7]||0),prev[8]+(k[8]||0),prev[9]+(k[9]||0),prev[10]+(k[10]||0)]
   keys.push(q);prev=q
  }
  out.set(s,keys)
 }
 return r._d=out
}
function trackIndex(keys,t){
 let lo=0,hi=keys.length-1
 while(lo<hi){const mid=(lo+hi+1)>>1;if(keys[mid][0]<=t)lo=mid;else hi=mid-1}
 return lo
}
function decodeNades(r){
 if(r._g)return r._g
 const list=[]
 for(const g of r.grenades||[]){
  const pts=[[g[2],g[3],g[4],g[5]]]
  for(let i=6;i<g.length;i+=4)pts.push([pts[pts.length-1][0]+g[i],g[i+1],g[i+2],g[i+3]])
  list.push({type:roundOf(r).guns[g[0]]||'',thrower:g[1],pts})
 }
 return r._g=list
}
function placeAt(r,tag,tick){
 if(r.tracks){
  const keys=decodeRound(r).get(tag)
  if(!keys||!keys.length||keys[0][0]>tick)return ''
  const a=keys[trackIndex(keys,tick)]
  return roundOf(r).places[a[8]]||''
 }
 const p=r.frames.findLast(f=>f[0]<=tick)?.[1].find(v=>v[0]===tag)
 return p?.[7]
}
function snapshot(r,t){
 const out=new Map()
 if(r.tracks){
  const m=roundOf(r)
  for(const [s,keys] of decodeRound(r)){
   if(!keys.length||t<keys[0][0])continue
   const ki=trackIndex(keys,t),a=keys[ki],b=keys[ki+1]
   let x=a[1],y=a[2],z=a[3],yaw=a[4],pitch=a[5]
   if(b&&b[0]>a[0]){
    const dt=b[0]-a[0],f=(t-a[0])/dt
    // Ignore implausible jumps (max run speed is about 4 u/tick), hold last position.
    if(Math.hypot(b[1]-a[1],b[2]-a[2])<=dt*4.5+60){
     x+=(b[1]-a[1])*f;y+=(b[2]-a[2])*f;z+=(b[3]-a[3])*f;pitch+=(b[5]-a[5])*f
     yaw+=(((b[4]-a[4]+540)%360)-180)*f
    }
   }
   out.set(s,[x,y,yaw,a[6],m.guns[a[7]]||'',z,m.places[a[8]]||'',pitch,a[9],a[10]])
  }
  for(const [tick,kind,,v] of r.log)if(tick<=t&&kind==='K')out.delete(v)
  return out
 }
 const j=Math.max(0,r.frames.findLastIndex(f=>f[0]<=t)),[a,old]=r.frames[j],[b,next]=r.frames[j+1]||r.frames[j]
 const dt=b-a,f=b===a?0:(t-a)/dt
 for(const [s,x,y,angle,hp,gun,z,place] of old){
  const target=next.find(p=>p[0]===s)
  const move=target&&Math.hypot(target[1]-x,target[2]-y)<=Math.max(300,dt*5+60)?f:0
  out.set(s,move?[x+(target[1]-x)*move,y+(target[2]-y)*move,angle+((target[3]-angle+540)%360-180)*move,hp,gun,z,place,0,0,0]:[x,y,angle,hp,gun,z,place,0,0,0])
 }
 for(const [tick,kind,,v] of r.log)if(tick<=t&&kind==='K')out.delete(v)
 return out
}
function paint(t){
 const m=ms[mi],r=current(),c=$('canvas').getContext('2d')
 nowTick=t=Math.max(0,Math.min(t,duration(r)))
 const put=(key,v)=>{const a=$(key);if(a&&a.textContent!==String(v))a.textContent=v}
 $('input[type=range]').value=t
 put('#time',fmt(t));put('#elapsed',fmt(t)+' / '+fmt(duration(r)))
 const won=m.rounds.slice(0,ri+Number(t===duration(r))).filter(a=>a.win).length
 const lost=ri+Number(t===duration(r))-won
 put('#ctScore',r.side==='CT'?won:lost);put('#tScore',r.side==='T'?won:lost)
 if(!board)board=buildBoard(m)
 const {X,Y,layer}=board,ids=members(r),alive=snapshot(r,t)
 c.drawImage(layer,0,0)
 if(board.unavailable)return
 const inBand=z=>!heightMode||altitude(m.map,z)===heightMode
 const location=alive.get(selected)?.[6]
 put('#levelHint',location?T(zones[location]||location,location):'')
 const circle=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
 const label=(x,y,text,color='#fff',size=21)=>{
  c.font='700 '+size+'px Segoe UI, sans-serif';c.textAlign='center';c.textBaseline='middle'
  c.lineWidth=5;c.strokeStyle='#090c15';c.strokeText(text,x,y);c.fillStyle=color;c.fillText(text,x,y)
 }
 ids.forEach((s,i)=>{
  const a=alive.get(s),hp=a?.[3]||0,gun=a?.[4],ammo=a?.[9],fl=a?.[8]||0
  put('#val'+i,hp||'×');put('#gun'+i,hp?(gun||'—')+(ammo?' · '+ammo:''):(fl&16?T('Ослеплён','Flashed'):T('Выбыл','Out')))
  $('#hp'+i).style.width=hp+'%'
  $('.unit'+i).className='unit unit'+i+(!hp?' dead':'')+(selected===s?' chosen':'')
 })
 for(const n of [2,3])put('#live'+n,ids.filter(s=>alive.has(s)&&r.teams[s]===n).length+' / '+ids.filter(s=>r.teams[s]===n).length)
 const idx=r.log.findLastIndex(a=>a[0]<=t&&(!killsOnly||a[1]==='K'))
 if(lastFeed!==idx){
  if(lastFeed>=0)$('.event'+lastFeed).classList.remove('on')
  lastFeed=idx
  const el=$('.event'+idx)
  if(el)el.classList.add('on')
  if(!manualFeed)centerEvent(idx)
 }
 const done=t===duration(r),planted=r.log.find(a=>a[1]==='C4'&&a[0]<=t)
 const result=r.log.find(a=>['DEF','BOOM'].includes(a[1])&&a[0]<=t)
 put('#status',heat?T('Смерти за матч','Match deaths'):result?eventName(result):done?T('Победа ','Winner ')+(r.win?r.side:r.side==='T'?'CT':'T'):planted?'C4 · +'+fmt(t-planted[0]):'')
 if(heat){
  for(const a of m.rounds)for(const [,kind,,,,xy] of a.log)if(kind==='K'&&xy){
   circle(X(xy[0]),Y(xy[1]),34,'#fb49692b');circle(X(xy[0]),Y(xy[1]),10,'#ffb25d80')
  }
  return
 }
 for(const [start,end,kind,x,y] of r.effects||[])if(t>=start&&t<=end){
  const px=X(x),py=Y(y),color=({fire:'#ff793d',smoke:'#bac4db',flash:'#fffacb',HE:'#ff4f63'})[kind]||'#fff'
  const rad=kind==='smoke'?47:kind==='fire'?35:16+30*(t-start)/40
  for(let j=1;j<=4;j++)circle(px,py,rad*j/4,color+'35')
  label(px,py,({smoke:'SMK',fire:'FIRE',flash:'FL',HE:'HE'})[kind],color,16)
 }
 if(planted?.[5]&&!result){
  const x=X(planted[5][0]),y=Y(planted[5][1])
  circle(x,y,21+6*Math.sin(t/6),'#ff4a5599');label(x,y,'C4','#fff')
 }
 for(const [at,kind,s,v,,xy] of r.log)if(at<=t&&kind==='K'&&xy){
  const x=X(xy[0]),y=Y(xy[1]),killer=alive.get(s)
  if(killer&&t-at<31){
   c.strokeStyle='#ffdc87';c.lineWidth=3;c.beginPath();c.moveTo(X(killer[0]),Y(killer[1]));c.lineTo(x,y);c.stroke()
  }
  label(x,y,'×',t-at<48?'#ff737f':'#9b9fb0',30)
 }
 if(r.grenades)for(const g of decodeNades(r)){
  const pts=g.pts,first=pts[0][0],last=pts[pts.length-1][0]
  if(t<first||t>last+192)continue
  const col=({SmokeGrenade:'#d7e0f0',Flashbang:'#fff3a0',HeGrenade:'#ff6b6b',HEGrenade:'#ff6b6b',Molotov:'#ff8a3d',IncendiaryGrenade:'#ff8a3d',DecoyGrenade:'#9ad7ff'})[g.type]||'#cfd6e4'
  c.save();c.globalAlpha=t>last?Math.max(0,1-(t-last)/192):1
  c.strokeStyle=col;c.lineWidth=2.5;c.setLineDash([7,6]);c.beginPath()
  let px=pts[0][1],py=pts[0][2]
  c.moveTo(X(px),Y(py))
  for(let i=1;i<pts.length;i++){
   const p=pts[i],q=pts[i-1]
   if(p[0]<=t){px=p[1];py=p[2];c.lineTo(X(px),Y(py))}
   else{const f=(t-q[0])/(p[0]-q[0]);px=q[1]+(p[1]-q[1])*f;py=q[2]+(p[2]-q[2])*f;c.lineTo(X(px),Y(py));break}
  }
  c.stroke();c.setLineDash([])
  if(t<=last)circle(X(px),Y(py),7,col)
  c.restore()
 }
 if(r.hurts)for(const [ht,s,v,dmg] of r.hurts){
  if(ht>t||t-ht>48)continue
  const target=snapshot(r,ht).get(v)
  if(!target||!inBand(target[5]))continue
  const age=(t-ht)/48
  c.globalAlpha=1-age;label(X(target[0]),Y(target[1])-28-20*age,'−'+dmg,'#ffd27a',20);c.globalAlpha=1
 }
 if(selected){
  c.beginPath()
  if(r.tracks){
   for(const k of decodeRound(r).get(selected)||[]){
    if(k[0]>t)break
    if(k[0]<t-320||!inBand(k[3]))continue
    c.lineTo(X(k[1]),Y(k[2]))
   }
  }else for(const [at,rows] of r.frames){
   if(t-at>320)continue
   if(at>t)break
   const pt=rows.find(p=>p[0]===selected)
   if(pt&&inBand(pt[6]))c.lineTo(X(pt[1]),Y(pt[2]))
  }
  c.strokeStyle='#e6d5ff';c.lineWidth=4;c.stroke()
 }
 const dots=[]
 for(const [s,[x,y,a,,,z,,,flags]] of alive){
  if(!inBand(z)){
   circle(X(x),Y(y),12,teamColor(r.teams[s])+'77')
   label(X(x),Y(y),altitude(m.map,z)>heightMode?'↑':'↓','#fff',18)
   continue
  }
  const color=teamColor(r.teams[s]),angle=-a*Math.PI/180
  const px=X(x),py=Y(y)
  if(flags&2){c.save();c.setLineDash([5,7]);c.beginPath();c.moveTo(px,py);c.lineTo(px+175*Math.cos(angle),py+175*Math.sin(angle));c.strokeStyle=color+'cc';c.lineWidth=2;c.stroke();c.restore()}
  c.beginPath();c.moveTo(px,py);c.arc(px,py,67,angle-.43,angle+.43);c.fillStyle=color+'47';c.fill()
  c.beginPath();c.moveTo(px,py);c.lineTo(px+39*Math.cos(angle),py+39*Math.sin(angle));c.strokeStyle=color;c.lineWidth=4;c.stroke()
  if(flags&8)circle(px+46*Math.cos(angle),py+46*Math.sin(angle),8,'#ffe27a')
  if(flags&16){c.save();c.setLineDash([5,5]);c.beginPath();c.arc(px,py,27,0,7);c.strokeStyle='#fff8b0';c.lineWidth=3;c.stroke();c.restore()}
  if(flags&4){c.beginPath();c.arc(px,py,30,0,7);c.strokeStyle=color+'88';c.lineWidth=2;c.stroke()}
  if(flags&32)label(px,py-44,T('ОБЕЗВРЕЖИВАЕТ','DEFUSING'),'#7dffa8',15)
  dots.push([s,px,py,color,flags])
 }
 for(const [s,x,y,color,flags] of dots.sort(([a],[b])=>Number(a===selected)-Number(b===selected))){
  const crouch=flags&1?4:0
  circle(x,y,(selected===s?24:19)-crouch,selected===s?'white':'#0a0c15');circle(x,y,16-crouch,color)
  c.fillStyle='#080e18';c.font='bold 20px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(String(ids.indexOf(s)+1),x,y+1)
 }
 const labels=board.labels.slice()
 for(const [s,x,y] of dots.reverse()){
  const p=P.find(p=>p.id===s)
  if(s!==selected&&(!showNames||!p))continue
  const px=Math.max(80,Math.min(1040,x))
  const py=[y-34,y+35,y-65,y+65].find(v=>v>12&&v<988&&!labels.some(([a,b])=>Math.abs(a-px)<110&&Math.abs(b-v)<26)&&!dots.some(([,a,b])=>Math.abs(a-px)<62&&Math.abs(b-v)<26))
  if(py){labels.push([px,py]);label(px,py,p?.name||s)}
 }
}
function stopPlay(){
 if(clock!=null)cancelAnimationFrame(clock)
 clock=null
 if($('#toggle'))$('#toggle').textContent='▶'
}
function trackPlayer(i){
 const s=members(current())[i]
 selected=selected===s?'':s
 heat=false;$('#heat').classList.remove('on');paint(nowTick)
}
function toggleHeat(){
 stopPlay();heat=!heat;$('#heat').classList.toggle('on',heat);paint(nowTick)
}
function seek(t){
 stopPlay();heat=false;$('#heat').classList.remove('on');paint(t)
}
function play(){
 if(clock!=null){stopPlay();return}
 heat=false;$('#heat').classList.remove('on')
 if(nowTick>=duration(current()))paint(0)
 $('#toggle').textContent='Ⅱ'
 let last=performance.now()
 function frame(time){
  const elapsed=Math.max(0,Math.min(200,time-last))
  last=time
  paint(nowTick+elapsed*.064*speed)
  if(nowTick>=duration(current())){
   stopPlay()
   if(continuous&&ri+1<ms[mi].rounds.length){
    const wide=$('.arena').classList.contains('wide')
    ri++;draw();if(wide)wideView();play()
   }
  }else clock=requestAnimationFrame(frame)
 }
 clock=requestAnimationFrame(frame)
}
function wideView(){
 const wide=$('.arena').classList.toggle('wide')
 $('.tools button:last-of-type').textContent=wide?T('Свернуть ⛶','Collapse ⛶'):T('Развернуть ⛶','Expand ⛶')
}
if(typeof window!=='undefined')window.addEventListener('keydown',ev=>{
 if(page!==2||matchScreen!=='replay'||!ms.length||ev.ctrlKey||ev.altKey||ev.metaKey)return
 if(ev.key==='Escape'&&$('.arena').classList.contains('wide'))wideView()
 if(ev.target.matches('select,input,textarea')||(ev.target.matches('button')&&ev.code==='Space'))return
 if(ev.code==='Space'){ev.preventDefault();play()}
 if(['ArrowRight','ArrowLeft'].includes(ev.key)){ev.preventDefault();seek(nowTick+(ev.key==='ArrowRight'?320:-320))}
})
let sortColumn=6,descending=true
function sortPlayers(i){
 descending=sortColumn===i?!descending:true
 sortColumn=i
 draw()
}
function comparisonTable(best){
 const headers=[T('Игрок','Player'),'R','K/D','ADR','KAST','OP / FD','OVR',T('Форма','Form'),'TOTW']
 const rows=P.map(p=>{
  const x=sum(ms,p.id),o=rating(p.id,'9999',ms).score,f=form(p.id,'9999',ms)
  const values=[p.name,x.n,x.d?x.k/x.d:x.k?Infinity:null,x.damage/x.n,x.kast/x.n,x.n?x.op-x.fd:null,o,f.score,Number(p===best)]
  const cells=[btn('profile('+db.players.indexOf(p)+')',avatar(p)+e(p.name),'who'),x.n,kd(x),adr(x),pct(x.kast,x.n),x.op+' / '+x.fd,o,formText(f),p===best?'★':'—']
  return {values,cells}
 })
 rows.sort((a,b)=>{
  const x=a.values[sortColumn],y=b.values[sortColumn],invalid=v=>v==null||Number.isNaN(v)||v==='—'
  if(invalid(x)||invalid(y))return Number(invalid(x))-Number(invalid(y))
  return (descending?-1:1)*(sortColumn===0?x.localeCompare(y):x-y)
 })
 return table(headers.map((v,i)=>btn('sortPlayers('+i+')',v+(i===sortColumn?(descending?' ↓':' ↑'):' ↕'),'sort')),rows.map(r=>r.cells))
}
const duelPlayers=[0,1]
let sharedOnly=false
function chooseOpponent(side,index){
 if(duelPlayers[1-side]===index)duelPlayers[1-side]=duelPlayers[side]
 duelPlayers[side]=index
 draw()
}
function duel(){
 if(P.length<2)return ''
 const players=duelPlayers.map(i=>P[i])
 const games=sharedOnly?ms.filter(m=>players.every(p=>m.players.includes(p.id))):ms
 const rolls=players.map(p=>rating(p.id,'9999',games))
 const portraits=players.map((p,side)=>{
  const roll=rolls[side]
  const choices=P.map((member,i)=>'<option value="'+i+'"'+(member===p?' selected':'')+'>'+e(member.name)+'</option>').join('')
  return '<div class="contender">'+portrait(p,duelPlayers[side])+
   '<div><small>'+e(p.role)+'</small><select aria-label="'+T('Игрок ','Player ')+(side+1)+'" onchange="chooseOpponent('+side+',+this.value)">'+choices+'</select>'+
   '<span class="duel-ovr">'+roll.score+' <small>OVR</small></span>'+
   '<small>'+T('Матчи','Matches')+' · '+roll.count+'</small></div></div>'
 }).join('')
 const toggle='<label class="shared-games"><input type="checkbox" '+(sharedOnly?'checked':'')+' onchange="sharedOnly=this.checked;draw()">'+T('Только общие матчи','Shared games only')+'</label>'
 const head='<section class="duel"><div class="duel-head">'+portraits+'</div>'+toggle
 if(rolls.some(r=>!r.count))return head+'<p class="no-games">'+T('Недостаточно матчей для сравнения. Измени выбор игроков или фильтры.','Not enough matches. Change players or filters.')+'</p></section>'
 const [left,right]=rolls.map(playerSkills)
 const rows=left.map(([label,a],i)=>{
  const b=right[i][1]
  const leader=a===b?T('Поровну','Tied'):e(players[a>b?0:1].name)+' +'+Math.abs(a-b)
  return '<div class="duel-row"><b class="'+(a>b?'ahead':'')+'">'+a+'</b>'+
   '<div class="duel-track"><i style="width:'+a+'%"></i></div>'+
   '<div class="duel-label">'+label+'<small>'+leader+'</small></div>'+
   '<div class="duel-track"><i style="width:'+b+'%"></i></div><b class="'+(b>a?'ahead':'')+'">'+b+'</b></div>'
 }).join('')
 return head+rows+'</section>'
}
function analysis(){
 let pairs=[]
 P.forEach((p,i)=>P.slice(i+1).forEach(q=>{let l=ms.filter(m=>[p,q].every(x=>m.players.includes(x.id)));if(l.length)pairs.push([name(p.id)+' + '+name(q.id),l.length,sum(l,p.id)['trade/'+q.id],sum(l,q.id)['trade/'+p.id]])}))
 let week=ms.filter(m=>Date.now()-Date.parse(m.session.slice(0,10))<604800000)
 let best=P.map(p=>[p,sum(week,p.id)]).filter(a=>a[1].n).sort((a,b)=>ov(b[1])-ov(a[1]))[0]
 return duel()+'<details class="fold"><summary>'+T('Таблица всего состава','Full roster table')+'</summary>'+comparisonTable(best?.[0])+'</details><details class="fold"><summary>'+T('Командная игра и карты','Team play and maps')+'</summary>'+title(T('Связки · размены за 5 секунд','Pairs · trades in 5s'))+table(['A + B','Matches','A → B','B → A'],pairs)+title(T('Реализация раундов','Round conversion'))+table(['Map','T','CT',T('После установки','Post-plant'),T('Ретейк','Retake')],[...new Set(ms.map(m=>m.map))].map(k=>{let all=ms.filter(m=>m.map===k).flatMap(m=>m.rounds);return [e(k),...['T','CT','T','CT'].map((side,i)=>{let r=all.filter(a=>a.side===side&&(i<2||a.plant));return r.filter(a=>a.win).length+'/'+r.length})]}))+opponents(ms)+'</details>'
}
let coachSession='',coachSide='',reviewContext=null
function roundEvidence(list,s,side=''){
 return list.flatMap(m=>m.rounds.flatMap((r,j)=>{
  const x=r.stats[s]
  if(!x||side&&r.side!==side)return []
  const kills=r.log.filter(a=>a[1]==='K'&&a[2]===s&&r.teams[a[3]]&&r.teams[a[3]]!==r.teams[s])
  const death=r.log.find(a=>a[1]==='K'&&a[3]===s)
  const last=kills.findLast(a=>a[0]<death?.[0])
  const fast=!!(last&&death&&death[0]-last[0]<=320)
  const flashes=(r.teamFlashes||[]).filter(a=>a[1]===s)
  const low=!!(x.d&&!x.k&&!x.a&&!x.traded&&(x.damage||0)<40)
  return [{m,j,r,x,kills,death,last,fast,flashes,low}]
 }))
}
const totalOf=(rows,key)=>rows.reduce((n,a)=>n+(a.x[key]||0),0)
function viewEvidence(game,roundNo,tick){
 reviewContext={game,roundNo,top:window.scrollY}
 heightMode=0
 openMatch(game,roundNo,()=>{
  selected=id
  seek(Math.max(0,tick-256))
  $('.arena').scrollIntoView({block:'start'})
 })
}
function returnToCoach(){
 const top=reviewContext?.top||0
 reviewContext=null
 go(4);scrollTo(0,top)
}
function clip(row,tick){
 const {m,j,r}=row
 return btn('viewEvidence('+ms.indexOf(m)+','+j+','+tick+')','▶　'+e(mapName(m.map))+' · '+r.side+' R'+(j+1)+' · '+fmt(tick),'clip')
}
function strengths(rows){
 const n=k=>totalOf(rows,k),op=n('op'),fd=n('fd'),wins=rows.filter(a=>a.x.op&&a.r.win).length
 const awp=rows.filter(a=>a.x['shot/awp']),effective=awp.filter(a=>a.x['gun/awp'])
 const multi=rows.filter(a=>a.x.multi),assisted=rows.filter(a=>a.x.a)
 let title,body,example,tick
 if(effective.length>=3&&effective.length*2>=awp.length){
  title=T('Сохрани игру с AWP','Keep creating chances with the AWP')
  body=T('Ты сделал хотя бы один фраг с AWP в '+effective.length+' из '+awp.length+' раундов, где стрелял из неё. Всего '+n('gun/awp')+' фрагов. Посмотри, с какой позиции ты начал удачный раунд и куда мог уйти после выстрела.','You got an AWP kill in '+effective.length+' of '+awp.length+' rounds with an AWP shot, for '+n('gun/awp')+' kills. Review the starting angle and the escape route.')
  example=effective.find(a=>a.r.win&&a.x.op)||effective[0];tick=example.kills.find(a=>a[4]==='awp')?.[0]
 }else if(assisted.length>=3&&assisted.length>=rows.length*.22){
  title=T('Ты помогаешь завершать дуэли','You help teammates finish fights')
  body=T('У тебя '+n('a')+' ассистов в '+assisted.length+' из '+rows.length+' раундов. Сохрани игру в паре. Перед выходом назови, кого будешь разменивать.','You recorded '+n('a')+' assists across '+assisted.length+' of '+rows.length+' rounds. Keep pairing up and call whose trade you cover.')
 }else if(op>fd&&op>=3){
  title=T('Первые дуэли в плюс','Positive opening balance')
  body=T('Ты открыл '+op+' раундов и погиб первым '+fd+' раз. Из твоих открытий команда выиграла '+wins+' из '+op+'. Повтори удачный тайминг с тем же прикрытием.','You opened '+op+' rounds and died first '+fd+' times. Your team converted '+wins+' of '+op+' openings. Reuse a winning timing with the same cover.')
  example=rows.find(a=>a.x.op&&a.r.win)||rows.find(a=>a.x.op);tick=example.kills[0]?.[0]
 }else if(multi.length){
  title=T('Как получился второй фраг','How the second kill happened')
  body=T('В '+multi.length+' из '+rows.length+' раундов ты забрал минимум двоих. Сравни укрытие и положение прицела перед вторым контактом с неудачными дуэлями.','You got multiple kills in '+multi.length+' of '+rows.length+' rounds. Compare your cover and crosshair before the second contact with a lost duel.')
  example=multi.find(a=>a.r.win)||multi[0];tick=example.kills[1]?.[0]
 }else{
  title=T('Ориентир для разбора','Review baseline')
  body=T('Пока мало повторяющихся удачных эпизодов. Из '+rows.length+' раундов команда выиграла '+n('win')+'. Сравни свою позицию в начале двух разных раундов.','Few repeated successes yet. Your team won '+n('win')+' of '+rows.length+' rounds. Compare two starting positions.')
 }
 return '<article class="positive"><small class="tag">'+T('ЧТО СОХРАНИТЬ','WHAT TO KEEP')+'</small><h3>'+title+'</h3><p>'+body+'</p>'+(example&&tick!=null?clip(example,tick):'')+'</article>'
}
function coachTopics(rows){
 const all=rows.length,n=k=>totalOf(rows,k)
 const fast=rows.filter(a=>a.fast),frag=rows.filter(a=>a.x.k),loss=fast.filter(a=>!a.r.win)
 const flashed=rows.filter(a=>a.x.badflash),first=rows.filter(a=>a.x.fd&&!a.x.traded),ahead=rows.filter(a=>a.x.ahead)
 const low=rows.filter(a=>a.low)
 const topics=[]
 function add(priority,key,items,title,body,action,drill,getTick){
  if(items.length)topics.push({priority,key,items,title,body,action,drill,getTick})
 }
 add(loss.length/all>=.08?6:2,'fast',fast,T('Что происходит после фрага','What happens after a kill'),
 T('В '+fast.length+' из '+frag.length+' раундов с фрагом ты погиб в следующие 5 секунд после последнего убийства. Из них '+loss.length+' проиграны. Проверь, был ли путь отхода и кто держал следующий угол.','In '+fast.length+' of '+frag.length+' rounds with a kill, you died within 5 seconds of your last kill. Your team lost '+loss.length+' of those. Check the exit and who covered the next angle.'),
 T('До пика выбери укрытие. После фрага смести угол и попроси напарника принять второй контакт. Если нужно остановить выход на плент, оцени, стоит ли остаться.','Pick cover before peeking. After a kill, change angles and ask a teammate to take the next contact. Weigh staying if you must stop a site hit.'),
 T('Пересмотри до трёх таких смертей. Перед каждой поставь паузу и назови безопасный отход или причину остаться.','Review up to three quick deaths. Pause before each and name an exit or a reason to hold.'),a=>a.last[0])
 add(flashed.length/all>=.15?7:flashed.length/all>=.10?5:3,'flash',flashed,T('Согласуй флешку с выходом','Sync flashes with the entry'),
 T('В '+flashed.length+' из '+all+' раундов твои флешки ослепили союзников минимум на 2 секунды. Всего '+n('badflash')+' таких попаданий по своим при '+n('util/flashbang')+' бросках. Один бросок мог задеть нескольких.','In '+flashed.length+' of '+all+' rounds your flashes blinded teammates for at least 2 seconds. There were '+n('badflash')+' such hits over '+n('util/flashbang')+' throws. One throw can hit multiple allies.'),
 T('Перед броском назови точку взрыва и дай отсчёт. Если союзник уже вышел, перенеси флешку за его спину или придержи её.','Call the burst location and count down. If a teammate is already out, flash behind them or hold it.'),
 T('Отработай пять выходов в паре. Цель — ни одного ослепления своего на 2 секунды и дольше.','Drill five paired entries. Aim for zero teammate blinds lasting at least two seconds.'),a=>a.flashes[0]?.[0])
 add(first.length/all>=.06?5:2,'first',first,T('Сделай первый контакт разменным','Make first contact tradable'),
 T('Из '+n('fd')+' первых смертей '+first.length+' остались без размена за 5 секунд. Посмотри на дистанцию до второго игрока и момент выхода.','Of '+n('fd')+' opening deaths, '+first.length+' went untraded for five seconds. Check spacing and timing.'),
 T('На T дождись готовности второго номера. На CT после первого выстрела уходи за укрытие, если никто не может тебя разменять.','On T, wait for the second player. On CT, fall back after the first shot if nobody can trade.'),
 T('На трёх первых контактах заранее договорись, кто принимает повторный пик.','Before three opening fights, agree who covers the next peek.'),a=>a.death?.[0])
 add(low.length/all>=.25?6:low.length/all>=.2?4:1,'low',low,T('Проверь, как ты входишь в дуэль','Review your approach to duels'),
 T('В '+low.length+' из '+all+' раундов ты погиб без фрага, ассиста и быстрого размена, нанеся меньше 40 урона. Проверь, сколько углов открывал одновременно. Польза дымов и информации здесь не измеряется.','In '+low.length+' of '+all+' rounds you died below 40 damage with no kill, assist or quick trade. Check how many angles you exposed. Smokes and calls are not measured here.'),
 T('Разбей выход на два движения. Сначала открой один угол с готовым прицелом, затем смещайся под прикрытие напарника.','Split the peek in two. Clear one angle with your crosshair ready, then move with cover.'),
 T('Выбери один проблемный выход. Пройди его пять раз с остановкой перед каждым новым углом.','Pick one difficult entry. Repeat it five times, stopping before each new angle.'),a=>a.death?.[0])
 add(ahead.filter(a=>!a.r.win).length/all>=.04?4:1,'ahead',ahead,T('Проверь риск при преимуществе','Check risk when ahead'),
 T('В '+ahead.length+' раундах ты погиб при перевесе минимум в два игрока. Команда проиграла '+ahead.filter(a=>!a.r.win).length+' из них. Сам факт смерти не доказывает ошибку.','You died with a lead of two or more players in '+ahead.length+' rounds. Your team lost '+ahead.filter(a=>!a.r.win).length+' of them. A death alone is not proof of a mistake.'),
 T('При 5v3 и 4v2 проверь время, бомбу и позиции своих. Если соперник должен идти к тебе, сыграй перекрёстно.','At 5v3 or 4v2, check time, bomb and teammates. Set a crossfire when opponents must come to you.'),
 T('В следующих трёх ситуациях с перевесом проговори, с кем держишь перекрёстный огонь.','In the next three advantages, call your crossfire partner.'),a=>a.death?.[0])
 return topics.sort((a,b)=>b.priority-a.priority||b.items.length-a.items.length)
}
function episodeText(a,key,tick){
 const place=placeAt(a.r,id,tick),area=place?e(T(zones[place]||place,place))+' · ':''
 const weapon=e(a.death?.[4]||'—')
 const result=a.r.win?T('Раунд выигран','Round won'):T('Раунд проигран','Round lost')
 let text=''
 if(key==='fast'){
  const time=((a.death[0]-a.last[0])/64).toFixed(1)
  text=T('Фраг с '+e(a.last[4])+', через '+time+' с тебя убили с '+weapon+'.','Kill with '+e(a.last[4])+', killed by '+weapon+' after '+time+'s.')
 }else if(key==='flash'){
  const time=a.flashes[0][2]
  text=T('Союзник ослеп на '+time+' с.','A teammate was flashed for '+time+'s.')
 }else if(key==='low')text=T('До смерти ты нанёс '+(a.x.damage||0)+' урона.','You dealt '+(a.x.damage||0)+' damage before dying.')
 else if(key==='first')text=T('Тебя убили первым с '+weapon+'.','You died first to '+weapon+'.')
 else text=T('Смерть при перевесе минимум в два игрока.','Death while at least two players ahead.')
 return '<p class="clipNote">'+area+text+' '+result+'.</p>'
}
function topicCard(topic,i){
 const {items,title,body,action,drill,getTick}=topic
 const examples=items.slice().sort((a,b)=>Number(a.r.win)-Number(b.r.win))
 const timed=examples.filter(a=>getTick(a)!=null)
 const clips=timed.map(a=>clip(a,getTick(a)))
 const countT=items.filter(a=>a.r.side==='T').length
 const split=T('Раунды с эпизодом','Rounds with this event')+'　T '+countT+'　·　CT '+(items.length-countT)
 const note=timed.length?episodeText(timed[0],topic.key,getTick(timed[0])):''
 return '<article class="focusCard"><small class="tag">'+T('РАЗБОР','REVIEW')+'　0'+(i+1)+'</small><h3>'+title+'</h3><small>'+split+'</small><p>'+body+'</p>'+(i?'<strong>'+T('Что изменить','Adjustment')+'</strong><p>'+action+'</p>':'')+'<strong>'+T('Упражнение','Drill')+'</strong><div class="exercise">'+drill+'</div>'+ (clips.length?'<div class="row">'+clips[0]+'</div>'+note:'')+'<div class="row">'+clips.slice(1,2).join('')+'</div>'+(clips.length>2?'<details><summary>'+T('Ещё эпизоды','More clips')+' · '+(clips.length-2)+'</summary><div class="row">'+clips.slice(2).join('')+'</div></details>':'')+'</article>'
}
function sideReport(rows){
 const sides=['T','CT'].map(side=>{
  const list=rows.filter(a=>a.r.side===side),n=k=>totalOf(list,k)
  return {side,count:list.length,damage:list.length?n('damage')/list.length:null,first:n('op'),fd:n('fd'),tr:n('tr'),flash:n('badflash'),k:n('k'),d:n('d')}
 })
 const [a,b]=sides.slice().sort((u,v)=>u.damage-v.damage)
 const comment=a.count>=10&&b.count>=10&&b.damage-a.damage>=10?
 T('За '+a.side+' ты наносишь в среднем на '+(b.damage-a.damage).toFixed(1)+' урона за раунд меньше. Выбери эту сторону сверху и сравни первые контакты. Состав карт и экономика могли повлиять на разницу.','Your '+a.side+' ADR is '+(b.damage-a.damage).toFixed(1)+' lower. Select that side above to review early contacts. Maps and economy can affect the gap.'):''
 return title(T('Атака и защита','Attack and defense'))+table([T('Сторона','Side'),'R','ADR','K / D',T('Первые + / −','Opening K / D'),T('Размены','Trades'),T('Флешки по своим ≥2 с','Ally blinds ≥2s')],sides.map(a=>[a.side,a.count,a.damage?.toFixed(1)??'—',a.k+' / '+a.d,a.first+' / '+a.fd,a.tr,a.flash]))+(comment?'<p>'+comment+'</p>':'')
}
function personalReview(rows){
 const cards=rows.flatMap(({m,j})=>m.notes.filter(n=>n.player===id&&n.round===j+1).map(n=>{
  const text=en?n.en:n.ru
  const time=text.match(/^(\d+):(\d{2})/)
  const tick=n.tick??(time?(+time[1]*60 + +time[2])*64:0)
  return btn('viewEvidence('+ms.indexOf(m)+','+j+','+tick+')',
   '<b>▶ '+e(mapName(m.map))+' · '+m.rounds[j].side+' · '+T('Раунд ','Round ')+(j+1)+'</b><span>'+e(text)+'</span>','match-note')
 }))
 return cards.length?title(T('Личный разбор','Personal review'))+cards.join(''):''
}
function coach(){
 const list=ms.filter(m=>m.players.includes(id)),dates=sessions(list).reverse()
 if(!dates.length)return switches()+empty()
 if(!dates.includes(coachSession))coachSession=dates[0]
 const games=list.filter(m=>m.session===coachSession),all=roundEvidence(games,id)
 if(games.some(m=>!m._replay)){
  const session=coachSession,player=id
  Promise.all(games.map(loadReplay)).then(()=>{
   if(page===4&&coachSession===session&&id===player)draw()
  }).catch(()=>{
   const message=$('#coach-loading')
   if(message)message.textContent=T('Ошибка загрузки повторов','Replay loading failed')
  })
  return switches()+'<p id="coach-loading">'+T('Загрузка эпизодов…','Loading clips…')+'</p>'
 }
 const rows=all.filter(a=>!coachSide||a.r.side===coachSide)
 const controls=switches()+'<div class="row coachControls">'+opt(dates.map(d=>[d,d]),coachSession,'coachSession=this.value;draw()')+opt([['',T('Обе стороны','Both sides')],['T','T'],['CT','CT']],coachSide,'coachSide=this.value;draw()')+'<small>'+T('Матчей','Matches')+' · '+new Set(rows.map(a=>a.m)).size+'　'+T('Раундов','Rounds')+' · '+rows.length+'</small></div>'
 if(!rows.length)return controls+empty()
 const topics=coachTopics(rows),lead=topics[0],player=P.find(p=>p.id===id)
 const n=k=>totalOf(rows,k),first=n('op'),lost=n('fd')
 const overviewText=first+lost>=5?T('Ты выиграл '+first+' из '+(first+lost)+' первых дуэлей. ','You won '+first+' of '+(first+lost)+' opening duels. '):''
 const utilityNote=!n('util/flashbang')&&rows.length>=25?T(' За '+rows.length+' раундов ты не бросил ни одной флешки. Если закуп позволяет, подготовь одну под выход напарника.',' No flashes thrown in '+rows.length+' rounds. When economy permits, prepare one for a teammate.'):''
 const plan=lead?overviewText+lead.action+utilityNote:T('Выбери один выход и согласуй с напарником, кто первым проверит угол.','Choose one entry and agree who clears first.')
 const main='<section class="brief"><small class="tag">'+e(player.name)+'　/　'+T('НА СЛЕДУЮЩУЮ ИГРУ','NEXT MATCH')+'</small><h2>'+(lead?({fast:T('Подготовь отход до первого выстрела','Plan your exit before firing'),first:T('Выходи с поддержкой','Take first contact with backup'),low:T('Открывай по одному углу','Clear one angle at a time'),flash:T('Дай напарнику время отвернуться','Give your teammate time to turn'),ahead:T('Сохрани численное преимущество','Protect the player advantage')})[lead.key]:T('Закрепи удачные решения','Keep the good habits'))+'</h2><p>'+plan+'</p><div class="row">'+(lead?btn("document.getElementById('reviewList').scrollIntoView()",T('Разобрать эпизоды ↓','Review clips ↓'),'jump'):'')+'<small>'+T('Первые дуэли','Opening duels')+'　'+first+' / '+lost+'　 ·　'+n('tr')+' '+T('разм.','trades')+'　 ·　'+(n('damage')/rows.length).toFixed(1)+' ADR</small></div></section>'
 const previous=dates[dates.indexOf(coachSession)+1],before=previous?roundEvidence(list.filter(m=>m.session===previous),id,coachSide):[]
 const rates=r=>[totalOf(r,'badflash'),totalOf(r,'ahead'),totalOf(r,'fd'),r.filter(a=>a.fast).length,r.filter(a=>a.low).length]
 const prev=rates(before),labels=T(['Ослепления своих ≥2 с','Смерти при +2 и больше','Первые смерти','Смерти за 5 с после фрага','Смерти с уроном <40 без K/A и размена'],['Ally blinds ≥2s','Deaths with +2 or more','Opening deaths','Deaths within 5s after kill','Deaths under 40 damage, no K/A or trade'])
 const trend=title(T('Контроль прогресса','Progress check'))+table([T('Показатель','Metric'),T('Всего','Total'),T('На 10 раундов','Per 10 rounds'),before.length?e(previous)+' / 10 R':T('Ранее','Previous')],rates(rows).map((v,i)=>[labels[i],v,(v*10/rows.length).toFixed(2),before.length?(prev[i]*10/before.length).toFixed(2):'—']))
 const coaching=topics.length?'<div id="reviewList">'+title(T('Что стоит пересмотреть','What to review'))+'<div class="grid">'+topics.slice(0,2).map(topicCard).join('')+'</div>'+(topics.length>2?'<details><summary>'+T('Другие ситуации','Other situations')+' · '+(topics.length-2)+'</summary><div class="grid">'+topics.slice(2).map((a,i)=>topicCard(a,i+2)).join('')+'</div></details>':'')+'</div>':''
 return controls+(rows.length<30?'<p class="sample">'+T('Меньше 30 раундов. Выводы относятся только к этим эпизодам.','Under 30 rounds. Treat findings as specific to these plays.')+'</p>':'')+'<div class="briefGrid">'+main+strengths(rows)+'</div>'+personalReview(rows)+coaching+sideReport(all)+trend+'<p>'+T('Приоритеты выбраны по правилам для повторяющихся ситуаций. Они не доказывают причину поражения. В повторе проверь угол, тайминг и прикрытие. Для сравнения сессий выбери одинаковые режим и карту.','Priorities use rules for recurring events. They do not establish why a round was lost. Review angles, timing and cover. Filter to the same mode and map when comparing sessions.')+'</p>'
}
function tactics(){return '<div class="grid">'+[...db.tactics,...[['Mirage · T','Контроль мида','Mid control','AWP держит окно. Второй номер даёт дым в коннектор. Энтри идёт под флешку с топ-мида.','AWP holds window. Second player smokes connector. Entry peeks on a top-mid flash.'],['Ancient · CT','Удержание B','Holding B','Первый контакт с рампы, отход в укрытие. Партнёр из Cave готовит флешку и размен.','Take ramp contact, fall back. Cave prepares a flash and trade.'],['Anubis · CT','Ретейк A','A retake','Назови игрока с набором и время. Закрой Main дымом. Один обезвреживает, остальные держат выходы.','Call kit and time. Smoke Main. One defuses, others cover.']]].map(a=>'<article><small class="tag">'+e(a[0])+'</small><h3>'+e(a[en?2:1])+'</h3><p>'+e(a[en?4:3])+'</p></article>').join('')+'</div>'}
const revealIO=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(es=>{for(const x of es)if(x.isIntersecting){x.target.classList.add('is-visible');revealIO.unobserve(x.target)}},{rootMargin:'0px 0px -32px 0px'}):null
function draw(){
 if(page!==2)reviewContext=null
 stopPlay();board=null;heat=false;selected="";lastFeed=-1;manualFeed=false
 document.documentElement.lang=en?'en':'ru'
 $('#lang').textContent=en?'RU':'EN'
 $('nav').innerHTML=tab().map((n,i)=>i===1?'':btn('go('+i+')',n,(i===page||i===0&&page===1)?'on':'')).join('')
 ms=db.matches.filter(m=>(!mode||m.mode===mode)&&(!map||m.map===map)&&(!group||(group==='solo')===(m.players.length===1))&&(!period||Date.now()-Date.parse(m.session.slice(0,10))<period*86400000))
 $('main').innerHTML=(page&&!(page===2&&matchScreen!=='list')?heading(tab()[page]):'')+[home,profilePage,matches,analysis,coach,tactics][page]()+([0,1,3].includes(page)?help():'')+ '<footer><small>CS2 JOURNAL　 /　 '+T('Состав 2+ · Форма за последние 5 игр · Рейтинги предварительные','Team 2+ · Last 5 games for form · Provisional ratings')+'</small>　'+guide()+'</footer>'
 if(revealIO&&document.querySelectorAll)document.querySelectorAll('.reveal').forEach(el=>revealIO.observe(el))
 if(page===2&&matchScreen==='replay'&&ms.length){
  if(ms[mi]._replay)paint(0)
  else openMatch(mi,ri)
 }
}
$('#lang').onclick=()=>{en=!en;draw()}
if(window.location?.hash==='#analysis')page=3
if(window.location?.hash==='#matches')page=2
if(window.location?.hash==='#roster-profile')rosterSelection=0
draw()
