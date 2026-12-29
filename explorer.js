'use strict'
function explorerClick(e){
 const branch=e.target.closest('[data-branch]')
 const tip=e.target.closest('[data-id]')?.dataset.id
 if(!branch&&!tip)return
 e.preventDefault()
 if(branch||tip.startsWith('@'))explorer.select(branch?.dataset.branch||tip.slice(1))
 else location.hash='species/'+uri(tip)
}
const explorer=(()=>{
 const tabs=['Overview','Sulfur metabolism','Flagellar machinery','Flagellin','Disease','Custom data']
 const palette=['#1865b6','#07857e','#803bb2','#cb6b24','#bd376a','#45628a']
 let tab=0,host='',disease='CD',support=false,initialized=false,root,leaves,visibleIds,byId,profiles,groups,branch='',folded=new Set(),custom=[],customMessage='',available,active,config={},downloadURL
 const profile=s=>profiles[s.id],func=s=>profile(s).functions
 const cases=s=>profile(s).cohort.conditions.find(c=>c.label===disease)
 const ratio=(num,den)=>den?{v:100*num/den,text:num+' / '+den+' ('+fmt(100*num/den)+'%)',num,den}:{v:null,text:'No denominator'}
 const raw=(v,unit='')=>({v,text:v==null?'Unavailable':String(v)+unit})
 const range=(key,label,get,max=100,color=palette[0],min=0)=>({key,label,get,max,min,color})
 const fraction=(key,label,read,color)=>range(key,label,s=>ratio(read(s),func(s).n),100,color)
 function extra(){
  const median=(s,key)=>{
   const v=records.filter(g=>g.species_id===s.id).map(g=>g[key]).sort((a,b)=>a-b)
   return (v[Math.floor(v.length/2)]+v[Math.floor((v.length-1)/2)])/2
  }
  return [fraction('mag','MAG share',s=>records.filter(g=>g.species_id===s.id&&g.genome_type==='MAG').length,palette[0]),
   ...[['n50','N50 (bp)'],['cds','CDS count']].map(([key,label],i)=>{
    const values=new Map(all.map(s=>[s.id,median(s,key)]))
    return range(key,'Median '+label,s=>raw(values.get(s.id)),Math.max(...values.values()),palette[i+1])
   }),range('studies','Study labels',s=>raw(studyCounts.get(s.id)),Math.max(...studyCounts.values()),palette[3]),
   range('renamed','Changed GTDB names',s=>{
    const paired=records.filter(g=>g.species_id===s.id&&g.taxonomy_status)
    return ratio(paired.filter(g=>['newly named','same name + suffix','different species'].includes(g.taxonomy_status)).length,paired.length)
   },100,palette[4])]
 }
 let studyCounts,base,motility
 function definitions(){
  const keys=Object.keys(func(all[0]).complete_routes)
  const defs=[...base]
  if(tab===1)defs.push(...keys.map((k,i)=>fraction('s'+i,k.replaceAll('->','→'),s=>func(s).complete_routes[k],palette[i%6])))
  if(tab===2)defs.push(
   range('a0','Mean structural coverage',s=>{const m=motility.get(s.id);return {v:100*m.detected/m.possible,text:m.coverage}},100,palette[0]),
   range('a1','Chemotaxis',s=>{const m=motility.get(s.id);return ratio(m.chemotaxis,m.n)},100,palette[1]))
  if(tab===2)Object.keys(motilityArchive.groups).forEach((name,i)=>{
   if(name!=='chemotaxis')defs.push(range('part'+i,name,s=>ratio(motility.get(s.id).counts[i],motility.get(s.id).n),100,palette[(i+2)%6]))
  })
  if(tab===3){
   const copies=s=>Object.keys(motility.get(s.id).histogram).map(Number)
   const max=Math.max(...all.flatMap(copies))
   defs.push(range('median','Median copies',s=>{
    const v=motility.get(s.id).median
    const histogram=Object.entries(motility.get(s.id).histogram).map(([copies,count])=>copies+' '+(copies==='1'?'copy':'copies')+' × '+count+' '+(count===1?'genome':'genomes'))
    return {v,text:v+' · '+histogram.join(', ')}
   },max),range('min','Minimum copies',s=>raw(Math.min(...copies(s))),max,palette[1]),
    range('max','Maximum copies',s=>raw(Math.max(...copies(s))),max,palette[2]))
  }
  if(tab===4){
   const label=phylogeny.conditions[disease]
   defs.push(range('cases',label+' · labelled share',s=>ratio(cases(s)?.cases||0,profile(s).cohort.original_human),100,palette[4]),
    range('healthy','Healthy share',s=>ratio(profile(s).cohort.healthy,profile(s).cohort.original_human),100,palette[1]),
    range('overlap','Case studies with healthy records',s=>ratio(cases(s)?.overlapping_studies||0,cases(s)?.studies),100,palette[0]),
    range('paired','Labelled share in shared studies',s=>{const c=cases(s);return ratio(c?.paired_cases||0,c?c.paired_cases+c.paired_healthy:0)},100,palette[2]),
    range('single','Single label among cases',s=>ratio(cases(s)?.single_label||0,cases(s)?.cases),100,palette[3]))
  }
  if(tab===5)defs.push(...custom)
  return defs
 }
 function setup(){
  profiles=phylogeny.profiles
  byId=new Map(all.map(s=>[s.id,s]))
  studyCounts=new Map(all.map(s=>[s.id,new Set(records.filter(g=>g.species_id===s.id&&g.study&&g.study!=='Unknown').map(g=>g.study)).size]))
  const partNames=Object.keys(motilityArchive.groups)
  motility=new Map(all.map(s=>{
   const {rows,n,detected,possible,coverage,median,values}=motilityData(s,records.filter(g=>g.species_id===s.id))
   const counts=partNames.map(k=>rows.filter(r=>r.calls[k]).length)
   const histogram={}
   for(const v of values)histogram[v]=(histogram[v]||0)+1
   return [s.id,{n,counts,detected,possible,coverage,median,histogram,chemotaxis:rows.filter(r=>r.calls.chemotaxis).length}]
  }))
  base=[{key:'host',label:'Host share',categories:sources.map(([,v])=>v),colors:treeKeys.hosts,get:s=>({text:sources.map(([k,l])=>l+' '+s[k]+'/'+s.genomes).join(' · ')})},
   {key:'region',label:'Main region',categories:Object.keys(treeKeys.regions).filter(k=>all.some(s=>s.main_region===k)),get:s=>({text:regionText(s.main_region),v:s.main_region})},
   ...treeKeys.scales.map(([key,label,edges,colors])=>({key,label,edges,colors,get:s=>raw(s[key])})),
   {key:'genomes',label:'Genomes · log scale',color:'#aeb6b8',get:s=>raw(s.genomes)},...extra()]
  base[1].colors=base[1].categories.map(k=>treeKeys.regions[k])
  initialized=true
  rebuild()
 }
 function setRings(){
  available=definitions()
  if(!config[tab]){
   const more=available.slice(base.length)
   const defaults=[base.slice(0,7),more.filter(d=>['sulfate uptake','sulfate → sulfite','sulfite → sulfide','taurine → sulfite'].includes(d.label)),more.slice(0,2),more.slice(0,1),more.slice(0,3),more.slice(0,5)][tab]
   const chosen=tab===0||tab===3?defaults:[base[0],...defaults,base[6]]
   config[tab]={keys:chosen.map(d=>d.key),colors:{}}
  }
  const c=config[tab]
  active=c.keys.map(k=>available.find(d=>d.key===k)).filter(Boolean).map(d=>({...d,...c.colors[d.key]}))
 }
 function prune(n,key){
  if(n.id)return !host||byId.get(n.id)[host]>0?{...n,ids:[n.id]}:null
  const kids=n.children.map((c,i)=>prune(c,key+i)).filter(Boolean)
  if(!kids.length)return null
  if(kids.length===1)return {...kids[0],length:kids[0].length+n.length}
  const node={...n,key,children:kids,ids:kids.flatMap(c=>c.ids)}
  groups.set(key,node)
  return node
 }
 function fold(n){
  if(n.id)return n
  if(folded.has(n.key))return {id:'@'+n.key,length:n.length,ids:n.ids}
  return {...n,children:n.children.map(fold)}
 }
 function rebuild(){
  groups=new Map()
  root=prune(phylogeny.root,'R')
  root.length=host?0:phylogeny.root.length
  visibleIds=new Set(root.ids)
  const visible=fold(root)
  leaves=[]
  function collect(n){
   if(!n.id)return n.children.forEach(collect)
   if(!n.id.startsWith('@')){leaves.push(byId.get(n.id));return}
   const members=n.ids.map(id=>byId.get(id))
   members.forEach(s=>visibleIds.delete(s.id))
   leaves.push({id:n.id,name:'Clade · '+members.length+' spp.',genomes:members.reduce((sum,s)=>sum+s.genomes,0),members})
  }
  collect(visible)
  setRings()
  controls()
  $('wheel').removeAttribute('data-focus')
  updateDownload()
 }
 function redraw(){rebuild();render()}
 function newick(n){
  const label=n.id?byId.get(n.id).tree_tip:n.label
  const text=label?"'"+label.replaceAll("'","''")+"'":''
  return (n.children?'('+n.children.map(newick).join(',')+')':'')+text+':'+n.length
 }
 function updateDownload(){
  if(downloadURL)URL.revokeObjectURL(downloadURL)
  downloadURL=URL.createObjectURL(new Blob([host?newick(root)+';\n':phylogeny.newick],{type:'text/plain'}))
  const a=$('download')
  a.href=downloadURL;a.download='species_tree'+(host?'_'+host:'')+'.nwk'
  a.title='Full topology of the selected source, including collapsed tips'
 }
 function originalDownload(){
  if(!phylogeny)return
  if(downloadURL)URL.revokeObjectURL(downloadURL)
  downloadURL=URL.createObjectURL(new Blob([phylogeny.newick],{type:'text/plain'}))
  $('download').href=downloadURL;$('download').download='species_tree.nwk'
 }
 function info(){
  return ['Species medians and source composition. GTDB changes use paired representatives only.',
   'Complete pathway calls / curated genomes of each species. These are predicted functions.',
   'Predicted DNA candidates. Mean coverage uses 31 structural genes. Select individual components in Rings & colours.',
   'Putative complete flagellin copies per genome from DNA. The default ring shows the species median. Hover over the ring for the full distribution.',
   'Labels / original human genome records for each species. Labels can overlap. Shared studies compare labelled and healthy records within species. These counts cannot establish patient prevalence or risk.',
   'Local overlay by species ID. Blank cells and unavailable values appear grey.'][tab]
 }
 const nameOf=k=>groups.get(k).ids.map(i=>byId.get(i).name)
 function cladeName(k){
  const a=nameOf(k)
  return a.length+' species · '+a[0]+' … '+a.at(-1)
 }
 function select(key){
  $('ringTip').hidden=true
  branch=key
  controls()
  $('cladeTools').open=true
  $('cladeTools').scrollIntoView({block:'nearest'})
  $('wheel').removeAttribute('data-focus');render()
 }
 function ringKey(){
  return '<div class="ringKey" aria-label="Rings from centre outward">'+active.map((d,i)=>{
   const colors=d.colors||['#f0f6ff',d.color]
   const fill=d.key==='genomes'?d.color:'linear-gradient(90deg,'+colors.join(',')+')'
   return '<span><i style="background:'+fill+'"></i>'+(i+1)+' '+esc(d.label)+'</span>'
  }).join('')+(active.length?'<span><i style="background:#c6cbd2"></i>Unavailable</span>':'No rings selected')+'</div>'
 }
 function legend(){
  return '<details id="ringLegend" '+($('ringLegend')?.open?'open':'')+'><summary>Colour legend</summary>'+active.map(d=>{
   const labels=d.categories?.map(regionText)||d.edges?.slice(1).map((x,i)=>d.edges[i]+'–'+x)
   const key=labels?labels.map((l,i)=>'<span><i style="background:'+d.colors[i]+'"></i>'+esc(l)+'</span>').join(''):
    d.key==='genomes'?'Log scale · maximum '+fmt(Math.max(...all.map(s=>s.genomes))):
    fmt(d.min)+' <i class="scaleBand" style="background:linear-gradient(90deg,'+shade(d.color,0)+','+d.color+')"></i> '+fmt(d.max)+(d.max===100&&d.min===0&&!d.key.startsWith('custom')?'%':'')
   return '<strong>'+esc(d.label)+'</strong><div class="ringKey">'+key+'</div>'
  }).join('')+'</details>'
 }
 function controls(){
  const scroll=$('xsettings')?.scrollTop||0
  const box=$('explorer'),open=$('editRings')?.open,clades=$('cladeTools')?.open
  const picked=config[tab].keys
  const option=(key,label,current)=>'<option value="'+esc(key)+'" '+(key===current?'selected':'')+'>'+esc(label)+'</option>'
  const row=d=>{
   const i=picked.indexOf(d.key),yes=i>=0
   return '<div class="ringRow" data-key="'+esc(d.key)+'"><label><input type="checkbox" '+(yes?'checked':'')+' '+(!yes&&active.length>=10?'disabled':'')+'>'+esc(d.label)+'</label>'+(yes?'<div class="ringEdit">'+(d.categories?'<select aria-label="Colour category">'+d.categories.map((v,j)=>option(String(j),regionText(v),'0')).join('')+'</select>':'')+'<input aria-label="Colour for '+esc(d.label)+'" type="color" value="'+(d.color||d.colors.at(d.categories?0:-1))+'"><button data-move="-1" aria-label="Move inward" '+(!i?'disabled':'')+'>↑</button><button data-move="1" aria-label="Move outward" '+(i===picked.length-1?'disabled':'')+'>↓</button></div>':'')+'</div>'
  }
  const node=groups.get(branch)
  const hiddenAncestor=[...folded].some(k=>branch!==k&&branch.startsWith(k))
  box.innerHTML='<div class="xtabs" aria-label="Annotation views">'+tabs.map((t,i)=>'<button aria-pressed="'+(tab===i)+'" data-view="'+i+'">'+t+'</button>').join('')+'</div><div id="xsettings">'+
   '<div class="xline"><label>Tree <select id="hostTree">'+[['','All sources'],...sources].map(([k,l])=>option(k,l+' · '+all.filter(s=>!k||s[k]).length,host)).join('')+'</select></label>'+
   (tab===4?'<label>Condition <select id="condition">'+Object.entries(phylogeny.conditions).map(([k,v])=>option(k,v,disease)).join('')+'</select></label>':'')+
   '<label><input id="support" type="checkbox" '+(support?'checked':'')+'> Branch support</label><button id="ringData">Ring values TSV ↓</button><button id="defaultTree">Reset view</button></div>'+
   (tab===5?'<div class="xline"><button id="template">TSV template ↓</button><input aria-label="Upload CSV or TSV" type="file" accept=".tsv,.csv" id="overlay"><span id="fileStatus">'+esc(customMessage||'First column species_id, followed by numeric or categorical columns.')+'</span></div>':'')+
   '<p>'+esc(info())+(host?' Species with at least one matching genome are shown. Annotations retain their full species denominators.':'')+(support?' Support comes from the original GTDB tree. Unlabelled nodes have no value.':'')+'</p>'+
   '</div>'
  $('ringOptions').innerHTML=ringKey()+legend()+'<details id="editRings" '+(open?'open':'')+'><summary>Rings & colours · '+active.length+' active</summary><p>Choose up to 10 rings. Move up to place a ring closer to the centre.</p><button id="defaultRings">Restore tab defaults</button><div class="ringRows">'+active.map(row).join('')+available.filter(d=>!picked.includes(d.key)).map(row).join('')+'</div></details>'
  $('cladePanel').innerHTML='<details id="cladeTools" '+(clades?'open':'')+'><summary>Expand or collapse clades'+(folded.size?' · '+folded.size+' collapsed':'')+'</summary><div class="xline"><select aria-label="Choose clade" id="cladeSelect"><option value="">Choose a clade</option>'+[...groups.keys()].map(k=>option(k,cladeName(k),branch)).join('')+'</select>'+
   '<button id="foldClade" '+(!node||node===root||hiddenAncestor?'disabled':'')+'>'+(folded.has(branch)?'Expand':'Collapse')+'</button><button id="unfold">Expand all</button></div>'+
   (node?'<p>Source support · '+esc(node.label?.split(':')[0]||'Unavailable')+' · '+node.ids.map(i=>profileLink(byId.get(i))).join(' · ')+'</p>':'')+'<p>Collapsing hides individual values in the figure. Newick and TSV retain all included species.</p></details>'
  $('xsettings').scrollTop=scroll
  box.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{tab=+b.dataset.view;redraw();$('xsettings').scrollTop=0})
  $('hostTree').onchange=e=>{host=e.target.value;folded.clear();branch='';$('query').value='';redraw()}
  $('support').onchange=e=>{support=e.target.checked;redraw()}
  if($('condition'))$('condition').onchange=e=>{disease=e.target.value;redraw()}
  $('defaultRings').onclick=()=>{delete config[tab];redraw()}
  $('defaultTree').onclick=()=>{tab=0;config={};host=branch='';support=false;folded.clear();disease='CD';$('query').value='';resizeWheel(1);redraw()}
  $('cladeSelect').onchange=e=>select(e.target.value)
  $('foldClade').onclick=()=>{if(folded.has(branch))folded.delete(branch);else folded.add(branch);redraw()}
  $('unfold').onclick=()=>{folded.clear();redraw()}
  $('ringOptions').querySelectorAll('.ringRow').forEach(el=>{
   const key=el.dataset.key,i=picked.indexOf(key)
   el.querySelector('input').onchange=()=>{if(i<0)picked.push(key);else picked.splice(i,1);redraw()}
   if(i<0)return
   const d=active[i],which=el.querySelector('select'),color=el.querySelector('[type=color]')
   if(which)which.onchange=()=>color.value=d.colors[+which.value]
   color.onchange=()=>{
    const colors=d.colors?.slice()
    if(which){colors[+which.value]=color.value;config[tab].colors[key]={colors}}
    else config[tab].colors[key]={color:color.value,...(d.edges?{colors:colors.map((_,j)=>shade(color.value,(j+1)/5))}:{})}
    redraw()
   }
   el.querySelectorAll('[data-move]').forEach(btn=>btn.onclick=()=>{
    const j=i+Number(btn.dataset.move)
    ;[picked[i],picked[j]]=[picked[j],picked[i]]
    redraw()
   })
  })
  $('ringData').onclick=()=>delimited(root.ids.map(id=>{
   const s=byId.get(id)
   return {species_id:id,species:s.name,tree_source:host||'all',...Object.fromEntries(active.map(d=>[d.label,tab===3&&['min','median','max'].includes(d.key)?d.get(s).v:d.get(s).text]))}
  }),'tree-rings','tsv')
  if(tab===5){
   $('template').onclick=()=>delimited(all.map(s=>({species_id:s.id,value:''})),'overlay','tsv')
   $('overlay').onchange=async e=>{
    const f=e.target.files[0];if(!f)return
    try{if(f.size>500000)throw Error('Use a file under 500 KB.');upload(await f.text())}
    catch(err){customMessage=err.message}
    redraw()
   }
  }
 }
 function upload(text){
  const lines=text.replace(/[\r\n]+$/,'').replace(/^\uFEFF/,'').split(/\r?\n/),sep=lines[0].includes('\t')?'\t':','
  function split(line){
   const out=[''];let quote=false
   for(let i=0;i<line.length;i++){
    const ch=line[i]
    if(ch==='"'){if(quote&&line[i+1]==='"'){out[out.length-1]+='"';i++}else quote=!quote}
    else if(!quote&&ch===sep)out.push('')
    else out[out.length-1]+=ch
   }
   if(quote)throw Error('Unclosed quotation mark.')
   return out.map(v=>v.trim())
  }
  const [id,...labels]=split(lines.shift()),values=new Map()
  if(!['species_id','species','id'].includes(id)||!labels.length||labels.length>9||labels.some(k=>!k||k.length>42)||new Set(labels).size!==labels.length)throw Error('Use species_id and 1–9 unique column names, each up to 42 characters.')
  for(const line of lines.filter(l=>l.trim())){
   const [key,...data]=split(line)
   const s=all.find(s=>s.id===key||s.name===key)
   if(!s||values.has(s.id)||data.length!==labels.length||data.some(x=>/^[=+@-]/.test(x)&&!Number.isFinite(Number(x))))throw Error('Check species ID, duplicate or column count at '+key.slice(0,60))
   values.set(s.id,data)
  }
  const defs=labels.map((label,i)=>{
   const value=s=>values.get(s.id)?.[i]||null
   const v=all.map(value).filter(Boolean)
   if(!v.length)throw Error('Empty column: '+label)
   const k='custom'+i
   if(v.every(x=>Number.isFinite(Number(x))))return range(k,'Custom · '+label,s=>raw(value(s)==null?null:+value(s)),Math.max(...v),palette[i%6],Math.min(...v))
   const categories=distinct(v)
   if(categories.length>10||categories.some(x=>x.length>32))throw Error('Use up to 10 categories of 32 characters each.')
   return {key:k,label:'Custom · '+label,categories,colors:[...palette,'#a49925','#7d5044','#37a5be','#d56c9c'].slice(0,categories.length),get:s=>raw(value(s))}
  })
  custom=defs;delete config[5];customMessage=values.size+' species matched · '+defs.length+' columns. Data stay in this browser tab.'
 }
 function shade(hex,t){
  const c=Math.min(1,Math.max(0,t))*.9+.1
  return '#'+[1,3,5].map(i=>Math.round(255+(parseInt(hex.slice(i,i+2),16)-255)*c).toString(16).padStart(2,'0')).join('')
 }
 function fill(d,v){
  if(v==null)return '#c6cbd2'
  if(d.categories)return d.colors[d.categories.indexOf(v)]||'#c6cbd2'
  if(d.edges)return treeShade({[d.key]:v},[d.key,d.label,d.edges,d.colors])
  return shade(d.color,d.max===d.min?1:(v-d.min)/(d.max-d.min))
 }
 function figure(focus){
  const maxN=Math.max(...all.map(s=>s.genomes))
  const unit=active.length?166/active.reduce((n,d)=>n+(d.key==='genomes'?2.5:d.key==='host'?1.55:1),0):0
  const caption=s=>s.members?s.name+' · '+s.genomes+' genomes · Select to expand':s.name+' · '+s.genomes+' genomes'
  const tag=(title,body)=>'<g data-tip="'+esc(title)+'"><title>'+esc(title)+'</title>'+body+'</g>'
  const occupied=[]
  function supportLabel(v,x,y){
   if(!v||!support)return ''
   const label=String(Number(v)),w=label.length*6+3
   let a=5,b=-4
   for(let j=0;j<80;j++){
    const angle=j*2.4,r=5+3*Math.sqrt(j)
    a=Math.round(Math.cos(angle)*r)-(Math.cos(angle)<0?w:0)
    b=Math.round(Math.sin(angle)*r)+3
    if(!occupied.some(([u,t,z])=>Math.abs(y+b-t)<12&&x+a<u+z&&x+a+w>u))break
   }
   occupied.push([x+a,y+b,w])
   const line=Math.abs(a)+Math.abs(b)>15?'<path d="M0 0L'+(a<0?a+w:a)+' '+(b-3)+'" stroke="#6583a4" stroke-width=".7"/>':''
   return line+'<text x="'+a+'" y="'+b+'" font-size="10" fill="#174870" stroke="white" stroke-width="2.5" paint-order="stroke">'+esc(label)+'</text>'
  }
  const options={
   reference:phylogeny.root,
   title:s=>caption(s)+(s.members?'':' · '+active.map(d=>d.label+' '+d.get(s).text).join(' · ')),
   node(n,x,y){
    const v=n.label?.split(':')[0]
    const color=n.key===branch?'#bf4369':'#315b82'
    const title=cladeName(n.key)+' · support '+(v||'unavailable')
    return '<g tabindex="0" role="button" aria-label="'+esc(title)+'" data-branch="'+n.key+'" data-tip="'+esc(title)+'" transform="translate('+x+' '+y+')" cursor="pointer"><circle r="7" fill="transparent"/><circle r="'+(branch===n.key?5:2.8)+'" fill="'+color+'"/>'+supportLabel(v,+x,+y)+'</g>'
   },
   rings(s,band){
    if(s.members)return {svg:band(310,160,'#d9e4f1'),label:480}
    let r=308,svg=''
    for(const d of active){
     const width=Math.min(unit,active.length===1?38:26)*(d.key==='genomes'?2.5:d.key==='host'?1.55:1)
     const v=d.get(s),title=s.name+' · '+d.label+' · '+v.text
     if(d.key==='host'){
      let p=r
      sources.forEach(([key,l],j)=>{
       const h=(width-1.4)*s[key]/s.genomes
       svg+=tag(s.name+' · '+l+' · '+ratio(s[key],s.genomes).text,band(p,h,d.colors[j]))
       p+=h
      })
     }else if(d.key==='genomes')svg+=tag(title,band(r,(width-1.4)*Math.log1p(s.genomes)/Math.log1p(maxN),d.color))
     else svg+=tag(title,band(r,width-1.4,fill(d,v.v)))
     r+=width
    }
    const showMedian=tab===3&&active.some(d=>d.key==='median')&&r<=425
    return {svg,label:r+7,copyCount:showMedian?motility.get(s.id).median:null}
   },
   finish(svg){
    const text=(x,y,t,size=16,w=400)=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" font-weight="'+w+'">'+esc(t)+'</text>'
    const title=tabs[tab]+(tab===4?' · '+phylogeny.conditions[disease]:'')+' · '+(sources.find(([k])=>k===host)?.[1]||'All sources')+' · '+root.ids.length+' species'
    svg+='<g data-figure-key="">'+text(-680,736,title,24,700)
    const lines=(info()+(host?' Host selection filters species only.':'')).match(/.{1,135}(?:\s|$)/g)||[]
    lines.forEach((l,i)=>svg+=text(-680,766+i*22,l))
    const y0=797+lines.length*22
    const cols=[y0,y0,y0]
    active.forEach((d,i)=>{
     const col=i%3,x=-680+col*465
     let y=cols[col]
     const title=(i+1)+'  '+d.label
     for(let a=0;a<title.length;a+=44){svg+=text(x,y,title.slice(a,a+44),17,700);y+=23}
     if(d.categories){
      d.categories.forEach((v,j)=>{
       svg+='<rect x="'+x+'" y="'+(y-12)+'" width="18" height="13" fill="'+d.colors[j]+'"/>'+text(x+25,y,d.key==='region'?regionText(v):v)
       y+=20
      })
     }else if(d.key==='genomes'){
      svg+='<rect x="'+x+'" y="'+(y-12)+'" width="35" height="12" fill="'+d.color+'"/>'+text(x+45,y,'log(n + 1) · maximum '+maxN)
      y+=20
     }else{
      const colors=d.colors||Array.from({length:6},(_,j)=>shade(d.color,j/5))
      colors.forEach((color,j)=>svg+='<rect x="'+(x+65*j)+'" y="'+(y-12)+'" width="65" height="14" fill="'+color+'"/>')
      if(d.edges)d.edges.forEach((e,j)=>svg+=text(x+65*j,y+21,e))
      else svg+=text(x,y+21,fmt(d.min)+' – '+fmt(d.max)+(d.max===100&&d.min===0&&!d.key.startsWith('custom')?'%':''))
      y+=41
     }
     cols[col]=y+19
    })
    const bottom=Math.max(...cols)
    svg+=text(-680,bottom,'Grey = unavailable · Rings numbered from centre out · GTDB R226 · DesulfoBase',16,600)
    const height=bottom+754
    return svg.replace('1440 1440','1440 '+height).replace('height="1440"','height="'+height+'"')+'</g></svg>'
   }
  }
  return genusFigure(fold(root),leaves,focus,options)
 }
 function hover(e){
  const el=e.target.closest('[data-tip]'),tip=$('ringTip')
  tip.hidden=!el
  if(!el)return
  tip.textContent=el.dataset.tip
  tip.style.left=Math.max(8,Math.min(innerWidth-tip.offsetWidth-12,e.clientX+12))+'px'
  tip.style.top=Math.max(8,Math.min(innerHeight-tip.offsetHeight-12,e.clientY+15))+'px'
 }
 $('wheel').onpointermove=hover
 $('wheel').onpointerleave=()=>{$('ringTip').hidden=true}
 window.addEventListener('scroll',()=>{$('ringTip').hidden=true},true)
 window.addEventListener('hashchange',()=>{$('ringTip').hidden=true})
 return {prepare(){if(!initialized)setup();else if($('download').download!==('species_tree'+(host?'_'+host:'')+'.nwk'))updateDownload()},figure,select,visible:id=>visibleIds.has(id),count:()=>root.ids.length,originalDownload}
})()

