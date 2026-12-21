const $=s=>document.querySelector(s),P=db.players.filter(p=>p.id),T=(a,b)=>en?b:a,e=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),name=id=>e(P.find(p=>p.id===id)?.name||id),colors=['#bc9aff','#66e8cd','#94abff','#ffc787','#ee9fff','#8ebad7']
let en=false,page=0,id=P[0].id,mode='',group='',map='',mi=0,ri=0,clock,ms=[],D=[],period=0
const tab=()=>T(['Обзор','Игроки','Матчи','Аналитика','Тренер','Тактики'],['Overview','Players','Matches','Analysis','Coach','Playbook'])
const btn=(a,b,c='')=>'<button class="'+c+'" onclick="'+e(a)+'">'+b+'</button>',go=n=>{page=n;draw();scrollTo(0,0)},profile=i=>{id=db.players[i].id;go(1)},opt=(items,v,action)=>'<select onchange="'+action+'">'+items.map(([a,b])=>'<option value="'+e(a)+'" '+(String(a)===String(v)?'selected':'')+'>'+e(b)+'</option>').join('')+'</select>'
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
function resetFilters(){heightMode=0;mode=map=group='';period=mi=ri=0;draw()}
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
function openMatch(j,k){if(mi!==j)heightMode=0;mi=j;ri=k;go(2)}
function matches(){
 if(!ms.length)return empty()
 let m=ms[mi],r=m.rounds[ri]
 return '<div class="row">'+opt(ms.map((x,i)=>[i,x.session+' · '+x.map+' · '+score(x).join(':')]),mi,'openMatch(+this.value,0)')+opt(m.rounds.map((x,i)=>[i,'R'+(i+1)+' · '+x.side+' · '+(x.win?'W':'L')]),ri,'openMatch(mi,+this.value)')+'<span class="tag">'+e(r.reason)+' · '+r.t+'</span></div><div class="rounds">'+m.rounds.map((q,j)=>btn('openMatch(mi,'+j+')',j+1,(q.win?'good':'bad')+(j===ri?' on':''))).join('')+'</div>'+replay(m,r)+table(['Player','K/D/A','ADR','KAST','AWP'],m.players.map(s=>{let x=sum([m],s);return [name(s),[x.k,x.d,x.a].join('/'),adr(x),pct(x.kast,x.n),x['gun/awp']+'/'+x['shot/awp']]}))+title(T('Разбор агента','Agent review'))+m.notes.map(n=>box(btn('openMatch(mi,'+(n.round-1)+')',name(n.player)+' · R'+n.round+' ↗','link')+'<p>'+e(en?n.en:n.ru)+'</p>')).join('')+m.sources.map(a=>'<a rel="noreferrer" href="'+e(a.url)+'">'+e(a.label)+'</a> ').join('')+title(T('Все игры','All games'))+history(ms)
}
let heat=false,board=null,speed=1,nowTick=0,selected='',showNames=true,lastFeed=-1,continuous=false
const current=()=>ms[mi].rounds[ri],duration=r=>r.end-r.t
const fmt=t=>[Math.floor(t/3840),Math.floor(t/64)%60].map(v=>String(v).padStart(2,'0')).join(':')
const teamColor=n=>n===3?'#61dbff':'#ffb45c'
const members=r=>Object.keys(r.teams).sort((a,b)=>r.teams[b]-r.teams[a]||a.localeCompare(b))
const eventName=([t,k,s,v,w])=>k==='K'?name(s)+' → '+name(v):k==='G'?name(s):k==='C4'?T('Установка C4','Bomb planted'):k==='DEF'?T('C4 обезврежена','Bomb defused'):T('Взрыв C4','C4 exploded')
function lineup(r){
 const ids=members(r)
 return [3,2].map(n=>'<section style="--side:'+teamColor(n)+'"><div class="row between"><b>'+(n===3?'CT':'T')+'</b><small id="live'+n+'"></small></div>'+ids.map((s,i)=>r.teams[s]!==n?'':btn('trackPlayer('+i+')','<span class="num">'+(i+1)+'</span><span class="info"><strong>'+name(s)+'</strong><small id="gun'+i+'"></small><span class="health"><i id="hp'+i+'"></i></span></span><b id="val'+i+'"></b>','unit unit'+i)).join('')+'</section>').join('')
}
function replay(m,r){
 if(heightMode>bands(m.map).length+1)heightMode=0
 return '<div class="arena"><div class="scoreline"><b style="color:'+teamColor(3)+'">CT　<span id="ctScore"></span></b><div><small>'+e(mapName(m.map))+' · R'+(ri+1)+'</small><strong id="time"></strong></div><b style="color:'+teamColor(2)+'"><span id="tScore"></span>　T</b></div>'+
 '<div class="pitch"><div class="lineup">'+lineup(r)+'</div><div class="center">'+mapTools(m)+'<div class="screen"><canvas width="1120" height="1000"></canvas><span id="status"></span></div>'+
 '<div class="playbar"><div class="rail"><input aria-label="'+T('Время раунда','Round time')+'" type="range" min="0" max="'+duration(r)+'" value="0" oninput="seek(+this.value)">'+r.log.map(([t,k])=>k==='K'||k==='C4'?'<i style="left:'+100*t/duration(r)+'%;background:'+(k==='K'?'#ff8b89':'#ffde68')+'"></i>':'').join('')+'</div>'+
 '<div class="row between"><div class="row">'+btn('seek(nowTick-320)','−5s')+'<button id="toggle" onclick="play()">▶</button>'+btn('seek(nowTick+320)','+5s')+'</div>'+
 opt([.25,.5,1,2,4,8].map(v=>[v,v+'×']),speed,'speed=+this.value')+'<small id="elapsed"></small></div></div></div>'+
 '<div class="timeline"><h3>'+T('События','Events')+'</h3><div id="feed">'+r.log.map((a,i)=>'<button class="event'+i+'" onclick="seek('+a[0]+')"><small>'+fmt(a[0])+'</small> '+eventName(a)+(a[4]?'<span>'+e(a[4])+'</span>':'')+'</button>').join('')+'</div></div></div>'+
 '<div class="tools row">'+btn('showNames=!showNames;this.classList.toggle("on");paint(nowTick)',T('Ники','Names'),showNames?'on':'')+'<button id="heat" onclick="toggleHeat()">'+T('Карта смертей','Deaths')+'</button>'+btn('continuous=!continuous;this.classList.toggle("on")',T('Автопереход','Auto-next'),continuous?'on':'')+btn('wideView()',T('Развернуть ⛶','Expand ⛶'))+'<small>'+T('Пробел — пауза · ← → пять секунд','Space to pause · ← → five seconds')+'</small></div></div>'+radarForm(m)+
 '<p class="caption">'+T('Схема по маршрутам, без точных стен. Высота выделяет диапазон Z, остальные игроки приглушены. Позиции подписаны по данным демок. Позиции между замерами раз в 0,5 с сглажены. Радиусы эффектов условные. Выбери игрока для подсветки.','Route-based diagram without exact walls. Height bands dim players outside the selected Z range. Labels use demo locations. Positions interpolated between 0.5 s samples. Effect radii are illustrative. Select a player to highlight them.')+'</p>'
}
let heightMode=0,placesOn=true
const ranges={de_anubis:[-75],cs_office:[-240],de_mirage:[-222,-110],de_dust2:[-50,73],de_cbble:[-59,78],de_ancient:[-45,112]}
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
 const options=bands(m.map).length===1?T(['Все высоты','Низ','Верх'],['All heights','Low','High']):T(['Все высоты','Низ','Середина','Верх'],['All heights','Low','Middle','High'])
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
function terrain(c,m,points,X,Y,plan,scale){
 const palette={de_anubis:['#90785b','#c4a26b','#386276'],de_ancient:['#556551','#a4a781','#375a67'],de_mirage:['#977057','#e0b381','#776053'],de_dust2:['#90755e','#d7b283','#76604d'],cs_office:['#526478','#9cb1bf','#40546b'],de_cbble:['#626573','#a3acb7','#50535f']}[m.map]||['#4d5870','#9aa8be','#384359']
 const groups=new Map(),cells=new Map(),size=10
 for(const p of points){
  const [,x,y,,,,z,place]=p
  if(heightMode&&altitude(m.map,z)!==heightMode)continue
  if(!groups.has(place))groups.set(place,[])
  groups.get(place).push(p)
  const a=Math.floor(X(x)/size),b=Math.floor(Y(y)/size)
  const mat=place==='Water'||place==='Canal'?2:0
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)cells.set((a+i)*1000+b+j,mat)
 }
 if(plan){
  const [x,y,unit]=plan.values,span=unit*1024*scale
  c.drawImage(plan.image,X(x),Y(y),span,span)
  return placesOn?callouts(c,groups,X,Y):[]
 }
 let seed=42
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(const [w,color,dy] of [[6,'#04080f',7],[4,palette[1],0],[2,'#242630',0],[0,palette[0],0]]){
  c.fillStyle=color
  for(const z of cells.keys())c.fillRect(Math.floor(z/1000)*size-w,z%1000*size-w+dy,size+w*2,size+w*2)
 }
 c.save();c.beginPath()
 for(const z of cells.keys()){
  if(cells.has(z-1000))continue
  let width=1
  while(cells.has(z+width*1000))width++
  c.rect(Math.floor(z/1000)*size,z%1000*size,size*width,size)
 }
 c.clip()
 const tile=m.map==='cs_office'?32:m.map==='de_cbble'?20:26
 for(let y=0;y<1000;y+=tile){
  const width=tile*(m.map==='cs_office'?1:1.55)
  for(let x=-width*rand();x<1120;x+=width){
   c.fillStyle=rand()<.48?'#17162125':'#ffedc913';c.fillRect(x,y,width,tile)
   c.strokeStyle='#15141e30';c.strokeRect(x,y,width,tile)
   c.fillStyle='#fffbec18';c.fillRect(x,y+1,width,1)
  }
 }
 for(const [z,mat] of cells){
  const x=Math.floor(z/1000)*size,y=z%1000*size
  if(mat){c.fillStyle=palette[mat];c.fillRect(x,y,size,size);c.fillStyle='#94eaff44';c.fillRect(x,y+rand()*size,rand()*12,1)}
  if(!cells.has(z-1)||!cells.has(z-1000)){c.fillStyle='#0a081644';c.fillRect(x,y,size+4,size+5)}
  for(let j=0;j<7;j++){
   c.fillStyle=rand()<.45?'#130f222b':'#f3d9b21c'
   c.fillRect(x+size*rand(),y+size*rand(),2,2)
  }
 }
 c.fillStyle='#09101f29';c.fillRect(0,0,1120,1000);c.restore()
 return placesOn?callouts(c,groups,X,Y):[]
}
function buildBoard(m){
 const points=db.matches.filter(a=>a.map===m.map).flatMap(a=>a.rounds.flatMap(r=>r.frames.flatMap(f=>f[1])))
 const [[l,h],[b,u]]=[1,2].map(i=>points.reduce(([lo,hi],p)=>[Math.min(lo,p[i]),Math.max(hi,p[i])],[Infinity,-Infinity]))
 const k=Math.min(980/(h-l||1),864/(u-b||1)),X=x=>560+(x-(l+h)/2)*k,Y=y=>500-(y-(b+u)/2)*k
 const layer=document.createElement('canvas')
 layer.width=1120;layer.height=1000
 const c=layer.getContext('2d')
 c.fillStyle='#0c101b';c.fillRect(0,0,1120,1000)
 c.fillStyle='#192130'
 for(let x=0;x<1120;x+=40)c.fillRect(x,0,1,1000)
 for(let y=0;y<1000;y+=40)c.fillRect(0,y,1120,1)
 const plan=localPlans.get(planKey(m.map,heightMode))||localPlans.get(planKey(m.map,0))
 const labels=terrain(c,m,points,X,Y,plan,k)
 return {layer,X,Y,labels}
}
function snapshot(r,t){
 const j=Math.max(0,r.frames.findLastIndex(f=>f[0]<=t)),[a,old]=r.frames[j],[b,next]=r.frames[j+1]||r.frames[j]
 const f=b===a?0:(t-a)/(b-a),out=new Map()
 for(const [s,x,y,angle,hp,gun,z,place] of old){
  const target=next.find(p=>p[0]===s)
  const move=target&&Math.hypot(target[1]-x,target[2]-y)<300?f:0
  out.set(s,move?[x+(target[1]-x)*move,y+(target[2]-y)*move,angle+((target[3]-angle+540)%360-180)*move,hp,gun,z,place]:[x,y,angle,hp,gun,z,place])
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
 const inBand=z=>!heightMode||altitude(m.map,z)===heightMode
 const location=alive.get(selected)?.[6]
 put('#levelHint',location?T(zones[location]||location,location):'')
 const circle=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
 const label=(x,y,text,color='#fff',size=21)=>{
  c.font='700 '+size+'px Segoe UI, sans-serif';c.textAlign='center';c.textBaseline='middle'
  c.lineWidth=5;c.strokeStyle='#090c15';c.strokeText(text,x,y);c.fillStyle=color;c.fillText(text,x,y)
 }
 ids.forEach((s,i)=>{
  const hp=alive.get(s)?.[3]||0,gun=alive.get(s)?.[4]
  put('#val'+i,hp||'×');put('#gun'+i,hp?gun||'—':T('Выбыл','Out'))
  $('#hp'+i).style.width=hp+'%'
  $('.unit'+i).className='unit unit'+i+(!hp?' dead':'')+(selected===s?' chosen':'')
 })
 for(const n of [2,3])put('#live'+n,ids.filter(s=>alive.has(s)&&r.teams[s]===n).length+' / '+ids.filter(s=>r.teams[s]===n).length)
 const idx=r.log.findLastIndex(a=>a[0]<=t)
 if(lastFeed!==idx){
  if(lastFeed>=0)$('.event'+lastFeed).classList.remove('on')
  lastFeed=idx
  const el=$('.event'+idx)
  if(el){el.classList.add('on');$('#feed').scrollTop=el.offsetTop-70}else $('#feed').scrollTop=0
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
 if(selected){
  c.beginPath()
  for(const [at,rows] of r.frames){
   if(t-at>320)continue
   if(at>t)break
   const pt=rows.find(p=>p[0]===selected)
   if(pt&&inBand(pt[6]))c.lineTo(X(pt[1]),Y(pt[2]))
  }
  c.strokeStyle='#e6d5ff';c.lineWidth=4;c.stroke()
 }
 const dots=[]
 for(const [s,[x,y,a,,,z]] of alive){
  if(!inBand(z)){
   circle(X(x),Y(y),12,teamColor(r.teams[s])+'77')
   label(X(x),Y(y),altitude(m.map,z)>heightMode?'↑':'↓','#fff',18)
   continue
  }
  const color=teamColor(r.teams[s]),angle=-a*Math.PI/180
  const px=X(x),py=Y(y)
  c.beginPath();c.moveTo(px,py);c.arc(px,py,67,angle-.43,angle+.43);c.fillStyle=color+'47';c.fill()
  c.beginPath();c.moveTo(px,py);c.lineTo(px+39*Math.cos(angle),py+39*Math.sin(angle));c.strokeStyle=color;c.lineWidth=4;c.stroke()
  dots.push([s,px,py,color])
 }
 for(const [s,x,y,color] of dots.sort(([a],[b])=>Number(a===selected)-Number(b===selected))){
  circle(x,y,selected===s?24:19,selected===s?'white':'#0a0c15');circle(x,y,16,color)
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
 if(page!==2||!ms.length||ev.ctrlKey||ev.altKey||ev.metaKey)return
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
 stopPlay();board=null;heat=false;selected="";lastFeed=-1
 document.documentElement.lang=en?'en':'ru'
 $('#lang').textContent=en?'RU':'EN'
 $('nav').innerHTML=tab().map((n,i)=>btn('go('+i+')',icon(i)+n,i===page?'on':'')).join('')
 ms=db.matches.filter(m=>(!mode||m.mode===mode)&&(!map||m.map===map)&&(!group||(group==='solo')===(m.players.length===1))&&(!period||Date.now()-Date.parse(m.session.slice(0,10))<period*86400000))
 $('main').innerHTML=(page?heading(tab()[page]):'')+[home,profilePage,matches,analysis,coach,tactics][page]()+help()+ '<footer><small>CS2 JOURNAL　 /　 '+T('Состав 2+ · Форма за последние 5 игр · Рейтинги предварительные','Team 2+ · Last 5 games for form · Provisional ratings')+'</small>　'+guide()+'</footer>'
 if(page===2&&ms.length)paint(0)
}
$('#lang').onclick=()=>{en=!en;draw()};draw()
