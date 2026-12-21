// Node smoke test, no packages. Pass an optional fixture site directory.
const fs=require('node:fs')
for(const dir of ['docs',...process.argv.slice(2)]){
 const html=fs.readFileSync(dir+'/index.html','utf8')
 let script
 if(html.includes('src="assets/app.js"')){
  global.window={addEventListener(){},removeEventListener(){}}
  window.JOURNAL_REPLAYS={}
  const replays=fs.existsSync(dir+'/replays')?fs.readdirSync(dir+'/replays').filter(f=>f.endsWith('.js')).sort():[]
  script=fs.readFileSync(dir+'/data/index.js','utf8')+'\n'+replays.map(f=>fs.readFileSync(dir+'/replays/'+f,'utf8')).join('\n')+`
   for(const m of window.JOURNAL_DB.matches){const b=window.JOURNAL_REPLAYS[m.id];if(b)m.rounds.forEach((r,i)=>Object.assign(r,b.rounds[i]||{}));m._replay=true}
  `+fs.readFileSync(dir+'/assets/app.js','utf8')
 }else script=html.match(/<script>(.*?)<\/script>/gs).map(s=>s.slice(8,-9)).join('\n')
 const elems={},canvas=new Proxy({},{get:()=>()=>{}})
 const element=()=>({getContext:()=>canvas,style:{},classList:{add(){},remove(){},toggle(){}}})
 global.document={documentElement:{},createElement:element,querySelector:s=>elems[s]??=element()}
 global.scrollTo=()=>{}
 eval(script+`
 if(typeof radarProjection==='function'){
  const {X,Y,dx,dy,span}=radarProjection([-3000,1800,5])
  if(X(-3000)!==dx||Y(1800)!==dy||X(-440)!==560||Y(-760)!==500||X(2120)!==dx+span||Y(-3320)!==dy+span)throw Error('Radar projection')
  for(const key of Object.keys(radarOrigins)){
   const png=fs.readFileSync(dir+'/assets/radars/'+key+'.png')
   if(png.readUInt32BE(16)!==1024||png.readUInt32BE(20)!==1024)throw Error(key)
  }
 }
 if(typeof highlights==='function'){
  const demo=db.matches.find(m=>m.id==='3860902542263189921')
  if(demo){
   const clips=highlights(demo)
   const awards=clips.filter(x=>x.tags.includes('★ MVP')).map(x=>x.j+1).sort((a,b)=>a-b)
   if(awards.join(',')!=='10,11,17'||clips.some(x=>x.j===12))throw Error('Anubis highlights')
  }
  for(const game of db.matches)for(const clip of highlights(game)){
   const r=game.rounds[clip.j]
   if(!r.stats[game.players[clip.i]]||clip.t<0||clip.t>duration(r))throw Error('Clip range')
  }
 }
 for(en of [true,false]){
  for(let p=0;p<6;p++){
    go(p)
    if(!$('main').innerHTML||$('main').innerHTML.includes('NaN'))throw Error(p)
  }
  if(ms.length){
    for(let p of P){id=p.id;go(1);go(4)}
    openMatch(0,0);heat=true;paint(0)
  }
 }
 go(0)
 if(($('main').innerHTML.match(/class="card"/g)||[]).length!==P.length)throw Error('Roster')
 go(3)
 for(let i=0;i<9;i++)sortPlayers(i)
 if(ms.length){
  openMatch(0,0)
  if(!$('main').innerHTML.includes('class="rounds"'))throw Error('Round selection')
  for(const game of ms)for(const r of game.rounds){
   for(const [start,end] of r.effects||[])if(start<0||start>end||end>duration(r))throw Error('Effect time')
   for(const [t,k,,v] of r.log)if(k==='K'&&snapshot(r,t).has(v))throw Error('Death sync')
  }
  paint(duration(current())+100)
  if(nowTick!==duration(current()))throw Error('End seek')
  paint(-100)
  if(nowTick!==0)throw Error('Start seek')
  map=ms[0].map
  resetFilters()
  if(ms.length!==db.matches.length)throw Error('Reset filters')
 }
 for(const p of P){
  const rows=roundEvidence(ms,p.id)
  if(rows.length!==sum(ms,p.id).n)throw Error('Coach sample')
  if(['T','CT'].reduce((n,side)=>n+roundEvidence(ms,p.id,side).length,0)!==rows.length)throw Error('Side split')
  for(const topic of coachTopics(rows))for(const item of topic.items){
   const t=topic.getTick(item)
   if(t!=null&&(!Number.isFinite(t)||t<0||t>duration(item.r)))throw Error('Coach time')
  }
 }
 const sampleScore=rating(P[0].id).score
 db.opponents={}
 if(sampleScore!==rating(P[0].id).score)throw Error('External data affected rating')
 let seq=0
 const line=(damage,n=10)=>({n,damage,multi:0,ud:0,goodflash:0,badflash:0,k:0,d:0,a:0,op:0,fd:0,tr:0,survive:n})
 const game=(damage=500)=>({id:++seq,session:'2026-12-20',players:['a'],rounds:Array(10),lobby:{a:line(damage),P1:line(250,5),P2:line(999,4)}})
 const twenty=Array.from({length:20},()=>game())
 const mix=[twenty[0],...twenty,game(0)]
 const result=rating('a',undefined,mix)
 if(result.count!==20||result.score!==50||result.pot!==50||result.attributes.some(v=>v!==50)||rating('z',undefined,mix).score!=='—')throw Error('Window or ties')
 const single=game(1500)
 if(rating('a',undefined,[single]).score!==60||rating('a',undefined,[single]).pot!=='—')throw Error('Damage or P75')
 if(rating('a',undefined,[single,...twenty]).attributes[1]!==53)throw Error('New match ignored')
 Object.assign(single.lobby.a,{tr:4,op:5,survive:5})
 if(rating('a',undefined,[single]).score!==68)throw Error('Trades, opening and survival')
 single.lobby.a.n=4
 if(rating('a',undefined,[single]).count)throw Error('Short appearance')
 const win=game(1000),loss=game(0)
 const top={k:10,a:3,op:2,tr:2,ud:50,goodflash:2,multi:3,damage:1000}
 Object.assign(win.lobby.a,top)
 Object.assign(win.lobby.P1,{damage:0,survive:0})
 Object.assign(loss.lobby.P1,{...top,n:10,survive:10})
 loss.lobby.a.survive=0
 if(core([100,0,0,0,0,0,0,0])!==25||core([0,0,0,0,0,0,100,0])!==5)throw Error('Weights')
 const util=game()
 util.lobby.a.badflash=1
 if(comparison(util,'a').ranks[7]!==25)throw Error('Team flash')
 if(comparison(game(501),'a').points>=comparison(game(1500),'a').points)throw Error('Margin')
 loss.session='2026-12-19'
 const recent=[win,win,single,...twenty.slice(0,4),loss]
 if(form('a',undefined,recent).score!==56||form('a',undefined,recent).count!==5)throw Error('Five eligible games')
 if(form('a',undefined,[win,loss]).score!==50||form('a',loss.session,[win,loss]).score!==0)throw Error('Recency or session boundary')
 if(form('a',undefined,[win]).score!==100||form('z',undefined,recent).score!=='—')throw Error('Form range')
 const neutral=twenty.slice(0,8)
 const strong=[win,...neutral],weak=[loss,...neutral]
 if(rating('a',undefined,strong).score!==52||rating('a',undefined,weak).score!==48)throw Error('OVR symmetry')
 if(form('a',undefined,strong).score!==56||form('a',undefined,weak).score!==44)throw Error('Form symmetry')
 const series=Array.from({length:5},()=>({...loss,id:++seq}))
 if(form('a',undefined,series).score!==0||rating('a',undefined,[...series,...neutral]).score>=48)throw Error('Repeated losses')
 if(rating('a',undefined,[...twenty,loss]).score!==50||form('a',undefined,[...neutral,win]).score!==50)throw Error('Old result leaked')
 if(rating('a',undefined,[loss,...neutral],Infinity).score!==44)throw Error('Period award changed')
 for(const p of P)console.log(p.name,overall(p.id),formText(form(p.id)),form(p.id).count)
 for(const m of db.matches)for(const sid of m.players){
  const row=comparison(m,sid)
  if(row&&row.ranks.some(v=>!Number.isFinite(v)||v<0||v>100))throw Error('Invalid rank')
 }
 console.log(db.matches.length,'matches OK')
 `)
}
