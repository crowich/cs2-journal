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
 const game=(id,k)=>({session:'2026-12-20',players:[id],rounds:[{stats:{[id]:{n:1,k}}}]})
 const twenty=Array.from({length:20},()=>game('a',1))
 const mix=[game('b',0),...twenty,game('a',0)]
 if(rating('a',undefined,mix).count!==20 || rating('a',undefined,mix).attributes[0]!==85 || rating('b',undefined,mix).count!==1 || rating('z',undefined,mix).score!=='—')throw Error('Rolling window')
 if(rating('a',undefined,[game('a',0),...twenty]).attributes[0]!==83)throw Error('New match ignored')
 console.log(db.matches.length,'matches OK')
 `)
}
