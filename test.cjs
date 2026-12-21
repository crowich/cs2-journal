// Node smoke test, no packages. Pass an optional fixture site directory.
const fs=require('node:fs')
for(const dir of ['docs',...process.argv.slice(2)]){
 const html=fs.readFileSync(dir+'/index.html','utf8')
 const script=html.match(/<script>(.*?)<\/script>/gs).map(s=>s.slice(8,-9)).join('\n')
 const elems={},canvas=new Proxy({},{get:()=>()=>{}})
 global.document={documentElement:{},querySelector:s=>elems[s]??={getContext:()=>canvas}}
 global.scrollTo=()=>{}
 eval(script+`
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
 const sampleScore=rating(P[0].id).score
 db.opponents={}
 if(sampleScore!==rating(P[0].id).score)throw Error('External data affected rating')
 let seq=0
 const line=(damage,n=10)=>({n,damage,k:0,d:0,a:0,op:0,fd:0,tr:0,survive:n})
 const game=(damage=500)=>({id:++seq,session:'2026-12-20',players:['a'],rounds:Array(10),lobby:{a:line(damage),P1:line(250,5),P2:line(999,4)}})
 const twenty=Array.from({length:20},()=>game())
 const mix=[twenty[0],...twenty,game(0)]
 const result=rating('a',undefined,mix)
 if(result.count!==20||result.score!==50||result.pot!==50||result.attributes.some(v=>v!==50)||rating('z',undefined,mix).score!=='—')throw Error('Window or ties')
 const single=game(501)
 if(rating('a',undefined,[single]).score!==67||rating('a',undefined,[single]).pot!=='—')throw Error('Damage or P75')
 if(rating('a',undefined,[single,...twenty]).attributes[0]!==53)throw Error('New match ignored')
 Object.assign(single.lobby.a,{tr:4,op:5,survive:5})
 if(rating('a',undefined,[single]).score!==67)throw Error('Extra credit')
 single.lobby.a.n=4
 if(rating('a',undefined,[single]).count)throw Error('Short appearance')
 for(const m of db.matches)for(const sid of m.players){
  const row=comparison(m,sid)
  if(row&&row.ranks.some(v=>!Number.isFinite(v)||v<0||v>100))throw Error('Invalid rank')
 }
 console.log(db.matches.length,'matches OK')
 `)
}
