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
 console.log(db.matches.length,'matches OK')
 `)
}
