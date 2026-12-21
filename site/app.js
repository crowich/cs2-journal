const $=s=>document.querySelector(s),P=db.players.filter(p=>p.id),T=(a,b)=>en?b:a,e=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),name=id=>e(P.find(p=>p.id===id)?.name||id),colors=['#bc9aff','#66e8cd','#94abff','#ffc787','#ee9fff','#8ebad7']
let en=false,page=0,id=P[0].id,mode='',group='',map='',mi=0,ri=0,clock,ms=[],D=[],period=0
const tab=()=>T(['Обзор','Игроки','Матчи','Аналитика','Тренер','Тактики'],['Overview','Players','Matches','Analysis','Coach','Playbook'])
const btn=(a,b,c='')=>'<button class="'+c+'" onclick="'+a+'">'+b+'</button>',go=n=>{page=n;draw();scrollTo(0,0)},profile=i=>{id=db.players[i].id;go(1)},opt=(items,v,action)=>'<select onchange="'+action+'">'+items.map(([a,b])=>'<option value="'+e(a)+'" '+(String(a)===String(v)?'selected':'')+'>'+e(b)+'</option>').join('')+'</select>',player=()=>opt(P.map(p=>[p.id,p.name]),id,'id=this.value;draw()')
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
function card(p,i){
 let recent=form(p.id),o=overall(p.id),c=colors[i%6],blank=!p.id
 return '<button class="card '+(blank?'vacant':'')+'" style="--c:'+c+'" '+(blank?'disabled':'onclick="profile('+i+')"')+'><div class="row between"><small>0'+(i+1)+'</small><small>'+e(p.role)+'</small></div><div class="badge">'+(blank?'+':p.avatar?'<img alt="" src="'+e(p.avatar)+'">':e(p.name.slice(0,2).toUpperCase()))+'</div><strong>'+e(p.name||T('Свободно','Open slot'))+'</strong><small>'+(blank?(p.role==='SUB'?T('Запас','Reserve'):T('Основа','Starter')):'OVR '+o+' · P75 '+potential(p.id)+'<br><b class="good">'+T('ФОРМА','FORM')+' '+formText(recent)+'</b><br>'+rating(p.id).count+'/20 '+T('ДЕМО','DEMOS'))+'</small></button>'
}
function filters(){
 return '<div class="row filters">'+opt([['',T('Все режимы','All modes')],...['FACEIT','Premier','MM','Wingman'].map(x=>[x,x])],mode,'mode=this.value;mi=ri=0;draw()')+opt([['',T('Все группы','All parties')],['solo','Solo'],['stack',T('Команда 2+','Team 2+')]],group,'group=this.value;mi=ri=0;draw()')+opt([['',T('Все карты','All maps')],...[...new Set(db.matches.map(m=>m.map))].map(x=>[x,x])],map,'map=this.value;mi=ri=0;draw()')+opt([[0,T('Всё время','All time')],[1,T('День','Day')],[7,T('Неделя','Week')],[30,T('30 дней','30 days')]],period,'period=+this.value;mi=ri=0;draw()')+'</div>'
}
function score(m){let w=m.rounds.filter(r=>r.win).length;return [w,m.rounds.length-w]}
function history(list){return list.length?table([T('Сессия','Session'),T('Карта','Map'),T('Счёт','Score'),T('Состав','Roster'),''],list.map(m=>[e(m.session),e(m.map)+' · '+m.mode,score(m).join(' : '),m.players.map(name).join(', '),btn('openMatch('+ms.indexOf(m)+',0)','2D ↗')])):empty()}
function home(){
 let wins=ms.filter(m=>score(m)[0]>score(m)[1]).length
 return '<div class="hero"><svg viewBox="0 0 430 250"><defs><pattern id="g" width="21" height="21" patternUnits="userSpaceOnUse"><path d="M21 0H0V21" fill="none" stroke="#dac6ff" opacity=".22"/></pattern></defs><rect width="100%" height="100%" fill="url(#g)"/><g transform="translate(260 125) rotate(-17)" fill="none" stroke="#bea6ff"><circle r="114" stroke-dasharray="3 5"/><circle r="94"/><circle r="68" stroke-dasharray="50 12"/><path d="M-145 0H145M0-145V145"/><path d="M-61 36L-16-37H8L-37 36ZM-28 36L17-37H41L-4 36Z" fill="#c6adff"/><path d="M6 36L22 9L38 36Z" fill="#69f1cf" stroke="none"/></g></svg><span class="tag">●　'+e(db.name)+'　 /　 CS2</span><h1>'+T('Дневник команды','Team journal')+'</h1><p>'+T('От первого контакта до клатча. Статистика, разбор раундов и тренировки для каждого игрока.','From first contact to clutch. Stats, round reviews and individual practice.')+'</p>'+btn('go(2)',T('История матчей　↗','Match history　↗'),'cta')+'</div>'+filters()+tiles([[T('Матчи','Matches'),ms.length],[T('Победы','Wins'),wins],['WR',pct(wins,ms.length)],[T('Раунды','Rounds'),ms.reduce((a,m)=>a+m.rounds.length,0)]])+title(T('Состав','Roster'))+'<div class="cards">'+db.players.map(card).join('')+'</div>'+overview()+title(T('Последние игры','Recent games'))+history(ms.slice(0,5))
}
function sessions(list){return [...new Set(list.map(m=>m.session))].sort()}
function profilePage(){
 let list=ms.filter(m=>m.players.includes(id)),x=sum(list,id),ss=sessions(list),attrs=T(['ADR','Баланс K−D','Ассисты','Баланс первых дуэлей','Размены','Выживаемость'],['ADR','K−D balance','Assists','Opening balance','Trades','Survival'])
 let roll=rating(id),recent=form(id),head=player()+tiles([['OVR · '+roll.count+'/20',roll.score],['P75',potential(id)],[T('Форма','Form')+' · '+recent.count+'/5',formText(recent)],[T('Сессия','Session'),'<span style="font-size:17px">'+e(ss.at(-1)||'—')+'</span>']])+ '<p>'+T('OVR — среднее первых трёх параметров. 50 — середина лобби. До 20 игр оценка предварительная. P75 — верхний квартиль матчей. Форма учитывает до пяти последних игр независимо от фильтров.','OVR averages the first three stats. 50 is lobby midpoint. Provisional below 20 games. P75 is the upper match quartile. Form uses up to five recent games regardless of filters.')+'</p>'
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
 return box('<div class="row between"><b class="tag">MVP　 /　'+e(ms[0].session)+'</b><h3>'+name(best[0].id)+'</h3><span>'+best[1].k+' K　 ·　 '+adr(best[1])+' ADR　 ·　 '+ov(best[1])+' '+T('ЗА СЕССИЮ','SESSION SCORE')+'</span></div>')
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
 return '<div class="row">'+opt(ms.map((x,i)=>[i,x.session+' · '+x.map+' · '+score(x).join(':')]),mi,'openMatch(+this.value,0)')+opt(m.rounds.map((x,i)=>[i,'R'+(i+1)+' · '+x.side+' · '+(x.win?'W':'L')]),ri,'openMatch(mi,+this.value)')+'<span class="tag">'+e(r.reason)+' · '+r.t+'</span></div>'+table(['Player','K/D/A','ADR','KAST','AWP'],m.players.map(s=>{let x=sum([m],s);return [name(s),[x.k,x.d,x.a].join('/'),adr(x),pct(x.kast,x.n),x['gun/awp']+'/'+x['shot/awp']]}))+'<div class="grid"><article><canvas width="680" height="540"></canvas><div class="row">'+btn('play()','▶ / Ⅱ')+'<input type="range" min="0" max="'+(r.end-r.t)+'" value="0" oninput="paint(+this.value)"><b id="time"></b>'+btn('heat=!heat;paint(0)',T('Зоны','Heat'))+'</div><p>'+T('Схема XY без стен, 2 кадра/с. Мята — CT, оранжевый — T. Линия показывает направление взгляда. Зоны — места смертей за матч.','XY plot without walls, 2 fps. Mint CT, orange T. Lines show aim. Heat shows deaths for the match.')+'</p></article><article><h3>'+T('Эпизоды','Events')+'</h3><div id="feed">'+r.log.map(([t,k,s,v,w])=>btn('paint('+Math.max(0,t-16)+')',(t/64).toFixed(1)+'s · '+name(s)+' '+(k==='K'?'→ '+name(v):k==='G'?'◈':'C4')+' '+e(w))).join('')+'</div></article></div>'+title(T('Разбор агента','Agent review'))+m.notes.map(n=>box('<b>'+name(n.player)+' · R'+n.round+'</b><p>'+e(en?n.en:n.ru)+'</p>')).join('')+m.sources.map(a=>'<a rel="noreferrer" href="'+e(a.url)+'">'+e(a.label)+'</a> ').join('')+title(T('Все игры','All games'))+history(ms)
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
function analysis(){
 let pairs=[]
 P.forEach((p,i)=>P.slice(i+1).forEach(q=>{let l=ms.filter(m=>[p,q].every(x=>m.players.includes(x.id)));if(l.length)pairs.push([name(p.id)+' + '+name(q.id),l.length,sum(l,p.id)['trade/'+q.id],sum(l,q.id)['trade/'+p.id]])}))
 let week=ms.filter(m=>Date.now()-Date.parse(m.session.slice(0,10))<604800000)
 let best=P.map(p=>[p,sum(week,p.id)]).filter(a=>a[1].n).sort((a,b)=>ov(b[1])-ov(a[1]))[0]
 return title(T('Сравнение','Comparison'))+table(['Player','R','K/D','ADR','KAST','OP / FD','OVR',T('Форма','Form'),'TOTW'],P.map(p=>{let x=sum(ms,p.id);return [name(p.id),x.n,kd(x),adr(x),pct(x.kast,x.n),x.op+' / '+x.fd,overall(p.id),formText(form(p.id)),best?.[0]===p?'★':'—']}))+title(T('Связки · размены за 5 секунд','Pairs · trades in 5s'))+table(['A + B','Matches','A → B','B → A'],pairs)+title(T('Реализация раундов','Round conversion'))+table(['Map','T','CT',T('После установки','Post-plant'),T('Ретейк','Retake')],[...new Set(ms.map(m=>m.map))].map(k=>{let all=ms.filter(m=>m.map===k).flatMap(m=>m.rounds);return [e(k),...['T','CT','T','CT'].map((side,i)=>{let r=all.filter(a=>a.side===side&&(i<2||a.plant));return r.filter(a=>a.win).length+'/'+r.length})]}))+opponents(ms)
}
function coach(){
 let list=ms.filter(m=>m.players.includes(id))
 return player()+title(T('План тренировок','Practice plan'))+(list.length?sessions(list).reverse().map(s=>{
 let games=list.filter(m=>m.session===s),x=sum(games,id),prev=sum(list.filter(m=>m.session<s),id)
 return box('<h3>'+e(s)+' · '+x.n+' R</h3>'+[['badflash',T('Флешки по своим ≥2 с. Отработай пять выходов в паре с командой на разворот.','Teammates flashed ≥2s. Drill five turns with a partner.')],['ahead',T('Смерти при +2. Пересмотри отход после контакта и позицию для размена.','Deaths at +2. Review fallback angles and trade spacing.')],['fd',T('Первые смерти. Сравни два тайминга выхода с напарником.','Opening deaths. Compare two peek timings with a teammate.')]].map(([key,msg])=>'<p>'+msg+' <b>'+x[key]+'</b> · '+T('на 10 раундов','per 10 rounds')+' '+(10*x[key]/x.n).toFixed(1)+' / '+T('ранее','prior')+' '+(prev.n?(10*prev[key]/prev.n).toFixed(1):'—')+'</p>'+games.map(m=>m.rounds.map((r,j)=>r.stats[id]?.[key]?btn('openMatch('+ms.indexOf(m)+','+j+')',e(m.map)+' R'+(j+1)):'').join('')).join('')).join(''))
 }).join(''):empty())
}
function tactics(){return title(T('Книга тактик','Playbook'))+'<div class="grid">'+[...db.tactics,...[['Mirage · T','Контроль мида','Mid control','AWP держит окно. Второй номер даёт дым в коннектор. Энтри идёт под флешку с топ-мида.','AWP holds window. Second player smokes connector. Entry peeks on a top-mid flash.'],['Ancient · CT','Удержание B','Holding B','Первый контакт с рампы, отход в укрытие. Партнёр из Cave готовит флешку и размен.','Take ramp contact, fall back. Cave prepares a flash and trade.'],['Anubis · CT','Ретейк A','A retake','Назови игрока с набором и время. Закрой Main дымом. Один обезвреживает, остальные держат выходы.','Call kit and time. Smoke Main. One defuses, others cover.']]].map(a=>'<article><small class="tag">'+e(a[0])+'</small><h3>'+e(a[en?2:1])+'</h3><p>'+e(a[en?4:3])+'</p></article>').join('')+'</div>'}
function draw(){
 clearInterval(clock);clock=null;bounds=null;heat=false
 document.documentElement.lang=en?'en':'ru'
 $('#lang').textContent=en?'RU':'EN'
 $('nav').innerHTML=tab().map((n,i)=>btn('go('+i+')',n,i===page?'on':'')).join('')
 ms=db.matches.filter(m=>(!mode||m.mode===mode)&&(!map||m.map===map)&&(!group||(group==='solo')===(m.players.length===1))&&(!period||Date.now()-Date.parse(m.session.slice(0,10))<period*86400000))
 $('main').innerHTML=(page?'<span class="tag">'+e(db.name)+' / 0'+page+'</span><h1>'+tab()[page]+'</h1>'+(page===5?'':filters()):'')+[home,profilePage,matches,analysis,coach,tactics][page]()+help()+ '<footer><small>CS2 JOURNAL　 /　 '+T('Состав 2+ · Форма за последние 5 игр · Рейтинги предварительные','Team 2+ · Last 5 games for form · Provisional ratings')+'</small>　'+guide()+'</footer>'
 if(page===2&&ms.length)paint(0)
}
$('#lang').onclick=()=>{en=!en;draw()};draw()
