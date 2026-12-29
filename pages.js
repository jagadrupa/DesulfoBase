'use strict'
const publishedCollection='Zheng et al.'
function labelSources(items){return items}
let records=[],routeSerial=0
const uri=encodeURIComponent
const distinct=values=>[...new Set(values.filter(Boolean))].sort()
const profileLink=s=>`<a href="#species/${uri(s.id)}">${esc(s.name)}</a>`
const genomeLink=g=>`<a href="#genome/${uri(g.genome)}">${esc(g.genome)}</a>`
const card=(title,body)=>`<section class="panel box"><h2>${esc(title)}</h2>${body}</section>`
const grid=(...parts)=>'<div class="grid">'+parts.join('')+'</div>'
const fields=items=>'<dl>'+Object.entries(items).map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${v??'Unavailable'}</dd></div>`).join('')+'</dl>'
const options=items=>items.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('')
const table=(heads,body)=>'<div class="scroll"><table><thead><tr>'+heads.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+body.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
function initRecords(items){
 records=labelSources(items)
 restorePicks()
 $('region').innerHTML='<option value="">All regions</option>'+options(distinct(all.map(s=>s.main_region)))
}
function speciesPass(s){
 return s.genomes>=Number($('minimum').value)&&s.gc>=Number($('gcLow').value)&&s.gc<=Number($('gcHigh').value||100)&&(!$('region').value||s.main_region===$('region').value)
}
function resetSpecies(){
 for(const id of ['query','source','minimum','gcLow','gcHigh','region'])$(id).value=''
 refresh()
}
$('resetAdvanced').onclick=resetSpecies
$('advanced').oninput=refresh
$('detail').addEventListener('click',e=>{if(e.target.closest('a[href^="#"]'))$('detail').close()})
$('find').onclick=()=>{
 if($('globalForm').hidden)location.hash='search'
 else $('global').focus()
}
$('globalForm').onsubmit=e=>{
 e.preventDefault()
 location.hash='search/'+uri($('global').value.trim())
}
function hostBars(group){
 const total=group.reduce((n,s)=>n+s.genomes,0)
 return sources.map(([key,label,color])=>{
  const n=group.reduce((sum,s)=>sum+s[key],0)
  return `<div class="hbar">${label}<span><i style="background:${color};width:${100*n/total}%;min-width:${n?1:0}px"></i></span><b>${fmt(n)}</b></div>`
 }).join('')
}
function home(){
 const mags=records.filter(g=>g.genome_type==='MAG').length
 return grid(card('Genome sources',hostBars(all)+`<p>${fmt(mags)} metagenome-assembled genomes (MAGs) and ${fmt(records.length-mags)} isolate genomes.</p><div class="links"><a href="#genomes">Browse genomes →</a><a href="#list">Compare species →</a><a href="./abstract.html#compare">Compare a FASTA →</a></div>`),
 card('About this collection','<p>This collection combines genomes from Zheng et al. with additional genomes from GTDB R226. Compare species across hosts, inspect assembly quality and trace each record to its source.</p><div class="links"><a href="./abstract.html">Read abstract →</a><a href="#methods">Methods and citations →</a><a href="#downloads">Download data →</a><a href="/v1">Data index ↓</a></div>'))
}
function norm(value){
 return String(value??'').toLowerCase().trim().replace(/^desulfovibrio[ _]+/,'d. ').replace(/[ ._-]+/g,'')
}
function searchHits(term){
 const q=norm(term)
 const matches=values=>values.some(v=>norm(v).includes(q))
 return records.filter(g=>matches([g.genome,g.accession,g.strain_cluster,g.isolate_alias,g.paper_label,g.gtdb_r207,g.gtdb_r226,g.ncbi_strain,g.paired_accession,g.species_label]))
} 
function searchPage(term){
 const q=norm(term)
 if(!q)return card('Search the reference','<p>Enter a species name, tree tip, genome ID, assembly accession, strain cluster or isolate code. Historical paper labels can match several current species.</p>')
 const matches=values=>values.some(v=>norm(v).includes(q))
 const hits=searchHits(term)
 const ids=new Set(hits.map(g=>g.species_id))
 const taxa=all.filter(s=>ids.has(s.id)||matches([s.id,s.name,s.tree_tip,...(s.aliases||[])]))
 const aliases=s=>distinct(hits.filter(g=>g.species_id===s.id&&g.paper_label!==s.name&&matches([g.paper_label])).map(g=>g.paper_label))
 if(!taxa.length&&!hits.length)return card('No matches','<p>Try a shorter identifier or <a href="#list">browse all species</a>. Search covers labels recorded in this release.</p>')
 return card(taxa.length+' matching species',taxa.map(s=>{
 const old=aliases(s)
 return `<div class="entry">${profileLink(s)}<small>${old.length?'Paper label '+esc(old.join(', '))+' · ':''}${esc(s.tree_tip)} · ${fmt(s.genomes)} genomes</small></div>`
 }).join(''))+(hits.length?genomeTable(hits,'Matching genomes'):'')
}
function genomeTable(group,title='Genome records'){
 const filter=(key,label)=>`<label>${label}<select data-filter="${key}"><option value="">All</option>${options(distinct(group.map(g=>g[key])))}</select></label>`
 return card(title,`<div class="filters" id="gfilters">
 <label>Genome or cluster<input id="gq" type="search" placeholder="Filter records"></label>
 ${filter('species_label','Species')}${filter('genome_type','Type')}${filter('host','Host')}${filter('study','Study')}${filter('source','Source')}
 <label>Min. completeness (%)<input type="number" min="0" max="100" id="gmin" placeholder="0"></label>
 <label>Max. contamination (%)<input type="number" min="0" max="100" id="gmax" placeholder="100"></label>
 <label>Sort by<select id="gsort"><option value="genome">Genome ID</option><option value="completeness">Completeness</option><option value="contamination">Contamination</option><option value="genome_size_mb">Genome size</option><option value="gc">GC</option><option value="n50">N50</option></select></label>
 <button id="reverse">Ascending ↑</button><button id="greset">Reset</button></div>
 ${selectionPanel()}
 <div class="flex"><span id="gcount" aria-live="polite"></span><button id="gexport">Filtered TSV ↓</button></div>
 <div id="grows"></div><div class="flex"><button id="gprev">← Previous</button><button id="gnext">Next →</button></div>`)
}
function wireTable(group){
 let offset=0,dir=1
 const filters=[...document.querySelectorAll('[data-filter]')]
 function draw(){
  const q=norm($('gq').value),k=$('gsort').value
  const subset=group.filter(g=>filters.every(f=>!f.value||g[f.dataset.filter]===f.value)&&[g.genome,g.strain_cluster].some(k=>norm(k).includes(q))&&g.completeness>=Number($('gmin').value)&&g.contamination<=Number($('gmax').value||100))
  subset.sort((a,b)=>dir*(k==='genome'?a.genome.localeCompare(b.genome):a[k]-b[k]))
  $('reverse').textContent=dir===1?'Ascending ↑':'Descending ↓'
  $('gcount').textContent=subset.length?`${offset+1}–${Math.min(offset+20,subset.length)} of ${fmt(subset.length)} genomes`:'No matching genomes'
  $('grows').innerHTML=table(['Select','Genome','Strain cluster','Species','Type','Host','Study','Complete (%)','Contam. (%)','Mb','GC (%)','N50 (bp)'],subset.slice(offset,offset+20).map(g=>['<input type="checkbox" data-pick="'+esc(g.genome)+'" aria-label="Compare '+esc(g.genome)+'">',genomeLink(g)+'<br>'+routeLink('locus/'+uri(g.genome),'Explore genes →'),esc(g.strain_cluster),profileLink({id:g.species_id,name:g.species_label}),esc(g.genome_type),esc(g.host),esc(g.study),fmt(g.completeness),fmt(g.contamination),fmt(g.genome_size_mb),fmt(g.gc),fmt(g.n50)]))
  updatePicks()
  $('gprev').disabled=!offset
  $('gnext').disabled=offset+20>=subset.length
  $('gexport').disabled=!subset.length
  $('gexport').onclick=()=>delimited(subset,'genomes-filtered','tsv')
 }
 function reset(){offset=0;draw()}
 $('gfilters').oninput=reset
 $('reverse').onclick=()=>{dir*=-1;reset()}
 $('greset').onclick=()=>{
  filters.forEach(f=>f.value='')
  $('gq').value=$('gmin').value=$('gmax').value=''
  $('gsort').value='genome';dir=1;reset()
 }
 for(const [id,step] of [['gprev',-20],['gnext',20]])$(id).onclick=()=>{offset+=step;draw();$('gcount').scrollIntoView({block:'start'})}
 draw()
}
function genomePage(g){
 const s=all.find(s=>s.id===g.species_id)
 return card('Compare strains',`<button data-pick="${esc(g.genome)}">Add genome</button>${selectionPanel()}`)+grid(card('Genome record',fields({'Species':profileLink(s),'Assembly accession':g.accession?esc(g.accession):null,'Isolate code':g.isolate_alias?esc(g.isolate_alias):null,'Original paper label':g.paper_label?esc(g.paper_label):null,'GTDB R207':taxName(g,'gtdb_r207'),'GTDB R226':taxName(g,'gtdb_r226'),'Taxonomy history':'<a href="#history/'+(g.taxonomy_status?uri(g.genome):'')+'">'+esc(g.taxonomy_status||'Outside paired runs')+'</a>','Source':esc(g.source),'Collection':esc(g.collection),'Study':esc(g.study),'Host':esc(g.host),'Region':esc(g.region)})),
 card('Assembly and quality',fields({'Genome type':esc(g.genome_type),'Genome size':fmt(g.genome_size_mb)+' Mb','GC':fmt(g.gc)+'%','Completeness':fmt(g.completeness)+'%','Contamination':fmt(g.contamination)+'%','Contigs':fmt(g.contigs),'N50':fmt(g.n50)+' bp','Coding sequences':fmt(g.cds),'Strain cluster':esc(g.strain_cluster),'Genomes in cluster':fmt(g.genomes_in_strain)})))+
 card('Record links',`<div class="links"><a href="#genomes">All genomes</a><a href="/v1/genomes/${uri(g.genome)}">Genome JSON ↗</a><a href="#methods">Methods</a></div>`)
}
function save(blob,name){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob)
 a.download='DesulfoBase-'+name
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function delimited(data,name,format){
 const keys=Object.keys(data[0]),sep=format==='tsv'?'\t':','
 function line(values){
  return values.map(v=>{
   const str=String(v??'')
   return /[",\t\r\n]/.test(str)?'"'+str.replaceAll('"','""')+'"':str
  }).join(sep)
 }
 save(new Blob([[line(keys),...data.map(row=>line(keys.map(k=>row[k])))].join('\r\n')+'\r\n'],{type:'text/plain;charset=utf-8'}),name+'.'+format)
}
async function treeData(){return phylogeny||await get('/v1/tree')}
async function exportFigure(format,figure){
 const tree=await treeData()
 const svg=figure||genusFigure(tree.root,all)
 const blob=new Blob([svg],{type:'image/svg+xml'})
 if(format==='nwk')return save(new Blob([tree.newick]),'GTDB-R226.nwk')
 if(format==='svg')return save(blob,'GTDB-R226.svg')
 const img=new Image(),canvas=document.createElement('canvas')
 const view=new DOMParser().parseFromString(svg,'image/svg+xml').documentElement.viewBox.baseVal
 canvas.width=4800
 canvas.height=Math.round(4800*view.height/view.width)
 img.src=URL.createObjectURL(blob)
 try{
  await img.decode()
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(img,0,0,canvas.width,canvas.height)
  if(format==='pdf')return await figurePDF(canvas)
  const png=await new Promise(resolve=>canvas.toBlob(resolve))
  if(!png)throw Error()
  save(png,'GTDB-R226.png')
 }finally{URL.revokeObjectURL(img.src)}
}
function downloadPage(){
 const buttons=(name,formats)=>'<div class="links">'+formats.map(f=>`<button data-file="${name}" data-format="${f}">${f.toUpperCase()} ↓</button>`).join('')+'</div>'
 return grid(card('Species metadata',`<p>${all.length} species with tree tips, source counts and genome summaries.</p>`+buttons('species',['csv','tsv'])),
 card('Genome metadata',`<p>${fmt(records.length)} curated representatives with assembly quality, study and strain identifiers.</p>`+buttons('genomes',['csv','tsv'])))+
 card('Species phylogeny','<p>Download the GTDB R226 Newick tree or the annotated circular figure. The vector SVG supports resizing and editing. The PNG is 4,800 × 4,800 pixels.</p>'+buttons('tree',['nwk','svg','png','pdf']))+
 card('Catalogue audit','<p>Summary tables cover all 78 species and 12 condition labels. The cohort table counts original records before dereplication.</p><div class="links"><a download href="./coverage.tsv">Annotation coverage TSV ↓</a><a download href="./cohort_support.tsv">Cohort support TSV ↓</a></div>')+
 card('Data use','<p>Metadata exports exclude individual clinical labels and local paths. Open a genome’s provenance and FASTA section for the Zenodo archive or the NCBI download link. Check source terms before redistribution.</p><a href="./abstract.html">Read abstract →</a><a href="#methods">Methods and citations →</a>')
}
async function downloadFile(button){
 button.disabled=true
 const name=button.dataset.file,format=button.dataset.format
 try{
  if(name==='tree')await exportFigure(format,['pngSave','pdfSave'].includes(button.id)?wheelFigure:null)
  else delimited(name==='species'?all:records,name,format)
 }catch{alert('Could not export this file. Please retry.')}
 finally{button.disabled=false}
}
$('pages').onclick=e=>{if(e.target.dataset.file)downloadFile(e.target)}
$('pngSave').dataset.file='tree'
$('pngSave').dataset.format='png'
$('pngSave').onclick=e=>downloadFile(e.target)
function methods(){
 return card('Reference collection',`<p>The integrated HQ database includes ${fmt(records.filter(g=>g.source===publishedCollection).length)} strain representatives from the collection published by Zheng et al. and ${records.filter(g=>g.source==='GTDB added').length} additional GTDB genomes. Genomes were retained if CheckM2 completeness exceeded 90% and contamination was below 5%. Strains were clustered with dRep at 99.9% average nucleotide identity (ANI).</p>
 <p>Species were assigned using GTDB-Tk 2.4.1 and GTDB R226. Six unnamed groups were defined at 95% ANI. The tree retains one tip per species, using the most complete genome for each unnamed group. Circular sectors group subtrees of up to 12 tips. The branch-length view omits the stem above the genus.</p>`)+
 card('Reading the records','<p>Genome counts refer to curated representatives. Host shares divide each host count by that species’ total. Main region is the most common known region, breaking ties alphabetically. GC, genome size, completeness and contamination are species medians. N50 is the contig length at which half the assembly is covered by contigs of that length or longer.</p><p>Search includes full and abbreviated species names, IDs, tree tips, accession strings, MS isolate codes and original paper labels linked by genome ID. Paper labels may map to several current species. Missing values are shown as unavailable or left blank in exports.</p>')+
 card('Functional evidence','<p>Human flagellar classes use strict gene calls from the archived human comparison. Species profiles use archived all-host panel 07 summaries for 2,023 representatives across 78 species. The study MAG was excluded. The earlier mouse comparison covers four species. Protein families were clustered separately for the human and other-host panels. Counts are predictions, and completeness requires the archived checklist for that route or part. An absent annotation is distinct from missing evidence. The summaries do not establish metabolic activity, participant prevalence or disease risk.</p>')+
 card('Annotation and cohort audit','<p>Prokka evidence combines verified isolate files and derived gene-position records. The two sets overlap. Family coverage means a genome has members of annotated families, not that every protein has an annotation.</p><p>Disease counts use exact condition tokens from the original human records before dereplication, matched on R226 species. Unassigned records are omitted. The 12 selected labels cover gastrointestinal, metabolic, inflammatory and other frequently recorded conditions. Only the standalone Healthy label qualifies for the overlap screen. Unknown and population labels do not qualify.</p><div class="links"><a href="/v1/annotations">Annotation audit JSON ↗</a><a href="#history">Release history →</a></div>')+
 card('Sources and citation','<p>Cite the original study and data release alongside the DesulfoBase reference, GTDB R226, and your access date. DesulfoBase extends the published collection. The linked manuscript is in preparation.</p><div class="links"><a href="https://www.nature.com/articles/s41467-026-78314-1">Zheng et al. · Nature Communications ↗</a><a href="https://doi.org/10.5281/zenodo.17927643">Zenodo · 10.5281/zenodo.17927643 ↗</a></div>')+
 card('Snapshot data','<p>JSON links download records from this release. The tree response includes its original Newick and SHA-256 checksum.</p><div class="links"><a href="/v1">Endpoint index</a><a href="/v1/species/piger">Example species</a><a href="/v1/genomes/MS002.assembly">Example genome</a><a href="/v1/tree">Tree</a></div>')
}
function navigate(){
 const serial=++routeSerial
 if($('detail').open)$('detail').close()
 if(location.hash==='#originals'||location.hash==='#quality')history.replaceState(null,'','#genomes')
 const [route='home',raw='']=(location.hash.slice(1)||'home').split('/')
 let id=''
 try{id=decodeURIComponent(raw)}catch{}
 const browse=['list','tree'].includes(route),search=['search','home'].includes(route)
 const active=route==='species'?'list':(['genome','genomes'].includes(route)||Object.hasOwn(genomicRoutes,route))?'locus':route
 document.querySelectorAll('nav a').forEach(a=>{
  if(a.hash==='#'+active)a.setAttribute('aria-current','page')
  else a.removeAttribute('aria-current')
 })
 $('globalForm').hidden=$('examples').hidden=!search
 $('global').value=route==='search'?id:''
 $('browser').hidden=!browse
 $('pages').hidden=browse
 $('stats').hidden=!['list','home','tree'].includes(route)
 const species=all.find(s=>s.id===id),genome=records.find(g=>g.genome===id)
 let title='Record unavailable',intro='Check the identifier or search the current reference.',content=card('No record found','<a href="#search">Search DesulfoBase →</a>'),group
 if(browse){
  title=route==='tree'?'Species phylogeny':'Species browser'
  intro='Explore and compare curated Desulfovibrio genomes.'
 }else if(route==='home'){
  title='Desulfovibrio phylogeny'
  intro='Explore the GTDB R226 tree. Select a species to see its genomes, hosts and assembly quality.'
  content=home()
 }else if(route==='search'){
  title='Search DesulfoBase';intro='Look up species and genome records across the collection.'
  content=searchPage(id)
 }else if(route==='genomes'){
  title='Genome browser';intro=fmt(records.length)+' representative genomes · GTDB R226'
  group=records;content=genomicMenu()+genomeTable(group)
 }else if(route==='genome'&&genome){
  title=genome.genome;intro=genome.species_label+' · '+genome.genome_type
  content=genomeActions(genome)+genomePage(genome)+'<div id="genomic"></div>'
 }else if(Object.hasOwn(genomicRoutes,route)){
  title=genomicRoutes[route];intro=['locus','synteny'].includes(route)?'Browse coding sequences and compare gene order across assemblies.':id||'Assembly records and evidence'
  content=genomicMenu()+'<div id="genomic">Loading records…</div>'
 }else if(route==='species'&&species){
  title=species.name;intro='Species profile · '+fmt(species.genomes)+' representative genome'+(species.genomes===1?'':'s')
  group=records.filter(g=>g.species_id===id)
  content=speciesPage(species,group)
 }else if(route==='compare'){
  title='Genome and strain comparison';intro='Compare assembly quality, cluster membership and classification.'
  content='<p class="links"><a href="./abstract.html#compare">Compare your genome against all 2,023 references →</a><a href="./abstract.html#api">Browser API →</a></p>'+comparePage(id)
 }else if(route==='history'){
  title='History';intro='Taxonomy changes and the current DesulfoBase release.'
  content=card('Reference history','Loading records…')
 }else if(route==='downloads'){
  title='Download centre';intro='Reference tables, tree files and publication figures.'
  content=genomicMenu()+downloadPage()
 }else if(route==='methods'){
  title='Methods and citations';intro='Data sources, quality thresholds and interpretation.'
  content=methods()
 }
 document.title=title==='DesulfoBase'?title:title+' · DesulfoBase'
 $('heading').textContent=title
 $('intro').textContent=intro
 $('pages').innerHTML=browse?'':content
 if($('genomic'))openGenomics(route,id,serial)
 updatePicks()
 if(route==='compare')wireCompare(serial)
 if(route==='history')historyPage(serial,id)
 if($('gfilters'))wireTable(group||searchHits(id))
 if($('selectSpecies')){evidence(species,serial);positionPanel(species,serial)}
 $('homeTree').hidden=route!=='home'
 if(route==='home')renderHomeTree(serial)
 switchView()
 window.scrollTo(0,0)
 if(route==='search'&&!id)$('global').focus()
}

async function renderHomeTree(serial){
 const view=$('homeWheel'),readout=$('tipReadout')
 const hint=matchMedia('(hover: none)').matches?'Tap a species for details. Use + to enlarge the tree.':'Hover or focus a species to preview it. Select it for details.'
 readout.textContent='Loading species tree…'
 const controls=[$('homeOut'),$('homeFit'),$('homeIn')]
 controls.forEach(b=>b.disabled=true)
 try{
  const tree=await treeData()
  if(serial!==routeSerial)return
  view.innerHTML=genusFigure(tree.root,all)
 }catch{
  if(serial!==routeSerial)return
  view.innerHTML='<button id="retryHomeTree">Retry tree</button>'
  readout.textContent='The tree could not load. Search is still available.'
  $('retryHomeTree').onclick=()=>renderHomeTree(serial)
  return
 }
 readout.textContent=hint
 const svg=view.querySelector('svg')
 let scale=1
 function resize(next){
  const x=(view.scrollLeft+view.clientWidth/2)/scale
  const y=(view.scrollTop+view.clientHeight/2)/scale
  scale=Math.max(1,Math.min(4,next))
  svg.style.width=scale*100+'%'
  view.scrollLeft=x*scale-view.clientWidth/2
  view.scrollTop=y*scale-view.clientHeight/2
  $('homeOut').disabled=$('homeFit').disabled=scale===1
  $('homeIn').disabled=scale===4
 }
 resize(1)
 $('homeIn').onclick=()=>resize(scale*1.5)
 $('homeOut').onclick=()=>resize(scale/1.5)
 $('homeFit').onclick=()=>resize(1)
 function preview(e){
  const id=e.target.closest('[data-id]')?.dataset.id
  const species=all.find(s=>s.id===id)
  const message=species?[species.name,fmt(species.genomes)+(species.genomes===1?' genome':' genomes'),fmt(species.gc)+'% GC',fmt(species.genome_size_mb)+' Mb'].join(' · '):hint
  if(readout.textContent!==message)readout.textContent=message
 }
 view.onpointerover=preview
 svg.addEventListener('focusin',preview)
 view.onpointerleave=()=>{readout.textContent=hint}
 svg.addEventListener('focusout',view.onpointerleave)
 view.onclick=openTip
 view.onkeydown=e=>{if(['Enter',' '].includes(e.key))openTip(e)}
}

async function positionPanel(s,serial){
 const panel=$('positionPanel')
 try{
  const tree=await treeData()
  if(serial!==routeSerial)return
  const byId=new Map(all.map(item=>[item.id,item]))
  const focus=neighbourhood(tree.root,s.id)
  const modes={full:'Full tree',group:'Clade neighbourhood',near:'Nearest relatives'}
  panel.innerHTML=`<div class="flex"><div class="views">${Object.entries(modes).map(([id,label])=>`<button id="${id}Position">${label}</button>`).join('')}</div><button id="savePosition">Download SVG ↓</button></div>
  <div class="positionGrid"><div id="profileFigure"></div><div class="neighbours"></div></div>`
  const figure=$('profileFigure'),side=panel.querySelector('.neighbours')
  function draw(mode){
   const group=mode==='group',full=mode==='full'
   for(const key of Object.keys(modes))$(key+'Position').setAttribute('aria-pressed',mode===key)
   const svg=full?genusFigure(tree.root,all,focus):localFigure(focus,byId,group)
   figure.parentElement.classList.toggle('annotated',!full)
   figure.tabIndex=full?-1:0
   figure.innerHTML=svg
   const rows=group?[{id:s.id,distance:0},...focus.group]:full?focus.relatives:focus.ranked
   const ids=group?rows.map(r=>r.id):[s.id,...focus.relatives.map(r=>r.id)]
   const heading=group?rows.length+' '+(rows.length===1?'species · single tip':'species in this display group'):full?'Closest represented relatives':'All '+rows.length+' relatives by distance'
   const explanation=group?'The circular tree is split into subtrees of up to '+displayTipLimit+' tips for display. Group boundaries are independent of host and branch support.':full?'The profile species is marked in red and the three nearest tips in blue.':'Only the three nearest tips and the profile species are drawn. All other species are ranked below.'
   const header=['Species','Host','Distance','Genomes']
   if(!full)header.push('Main region',...treeKeys.scales.map(([,label])=>label),...sources.map(([,label])=>label+' (n)'),'Display group')
   const matrix=table(header,rows.map(r=>{
    const item=byId.get(r.id),host=tipHost(item)
    const cells=[r.id===s.id?'<strong style="color:'+focusRed+'">'+esc(s.name)+'</strong>':profileLink(item),
     '<span class="dot" style="--color:'+host.color+'" title="'+esc(host.counts)+'">'+host.label+'</span>',r.distance.toFixed(5),fmt(item.genomes)]
    if(!full)cells.push(esc(regionText(item.main_region)),...treeKeys.scales.map(([key])=>fmt(item[key])),
     ...sources.map(([key])=>fmt(item[key])),esc(focus.groupNames.get(r.id)))
    return cells
   }))
   const action=ids.length>1?`<button id="compareNear" class="primary">${group?'Compare group ('+ids.length+')':'Compare all four'}</button>`:'<p>Switch to Nearest relatives to compare across groups.</p>'
   side.innerHTML=`<div class="flex"><h3>${heading}</h3>${full?'':action}</div><p class="note">${explanation}</p>
   ${group?'<details><summary>View exact host counts and annotations</summary>'+matrix+'</details>':matrix}
   <p class="note">Distance is the sum of branch lengths between tips. Host markers describe the sampled genomes. “Multiple” means two or more known source categories.</p>
   ${full?action:''}
   <p class="note">Select a tip to open its profile. <a href="#tree">View unmarked phylogeny →</a></p>`
   if($('compareNear'))$('compareNear').onclick=()=>show(ids)
   const suffix=group?'clade':full?'phylogeny':'neighbourhood'
   $('savePosition').onclick=()=>save(new Blob([svg],{type:'image/svg+xml'}),s.id+'-'+suffix+'.svg')
  }
  function follow(e){
   const id=e.target.closest('[data-id]')?.dataset.id
   if(!id)return
   e.preventDefault()
   location.hash='species/'+uri(id)
  }
  figure.onclick=follow
  figure.onkeydown=e=>{if(['Enter',' '].includes(e.key))follow(e)}
  for(const key of Object.keys(modes))$(key+'Position').onclick=()=>draw(key)
  draw('group')
 }catch{
  if(serial!==routeSerial)return
  panel.innerHTML='Phylogeny unavailable. <button>Retry</button>'
  panel.querySelector('button').onclick=()=>positionPanel(s,serial)
 }
}
