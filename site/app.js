const $=s=>document.querySelector(s),P=db.players.filter(p=>p.id),T=(a,b)=>en?b:a,e=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),name=id=>e(P.find(p=>p.id===id)?.name||id),colors=['#bc9aff','#66e8cd','#94abff','#ffc787','#ee9fff','#8ebad7']
let en=false,page=0,id=P[0].id,mode='',group='',map='',mi=0,ri=0,clock,ms=[],D=[],period=0
const tab=()=>T(['Обзор','Игроки','Матчи','Аналитика','Тренер','Тактики'],['Overview','Players','Matches','Analysis','Coach','Playbook'])
const btn=(a,b,c='')=>'<button class="'+c+'" onclick="'+a+'">'+b+'</button>',go=n=>{page=n;draw();scrollTo(0,0)},profile=i=>{id=db.players[i].id;go(1)},opt=(items,v,action)=>'<select onchange="'+action+'">'+items.map(([a,b])=>'<option value="'+e(a)+'" '+(String(a)===String(v)?'selected':'')+'>'+e(b)+'</option>').join('')+'</select>'
const title=x=>'<h2>'+x+'</h2>',box=x=>'<div class="panel">'+x+'</div>',tiles=xs=>'<div class="tiles">'+xs.map(([a,b])=>'<div class="tile"><p>'+a+'</p><b>'+b+'</b></div>').join('')+'</div>',table=(h,rs)=>box('<table><tr>'+h.map(x=>'<th>'+x+'</th>').join('')+'</tr>'+rs.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</table>'),empty=()=>box('<h3>'+T('Пока нет матчей','No matches yet')+'</h3><p>'+T('Измените фильтры или добавьте демку через агента.','Change filters or add a demo through your agent.')+'</p>'+guide()),guide=()=>'<a href="https://github.com/crowich/cs2-journal#readme">'+T('Как добавить матч ↗','How to add matches ↗')+'</a>'
const sum=(list,s)=>{let x={};for(let m of list)for(let r of m.rounds)for(let [k,v] of Object.entries(r.stats[s]||{}))x[k]=(x[k]||0)+v;return new Proxy(x,{get:(o,k)=>k==='periodScore'?rating(s,'9999',list,Infinity).score:o[k]||0})}
const round=Math.round,ov=x=>x.periodScore,kd=x=>x.d?(x.k/x.d).toFixed(2):x.k?'∞':'—',pct=(a,b)=>b?round(a/b*100)+'%':'—',adr=x=>x.n?(x.damage/x.n).toFixed(1):'—'
// db.matches ordered by session and match order, newest first. External data never enters this calculation.
const metrics=x=>[x.damage,x.k-x.d,x.a,x.op-x.fd,x.tr,x.survive]
const core=v=>(v[0]+v[1]+v[2])/3
const grade=v=>Math.min(99,round(v))
function comparison(m,s){
 const x=m.lobby?.[s], eligible=y=>y&&y.n>0&&2*y.n>=m.rounds.length
 if(!eligible(x))return null
 const others=Object.entries(m.lobby).filter(([id,y])=>id!==s&&eligible(y)).map(([,y])=>y)
 if(!others.length)return null
 // Cross products keep equal rates tied even with unequal round counts.
 const ranks=metrics(x).map((value,i)=>50+50*others.reduce((a,y)=>
  a+Math.sign(value*y.n-metrics(y)[i]*x.n),0)/others.length)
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
 const means=rows[0].ranks.map((_,i)=>rows.reduce((a,r)=>a+r.ranks[i]*r.x.n,0)/n)
 const ordered=rows.map(r=>r.points).sort((a,b)=>a-b)
 const pot=count>=4?grade(ordered[Math.ceil(.75*count)-1]):'—'
 return {score:grade(core(means)),pot,count,n,attributes:means.map(grade),rows}
}
const overall=s=>rating(s).score,potential=s=>rating(s).pot
function form(s,until='9999',games=db.matches){
 const {rows,count}=rating(s,until,games,5)
 const total=count*(count+1)/2
 const score=count?round(rows.reduce((sum,r,i)=>sum+r.points*(count-i),0)/total):'—'
 return {score,count,rows}
}
const formText=f=>f.count?f.score+'/100':'—'
function formDetails(f){
 if(!f.count)return ''
 return '<details><summary>'+T('Форма за последние игры','Recent form')+' · '+f.count+'/5</summary><p>'+
 T('Чем свежее матч, тем больше его вес. Берём до пяти игр без фильтров. Округляем только итог.','Newer matches carry more weight. Up to five games across all filters. Only the result is rounded.')+'</p>'+
 table([T('Сессия','Session'),T('Карта','Map'),T('Балл','Score'),T('Вес','Weight')],f.rows.map(({m,points},i)=>[e(m.session),e(m.map)+' #'+e(m.order??m.id),points.toFixed(2),f.count-i]))+'</details>'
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
function plot(f,i){
 const data=f.rows.slice().reverse()
 if(!data.length)return '<span class="plot"></span>'
 const pts=data.map(({points},j)=>[data.length===1?150:18+264*j/(data.length-1),55-points*.48])
 const line='M'+pts.join(' L')
 return '<svg class="plot" viewBox="0 0 300 65" preserveAspectRatio="none" role="img"><title>'+data.map(r=>e(r.m.map)+' '+round(r.points)).join(' → ')+'</title><defs><linearGradient id="area'+i+'" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".3"/><stop offset="1" stop-color="currentColor" stop-opacity=".02"/></linearGradient></defs><path d="'+line+' V66 H'+pts[0][0]+'Z" fill="url(#area'+i+')"/><path d="'+line+'" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>'+pts.map(([x,y],j)=>'<circle cx="'+x+'" cy="'+y+'" r="'+(j===pts.length-1?4.8:3.5)+'"/>').join('')+'</svg>'
}
function card(p,i){
 const f=form(p.id)
 return '<button class="card" style="--c:'+colors[i%6]+'" onclick="profile('+db.players.indexOf(p)+')"><span class="statline">'+identity(p)+'<span class="ovr">'+overall(p.id)+'<small>OVR</small></span></span><span class="statline">'+T('Форма','Form')+'<b>'+f.score+'<small> / 100</small></b></span>'+plot(f,i)+'</button>'
}
function switches(){
 return '<div class="switches">'+P.map(p=>btn("id='"+p.id+"';draw()",avatar(p)+e(p.name),'row '+(id===p.id?'on':''))).join('')+'<a href="https://steamcommunity.com/profiles/'+id+'" target="_blank" rel="noreferrer">Steam ↗</a></div>'
}
function resetFilters(){mode=map=group='';period=mi=ri=0;draw()}
function heading(label){
 return '<div class="heading"><div><span class="tag">'+e(db.name)+'　/　CS2</span><h1>'+label+'</h1></div>'+(page===5?'':filters())+'</div>'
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
 return btn('openMatch('+ms.indexOf(m)+',0)',art(m.map)+'<span class="meta"><strong>'+e(mapName(m.map))+'</strong><small>'+e(m.mode)+' · '+e(m.session.slice(0,10).split('-').reverse().join('.'))+'</small></span><span class="people">'+m.players.map(s=>avatar(P.find(p=>p.id===s))).join('')+'</span><span class="result '+(tie?'muted':win?'good':'bad')+'">'+a+' : '+b+'<i>'+(tie?'D':win?'W':'L')+'</i></span>'+icon(6),'game')
 }).join('')+'</div>':empty()
}
let allGames=false
function summaryPanel(){
 const games=ms.length,w=ms.filter(m=>score(m)[0]>score(m)[1]).length,l=ms.filter(m=>score(m)[0]<score(m)[1]).length
 const palette=['#53dfb1','#ff8494','#83859c']
 const ring=games?'conic-gradient('+palette[0]+' '+100*w/games+'%,'+palette[1]+' 0 '+100*(w+l)/games+'%,'+palette[2]+' 0)':'#292937'
 return '<section class="block"><div class="row between"><h2>'+T('Результаты','Results')+'</h2><small>'+ms.reduce((a,m)=>a+m.rounds.length,0)+' '+T('раундов','rounds')+'</small></div><div class="summaryBody"><div class="donut" style="background:'+ring+'"><span>'+pct(w,games)+'<small>'+T('Побед','Win rate')+'</small></span></div><div class="legend"><div>'+T('Матчи','Matches')+'<b>'+games+'</b></div>'+[w,l,games-w-l].map((v,i)=>'<div><i style="background:'+palette[i]+'"></i>'+T(['Победы','Поражения','Ничьи'],['Wins','Losses','Draws'])[i]+'<b>'+v+'</b></div>').join('')+'</div></div></section>'
}
function home(){
 return heading(T('Обзор команды','Team overview'))+'<div class="section row between"><h2>'+T('Состав','Roster')+'</h2>'+btn('go(3)',T('Сравнить игроков →','Compare players →'),'link')+'</div><div class="cards">'+P.map(card).join('')+'</div><div class="dashboard"><div class="block"><div class="row between"><h2>'+T('Последние матчи','Recent matches')+'</h2>'+(ms.length>5?btn('allGames=!allGames;draw()',allGames?T('Свернуть','Show less'):T('Все матчи','All matches')+' ('+ms.length+') →','link'):'')+'</div>'+history(allGames?ms:ms.slice(0,5))+'</div><div class="side">'+summaryPanel()+overview()+'</div></div>'
}
function sessions(list){return [...new Set(list.map(m=>m.session))].sort()}
function profilePage(){
 let list=ms.filter(m=>m.players.includes(id)),x=sum(list,id),ss=sessions(list),attrs=T(['ADR','Баланс K−D','Ассисты','Баланс первых дуэлей','Размены','Выживаемость'],['ADR','K−D balance','Assists','Opening balance','Trades','Survival'])
 let roll=rating(id),recent=form(id),head=switches()+tiles([['OVR · '+roll.count+'/20',roll.score],['P75',potential(id)],[T('Форма','Form')+' · '+recent.count+'/5',formText(recent)],[T('Сессия','Session'),'<span style="font-size:17px">'+e(ss.at(-1)||'—')+'</span>']])+ '<p>'+T('OVR — среднее первых трёх параметров. 50 — середина лобби. До 20 игр оценка предварительная. P75 — верхний квартиль матчей. Форма учитывает до пяти последних игр независимо от фильтров.','OVR averages the first three stats. 50 is lobby midpoint. Provisional below 20 games. P75 is the upper match quartile. Form uses up to five recent games regardless of filters.')+'</p>'
 head+=formDetails(recent)
 if(!x.n)return head+empty()
 let gun=Object.keys(x).filter(k=>k.startsWith('shot/')).map(k=>[e(k.slice(5)),x[k],x['gun/'+k.slice(5)]])
 let hist=ss.map(s=>{let z=rating(id,s);return [e(s),form(id,s).score,z.score,...z.attributes]})
 return head+'<div class="grid"><article><h3>'+name(id)+' · '+T('Относительно лобби','Lobby comparison')+'</h3><p>'+roll.n+' '+T('раундов в OVR','OVR rounds')+' · '+roll.count+'/20'+'</p>'+roll.attributes.map((v,i)=>attrs[i]+'　<b>'+v+'</b><div class="bar"><div style="width:'+v+'%"></div></div>').join('')+'</article><article><h3>'+T('Механика','Mechanics')+'</h3>'+[['K / D / A',[x.k,x.d,x.a].join(' / ')],['HS',pct(x.hs,x.k)],['KAST',pct(x.kast,x.n)],['Opening',x.op+' / '+x.fd],[T('Выстрелы на скорости >80','Shots at speed >80'),pct(x.moving,x.shots)],[T('Переводы за ≤2 с','Switches ≤2 s'),x.switch],[T('Средний угол','Mean yaw change'),x.switch?round(x.angle/x.switch)+'°':'—'],[T('Между попаданиями','Between hits'),x.switch?round(x.delay*1000/64/x.switch)+' ms':'—'],[T('Союзник при смерти','Ally at death'),x.sample?round(x.near/x.sample)+' u':'—'],[T('Рекорд фрагов','Kill record'),Math.max(...list.map(m=>sum([m],id).k))],['XP',10*x.n+20*x.win],[T('Уровень','Level'),1+Math.floor((10*x.n+20*x.win)/500)]].map(([a,b])=>'<p class="row between">'+a+'<b>'+b+'</b></p>').join('')+'</article></div>'+breakdown(roll)+title(T('Динамика после сессий','After each session'))+'<div class="spark">'+hist.map(h=>'<div style="height:'+h[1]+'px">'+h[1]+'</div>').join('')+'</div>'+table(['Session',T('Форма','Form'),'OVR',...attrs],hist)+title(T('Оружие','Weapons'))+table(['Weapon',T('Выстрелы','Shots'),T('Убийства','Kills')],gun)+tiles([['Flash · '+T('враги','enemy'),x.enemy],['Flash · '+T('свои','team'),x.ally],['Flash · self',x.self],['HE + Fire',x.ud]])+extra(list,x)+history(list)+opponents(list)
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
 '<p>'+T('Все игры окна без фильтров. В скобках — балл за матч. R — вес в раундах, N — число других игроков для сравнения.','Unfiltered rating window. Scores in brackets. R is round weight, N counts other players compared.')+'</p>'+
 table([T('Карта','Map'),'R','N','ADR','K−D / R','A / R',T('Балл','Score')],roll.rows.map(({m,x,peers,ranks,points})=>
 [e(m.session)+' · '+e(m.map)+' #'+(m.order??e(m.id)),x.n,peers,...metrics(x).slice(0,3).map((v,i)=>(v/x.n).toFixed(i?3:1)+' ('+grade(ranks[i])+')'),grade(points)]))
}
function help(){
 return '<details><summary>'+T('Как читать показатели','Reading the numbers')+'</summary><p>'+T('Берём последние 20 демок, где игрок и хотя бы один другой участник сыграли минимум половину раундов каждый. Сравниваем показатели за раунд с каждым таким участником обеих команд. За лучший результат — 1, равенство — ½, худший — 0. Среднее умножаем на 100. Вес игры — раунды игрока. OVR поровну учитывает ADR, баланс убийств и смертей, ассисты. Остальные три параметра справочные. Округляем только в конце, максимум 99. Форма от 0 до 100 — среднее баллов последних пяти зачётных игр с весами от 5 до 1, начиная с новой. Если игр меньше, веса идут от числа игр до 1. P75 — балл на позиции ⌈0,75 × число игр⌉ по возрастанию, от четырёх игр. Это наблюдение, без прогноза роста. Сила лобби и роль не нормируются. CSStats на баллы не влияет.','Last 20 eligible demos. Compare per-round stats against each other eligible participant on both teams. Each must play at least half the rounds. At least one peer required. Higher earns 1, equal ½, lower 0. Average × 100, weighted across games by rounds played. OVR averages ADR, kill minus death rate and assists equally. Other metrics are descriptive. Round only at the end, capped at 99. Form (0–100) averages the last five eligible match scores with weights from 5 to 1, newest first. For fewer games weights run from the game count to 1. P75 is observed score at ascending rank ⌈0.75 × games⌉ from four games onward. No role, lobby strength or CSStats adjustment.')+'</p><p>'+T('KAST учитывает размен за 5 секунд. Перевод — два попадания по разным игрокам за 2 секунды, угол измеряется по горизонтали. Первая пуля — попадание в тот же или следующий тик после паузы более 0,5 с. Время реакции и видимость из этого не следуют.','KAST uses a 5s trade window. Switches are consecutive hits on different players within 2s, measured horizontally. First-shot proxy uses hits within one tick after a pause over 0.5s. It does not measure reaction or visibility.')+'</p></details>'
}
function openMatch(j,k){mi=j;ri=k;go(2)}
function matches(){
 if(!ms.length)return empty()
 let m=ms[mi],r=m.rounds[ri]
 return '<div class="row">'+opt(ms.map((x,i)=>[i,x.session+' · '+x.map+' · '+score(x).join(':')]),mi,'openMatch(+this.value,0)')+opt(m.rounds.map((x,i)=>[i,'R'+(i+1)+' · '+x.side+' · '+(x.win?'W':'L')]),ri,'openMatch(mi,+this.value)')+'<span class="tag">'+e(r.reason)+' · '+r.t+'</span></div><div class="rounds">'+m.rounds.map((q,j)=>btn('openMatch(mi,'+j+')',j+1,(q.win?'good':'bad')+(j===ri?' on':''))).join('')+'</div>'+table(['Player','K/D/A','ADR','KAST','AWP'],m.players.map(s=>{let x=sum([m],s);return [name(s),[x.k,x.d,x.a].join('/'),adr(x),pct(x.kast,x.n),x['gun/awp']+'/'+x['shot/awp']]}))+'<div class="grid"><article><canvas width="680" height="540"></canvas><div class="row">'+btn('play()','▶ / Ⅱ')+'<input type="range" min="0" max="'+(r.end-r.t)+'" value="0" oninput="paint(+this.value)"><b id="time"></b>'+btn('if(clock)play();heat=!heat;paint(0)',T('Зоны','Heat'))+'</div><p>'+T('Схема XY без стен, 2 кадра/с. Мята — CT, оранжевый — T. Линия показывает направление взгляда. Зоны — места смертей за матч.','XY plot without walls, 2 fps. Mint CT, orange T. Lines show aim. Heat shows deaths for the match.')+'</p></article><article><h3>'+T('Эпизоды','Events')+'</h3><div id="feed">'+r.log.map(([t,k,s,v,w])=>btn('heat=false;paint('+Math.max(0,t-16)+')',(t/64).toFixed(1)+'s · '+name(s)+' '+(k==='K'?'→ '+name(v):k==='G'?'◈':'C4')+' '+e(w))).join('')+'</div></article></div>'+title(T('Разбор агента','Agent review'))+m.notes.map(n=>box(btn('openMatch(mi,'+(n.round-1)+')',name(n.player)+' · R'+n.round+' ↗','link')+'<p>'+e(en?n.en:n.ru)+'</p>')).join('')+m.sources.map(a=>'<a rel="noreferrer" href="'+e(a.url)+'">'+e(a.label)+'</a> ').join('')+title(T('Все игры','All games'))+history(ms)
}
let heat=false,bounds
function paint(t){
 let m=ms[mi],r=m.rounds[ri],c=$('canvas').getContext('2d')
 $('input[type=range]').value=t;$('#time').textContent=(t/64).toFixed(1)+'s'
 if(!bounds){let a=m.rounds.flatMap(r=>r.frames.flatMap(f=>f[1]));bounds=[1,2].map(i=>a.reduce(([l,h],p)=>[Math.min(l,p[i]),Math.max(h,p[i])],[Infinity,-Infinity]))}
 let [[l,h],[b,u]]=bounds,k=Math.min(585/(h-l||1),460/(u-b||1)),X=x=>340+(x-(h+l)/2)*k,Y=y=>270-(y-(b+u)/2)*k
 c.clearRect(0,0,680,540);c.fillStyle='#242938';for(let i=0;i<680;i+=30){c.fillRect(i,0,1,540);c.fillRect(0,i,680,1)}
 function dot(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(X(x),Y(y),r,0,7);c.fill()}
 for(let a of m.rounds)for(let f of a.frames)for(let [,x,y] of f[1])dot(x,y,3,'#9886f41a')
 if(heat){for(let a of m.rounds)for(let [t,k,s,v,w,xy] of a.log)if(xy)dot(...xy,18,'#ff746344');return}
 c.font='15px Segoe UI'
 for(let [s,x,y,a,hp] of (r.frames.findLast(f=>f[0]<=t)||r.frames[0])[1]){
  let color=r.teams[s]==3?'#69f1cf':'#ffb268'
  dot(x,y,7,color);c.strokeStyle=color;c.beginPath();c.moveTo(X(x),Y(y));c.lineTo(X(x)+23*Math.cos(a*Math.PI/180),Y(y)-23*Math.sin(a*Math.PI/180));c.stroke();c.fillText(P.find(p=>p.id===s)?.name||s,X(x)-15,Y(y)-11)
 }
}
function play(){if(clock){clearInterval(clock);clock=null;return}heat=false;let r=ms[mi].rounds[ri],t=+$('input[type=range]').value;if(t>=r.end-r.t)t=0;clock=setInterval(()=>{paint(t+=16);if(t>=r.end-r.t)play()},250)}
let sortColumn=6,descending=true
function sortPlayers(i){
 descending=sortColumn===i?!descending:true
 sortColumn=i
 draw()
}
function comparisonTable(best){
 const headers=[T('Игрок','Player'),'R','K/D','ADR','KAST','OP / FD','OVR',T('Форма','Form'),'TOTW']
 const rows=P.map(p=>{
  const x=sum(ms,p.id),o=overall(p.id),f=form(p.id)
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
function analysis(){
 let pairs=[]
 P.forEach((p,i)=>P.slice(i+1).forEach(q=>{let l=ms.filter(m=>[p,q].every(x=>m.players.includes(x.id)));if(l.length)pairs.push([name(p.id)+' + '+name(q.id),l.length,sum(l,p.id)['trade/'+q.id],sum(l,q.id)['trade/'+p.id]])}))
 let week=ms.filter(m=>Date.now()-Date.parse(m.session.slice(0,10))<604800000)
 let best=P.map(p=>[p,sum(week,p.id)]).filter(a=>a[1].n).sort((a,b)=>ov(b[1])-ov(a[1]))[0]
 return title(T('Сравнение','Comparison'))+comparisonTable(best?.[0])+title(T('Связки · размены за 5 секунд','Pairs · trades in 5s'))+table(['A + B','Matches','A → B','B → A'],pairs)+title(T('Реализация раундов','Round conversion'))+table(['Map','T','CT',T('После установки','Post-plant'),T('Ретейк','Retake')],[...new Set(ms.map(m=>m.map))].map(k=>{let all=ms.filter(m=>m.map===k).flatMap(m=>m.rounds);return [e(k),...['T','CT','T','CT'].map((side,i)=>{let r=all.filter(a=>a.side===side&&(i<2||a.plant));return r.filter(a=>a.win).length+'/'+r.length})]}))+opponents(ms)
}
function coach(){
 let list=ms.filter(m=>m.players.includes(id))
 return switches()+title(T('План тренировок','Practice plan'))+(list.length?sessions(list).reverse().map(s=>{
 let games=list.filter(m=>m.session===s),x=sum(games,id),prev=sum(list.filter(m=>m.session<s),id)
 return box('<h3>'+e(s)+' · '+x.n+' R</h3>'+[['badflash',T('Флешки по своим ≥2 с. Отработай пять выходов в паре с командой на разворот.','Teammates flashed ≥2s. Drill five turns with a partner.')],['ahead',T('Смерти при +2. Пересмотри отход после контакта и позицию для размена.','Deaths at +2. Review fallback angles and trade spacing.')],['fd',T('Первые смерти. Сравни два тайминга выхода с напарником.','Opening deaths. Compare two peek timings with a teammate.')]].map(([key,msg])=>'<p>'+msg+' <b>'+x[key]+'</b> · '+T('на 10 раундов','per 10 rounds')+' '+(10*x[key]/x.n).toFixed(1)+' / '+T('ранее','prior')+' '+(prev.n?(10*prev[key]/prev.n).toFixed(1):'—')+'</p>'+games.map(m=>m.rounds.map((r,j)=>r.stats[id]?.[key]?btn('openMatch('+ms.indexOf(m)+','+j+')',e(m.map)+' R'+(j+1)):'').join('')).join('')).join(''))
 }).join(''):empty())
}
function tactics(){return title(T('Книга тактик','Playbook'))+'<div class="grid">'+[...db.tactics,...[['Mirage · T','Контроль мида','Mid control','AWP держит окно. Второй номер даёт дым в коннектор. Энтри идёт под флешку с топ-мида.','AWP holds window. Second player smokes connector. Entry peeks on a top-mid flash.'],['Ancient · CT','Удержание B','Holding B','Первый контакт с рампы, отход в укрытие. Партнёр из Cave готовит флешку и размен.','Take ramp contact, fall back. Cave prepares a flash and trade.'],['Anubis · CT','Ретейк A','A retake','Назови игрока с набором и время. Закрой Main дымом. Один обезвреживает, остальные держат выходы.','Call kit and time. Smoke Main. One defuses, others cover.']]].map(a=>'<article><small class="tag">'+e(a[0])+'</small><h3>'+e(a[en?2:1])+'</h3><p>'+e(a[en?4:3])+'</p></article>').join('')+'</div>'}
function draw(){
 clearInterval(clock);clock=null;bounds=null;heat=false
 document.documentElement.lang=en?'en':'ru'
 $('#lang').textContent=en?'RU':'EN'
 $('nav').innerHTML=tab().map((n,i)=>btn('go('+i+')',icon(i)+n,i===page?'on':'')).join('')
 ms=db.matches.filter(m=>(!mode||m.mode===mode)&&(!map||m.map===map)&&(!group||(group==='solo')===(m.players.length===1))&&(!period||Date.now()-Date.parse(m.session.slice(0,10))<period*86400000))
 $('main').innerHTML=(page?heading(tab()[page]):'')+[home,profilePage,matches,analysis,coach,tactics][page]()+help()+ '<footer><small>CS2 JOURNAL　 /　 '+T('Состав 2+ · Форма за последние 5 игр · Рейтинги предварительные','Team 2+ · Last 5 games for form · Provisional ratings')+'</small>　'+guide()+'</footer>'
 if(page===2&&ms.length)paint(0)
}
$('#lang').onclick=()=>{en=!en;draw()};draw()