// Embed the rendered figure losslessly with PDF FlateDecode.
async function figurePDF(canvas){
 const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d')
 const pageW=720,pageH=720*h/w
 const encoder=new TextEncoder(),parts=[],offset=[0]
 let size=0
 function add(value){
  const bytes=typeof value==='string'?encoder.encode(value):value
  size+=bytes.byteLength;parts.push(bytes)
 }
 function object(n,body){offset[n]=size;add(n+' 0 obj\n'+body+'\nendobj\n')}
 const stream=new CompressionStream('deflate'),writer=stream.writable.getWriter()
 const output=new Response(stream.readable).arrayBuffer()
 for(let y=0;y<h;y+=64){
  const data=ctx.getImageData(0,y,w,Math.min(64,h-y)).data,rgb=new Uint8Array(data.length/4*3)
  for(let i=0,k=0;i<data.length;i+=4){rgb[k++]=data[i];rgb[k++]=data[i+1];rgb[k++]=data[i+2]}
  await writer.write(rgb)
 }
 await writer.close()
 const bytes=new Uint8Array(await output)
 add('%PDF-1.4\n')
 object(1,'<< /Type /Catalog /Pages 2 0 R >>')
 object(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
 object(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+pageW+' '+pageH+'] /Resources << /XObject << /Tree 4 0 R >> >> /Contents 5 0 R >>')
 offset[4]=size
 add('4 0 obj\n<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length '+bytes.length+' >>\nstream\n')
 add(bytes);add('\nendstream\nendobj\n')
 const draw='q '+pageW+' 0 0 '+pageH+' 0 0 cm /Tree Do Q\n'
 object(5,'<< /Length '+draw.length+' >>\nstream\n'+draw+'endstream')
 const start=size
 add('xref\n0 6\n0000000000 65535 f \n')
 for(const pos of offset.slice(1))add(String(pos).padStart(10,'0')+' 00000 n \n')
 add('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n')
 save(new Blob(parts,{type:'application/pdf'}),'GTDB-R226.pdf')
}
$('pdfSave').dataset.file='tree'
$('pdfSave').dataset.format='pdf'
$('pdfSave').onclick=e=>downloadFile(e.target)

// Measure the space above the plot, including wrapped navigation on small screens.
function fitTreePanel(){
 if(!document.body.classList.contains('radial')||$('circle').hidden)return
 const top=$('wheel').getBoundingClientRect().top+window.scrollY
 $('circle').style.setProperty('--tree-inset',Math.round(top)+'px')
}
const treeResize=new ResizeObserver(fitTreePanel)
for(const el of [document.querySelector('header'),document.querySelector('#browser .tools'),document.querySelector('.treeTop'),$('explorer')])treeResize.observe(el)
window.addEventListener('resize',fitTreePanel)
