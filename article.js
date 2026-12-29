import {referenceGenomes} from './compare-genome.js'
const $=id=>document.getElementById(id)
const fmt=n=>n.toLocaleString('en-GB')
const val=n=>n.toFixed(5)
const elem=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el}
const link=(path,text)=>{const a=elem('a',text);a.href='./#'+path;return a}
const doc=document
doc.documentElement.classList.add('js')
const fig=doc.querySelector('figure'),zoom=doc.getElementById('zoom'),menu=doc.querySelector('.toc')
zoom.onclick=()=>{
 const expanded=fig.classList.toggle('zoom')
 zoom.setAttribute('aria-expanded',String(expanded))
 zoom.querySelector('span').textContent=expanded?'Fit to page':'Enlarge'
 const viewport=doc.getElementById('canvas')
 viewport.scrollLeft=expanded?(viewport.scrollWidth-viewport.clientWidth)/2:0
}
doc.addEventListener('click',e=>{if(!menu.contains(e.target)||e.target.closest('nav a'))menu.open=false})
doc.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){menu.open=false;menu.querySelector('summary').focus()}})
function onHash(){
  if(location.hash==='#api'){$('api').open=true;$('api').scrollIntoView()}
}
addEventListener('hashchange',onHash);onHash()
let mode='file',result,worker=null,page=0,items=[]
const limit=8
async function options(){
  if($('ids').children.length)return
  try{
    const list=await referenceGenomes(),frag=document.createDocumentFragment()
    for(const g of list){
      const item=elem('option',g.species_label+' · '+g.genome)
      item.value=g.accession||g.genome
      frag.append(item)
    }
    $('ids').replaceChildren(frag)
  }catch{message('Unable to load suggestions. Check your connection and try again.',true)}
}
function message(s,error=false){
  $('status').classList.toggle('error',error)
  $('status').textContent=s
}
function stop(){
  worker?.terminate();worker=null
  $('run').disabled=false
  $('query-form').setAttribute('aria-busy','false')
}
function clearResults(){
  stop();message('');result=null;items=[];$('results').hidden=true
  $('rows').replaceChildren();$('which').value='all'
}
function setMode(next){
  clearResults()
  mode=next
  for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
  for(const p of document.querySelectorAll('[data-panel]'))p.hidden=p.dataset.panel!==mode
  if(mode==='reference')options()
}
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>setMode(b.dataset.mode)
$('query-form').onreset=()=>setMode('file')
$('query-form').oninput=()=>clearResults()
$('example').onclick=()=>{setMode('reference');$('reference').value='GCF_948604435.1';$('query-form').requestSubmit()}
$('query-form').onsubmit=e=>{
  e.preventDefault()
  clearResults()
  const input=mode==='file'?$('file').files[0]:$(mode).value.trim()
  if(!input){message({file:'Choose a genome FASTA file first.',text:'Paste a complete DNA FASTA first.',reference:'Enter an accession or genome ID.'}[mode],true);return}
  if(!('DecompressionStream' in window)){message('Open this tool in a browser with gzip decompression support.',true);return}
  $('query-form').setAttribute('aria-busy','true')
  $('run').disabled=true
  message('Loading reference profiles and comparing locally…')
  const fail=error=>{stop();message(error,true)}
  try{
    const current=worker=new Worker(new URL('./compare-worker.js',import.meta.url),{type:'module'})
    current.onerror=()=>{if(worker===current)fail('The comparison module could not load. Reload this page and try again.')}
    current.onmessage=({data})=>{
      if(current!==worker)return
      if(data.error)return fail(data.error)
      stop()
      result=data.result
      const {query:q,matches,referenceSize}=result
      const title=q.source==='reference'?q.species+' · '+q.id:'Local assembly'
      const quality=q.source==='FASTA'&&q.words<500000?' Short assemblies can have unstable rankings.':''
      message(title+' · '+fmt(q.bp)+' bp · '+q.gc.toFixed(2)+'% GC')
      $('description').textContent='Compared with '+fmt(matches.length)+' of '+fmt(referenceSize)+' representatives'+(q.source==='reference'?' (self excluded)':'')+'.'+quality
      $('results').hidden=false
      filter()
    }
    worker.postMessage({mode,input})
  }catch{fail('Unable to start a comparison in this browser.')}
}
function filter(){
  const seen=new Set()
  items=$('which').value==='all'?result.matches:result.matches.filter(m=>{
    if(seen.has(m.species_id))return false
    seen.add(m.species_id);return true
  })
  page=0;render()
}
$('which').onchange=filter
function render(){
  const first=page*limit,last=Math.min(first+limit,items.length)
  $('rows').replaceChildren()
  for(let i=first;i<last;i++){
    const m=items[i],r=document.createElement('tr')
    const s=link('species/'+encodeURIComponent(m.species_id),m.species_label)
    const g=link('genome/'+encodeURIComponent(m.genome),m.accession||m.genome)
    const gf=elem('td','');gf.append(g)
    const sf=elem('td','');sf.append(s)
    r.append(elem('td',i+1),sf,gf,elem('td',m.host),elem('td',m.gc.toFixed(2)),elem('td',val(m.distance)))
    $('rows').append(r)
  }
  $('pageno').textContent=fmt(first+1)+'–'+fmt(last)+' of '+fmt(items.length)
  $('prev').disabled=first===0;$('next').disabled=last===items.length
}
$('prev').onclick=()=>{if(page>0){page--;render()}}
$('next').onclick=()=>{if((page+1)*limit<items.length){page++;render()}}
function download(data,type,ext){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([data],{type}));a.download='DesulfoBase-comparison.'+ext
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('json').onclick=()=>download(JSON.stringify({...result,matches:items},null,2),'application/json','json')
$('csv').onclick=()=>{
  const keys=Object.keys(items[0]),quote=x=>'"'+String(x??'').replaceAll('"','""')+'"'
  download([keys.join(','),...items.map(m=>keys.map(k=>quote(m[k])).join(','))].join('\r\n'),'text/csv','csv')
}
