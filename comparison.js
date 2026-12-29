'use strict'
const picks=new Set()
const compareHash=()=> '#compare/'+[...picks].map(uri).join(',')
const shortName=name=>name?.replace(/^Desulfovibrio /,'D. ')||'Unnamed'
function taxName(g,field){
 return g.taxonomy_status?esc(shortName(g[field])):'Outside paired runs'
}
function setPicks(values){
 picks.clear()
 for(const id of values){
  const g=records.find(g=>g.genome===id||g.strain_cluster===id)
  if(g&&picks.size<4)picks.add(g.genome)
 }
}
function restorePicks(){
 try{setPicks(JSON.parse(sessionStorage.getItem('genomePicks')||'[]'))}catch{picks.clear()}
}
function selectionPanel(){
 return '<div class="selection"><div id="chosen"></div><div class="actions"><button id="emptyPicks">Clear</button><button id="runComparison" class="primary"></button></div></div>'
}
function updatePicks(){
 try{sessionStorage.setItem('genomePicks',JSON.stringify([...picks]))}catch{}
 $('compareNav').textContent='Compare'+(picks.size?' ('+picks.size+')':'')
 if(!$('runComparison'))return
 $('chosen').innerHTML=picks.size?[...picks].map(id=>`<button data-drop="${esc(id)}" aria-label="Remove ${esc(id)}">${esc(id)} ×</button>`).join(''):'Select 2–4 genomes or strain clusters'
 $('emptyPicks').hidden=!picks.size
 $('runComparison').disabled=picks.size<2
 $('runComparison').textContent='Compare ('+picks.size+')'
 $('runComparison').onclick=()=>location.hash=compareHash()
 $('emptyPicks').onclick=()=>{picks.clear();updatePicks()}
 document.querySelectorAll('[data-pick]').forEach(el=>{
  const on=picks.has(el.dataset.pick)
  el.disabled=!on&&picks.size>=4
  if(el.type==='checkbox')el.checked=on
  else el.textContent=on?'Remove genome':el.disabled?'4 selected':'Add genome'
 })
}
$('pages').addEventListener('click',e=>{
 const {pick,drop}=e.target.dataset
 if(!pick&&!drop)return
 if(drop||picks.has(pick))picks.delete(drop||pick)
 else if(picks.size<4)picks.add(pick)
 if($('matrix'))location.hash=compareHash()
 else updatePicks()
})
function comparePage(id){
 const ids=id?id.split(','):[]
 if(location.hash.startsWith('#compare/'))setPicks(ids)
 const invalid=ids.length!==0&&picks.size!==ids.length
 return card('Strain representatives',`<p>Compare 2–4 representatives. Search by genome, isolate, accession, species or strain cluster.</p>
 <div id="chosen"></div>
 <form id="lookup"><input id="addRecord" type="search" placeholder="e.g. MS027 or DB_26_8" aria-label="Find a representative"><button type="button" id="clearMatrix">Clear all</button><a href="#genomes">Browse genomes →</a></form>
 <div id="suggestions"></div>
 ${invalid?'<p role="alert">The link includes missing or repeated records. Check the selection.</p>':''}
 <div id="matrix" aria-live="polite">${picks.size<2?'<p>Choose at least two representatives or <a href="#compare/MS027.assembly,MS029.assembly">try two D. legallii isolates →</a></p>':'Loading comparison…'}</div>`)
}
async function wireCompare(serial){
 $('chosen').innerHTML=[...picks].map(id=>`<button data-drop="${esc(id)}">${esc(id)} ×</button>`).join('')
 $('clearMatrix').disabled=!picks.size
 $('clearMatrix').onclick=()=>location.hash='compare/'
 $('lookup').onsubmit=e=>e.preventDefault()
 $('addRecord').disabled=picks.size>=4
 $('addRecord').oninput=()=>{
  const q=norm($('addRecord').value)
  const candidates=q?records.filter(g=>!picks.has(g.genome)&&[g.genome,g.strain_cluster,g.species_label,g.isolate_alias,g.accession].some(k=>norm(k).includes(q))):[]
  $('suggestions').innerHTML=candidates.slice(0,8).map(g=>`<button data-pick="${esc(g.genome)}">${esc(g.genome)} · ${esc(g.species_label)} · ${esc(g.strain_cluster)} ＋</button>`).join('')||(q?'No matching unselected representatives.':'')
 }
 if(picks.size<2)return
 const endpoint='/v1/compare/genomes?'+[...picks].map(id=>'id='+uri(id)).join('&')
 try{
  const {items,version}=await get(endpoint)
  labelSources(items)
  if(serial!==routeSerial)return
  const groups=[
   ['Identity and strain',[['species_label','Species'],['strain_cluster','Strain cluster'],['genomes_in_strain','Cluster size'],['other_members','Other genome IDs'],['genome_type','Genome type'],['accession','Assembly accession'],['isolate_alias','Isolate code']]],
   ['Assembly and quality',[['genome_size_mb','Genome size (Mb)'],['gc','GC (%)'],['completeness','Completeness (%)'],['contamination','Contamination (%)'],['contigs','Contigs'],['n50','N50 (bp)'],['cds','Coding sequences']]],
   ['Human flagellar panel',[['human_flagellar_class','Flagellar class'],['structural_genes','Structural genes']]],
   ['Classification and source',[['paper_label','Paper label'],['gtdb_r207','GTDB R207'],['gtdb_r226','GTDB R226'],['taxonomy_status','Name change'],['host','Host'],['region','Region'],['study','Study'],['collection','Collection'],['source','Source']]]
  ]
  function cell(g,k){
   if(k==='species_label')return profileLink({id:g.species_id,name:g.species_label})
   if(k==='other_members')return g[k].map(esc).join('<br>')||'None'
   if(k.startsWith('gtdb_'))return taxName(g,k)
   return typeof g[k]==='number'?fmt(g[k]):esc(g[k])
  }
  function renderMatrix(){
   const rows=groups.map(([heading,specs])=>{
    const body=specs.map(([k,label])=>{
     const values=items.map(g=>cell(g,k))
     const diff=new Set(values).size>1
     if(!diff&&$('diffOnly').checked)return ''
     return '<tr><th scope="row">'+label+'</th>'+values.map(v=>'<td>'+v+'</td>').join('')+'</tr>'
    }).join('')
    return body?'<tr><th colspan="'+(items.length+1)+'">'+heading+'</th></tr>'+body:''
   }).join('')
   $('values').innerHTML=rows
  }
  $('matrix').innerHTML=`<div class="links"><label><input id="diffOnly" type="checkbox"> Differences only</label><a href="#synteny/${uri(items[0].genome)},${uri(items[1].genome)}">Gene order · first pair</a><button id="matrixTSV">TSV ↓</button><a href="${esc(endpoint)}">JSON ↗</a><a href="#history">${version?'v'+esc(version):'Unversioned data'}</a></div>
  <div class="scroll matrix"><table><thead><tr><th>Representative</th>${items.map(g=>'<th>'+genomeLink(g)+'</th>').join('')}</tr></thead><tbody id="values"></tbody></table></div>
  <p>Each column describes one representative. Cluster size includes the representative and linked records from the 99.9% ANI clustering. Measurements apply only to the displayed genome. Missing human panel evidence is unavailable. This comparison uses archived annotations and assembly metrics.</p>`
  $('diffOnly').onchange=renderMatrix
  $('matrixTSV').onclick=()=>delimited(items.map(g=>({...g,other_members:g.other_members.join(';'),release:version})),'comparison','tsv')
  renderMatrix()
 }catch{if(serial===routeSerial)$('matrix').textContent='Could not load these records. Reload to retry.'}
}
function speciesTaxonomy(s,group){
 const paired=group.filter(g=>g.taxonomy_status)
 const summary=new Map()
 for(const g of paired){
  const key=JSON.stringify([g.paper_label,g.gtdb_r207,g.gtdb_r226,g.taxonomy_status])
  summary.set(key,(summary.get(key)||0)+1)
 }
 const rows=[...summary].map(([key,n])=>{
  const [paper,before,after,status]=JSON.parse(key)
  return [esc(paper),esc(shortName(before)),esc(shortName(after)),esc(status),fmt(n)]
 })
 const term=paired.find(g=>g.gtdb_r226)?.gtdb_r226
 return card('Taxonomy history',`<p>${fmt(paired.length)} of ${fmt(group.length)} representatives have classifications from both GTDB runs.</p>`+
  (rows.length?table(['Paper label','GTDB R207','GTDB R226','Change','Representatives'],rows):'')+
  '<a href="#history/'+uri(term||'')+'">Explore taxonomy history →</a>')
}
async function historyPage(serial,term){
 try{
  const [history,{items}]=await Promise.all([get('/v1/releases'),get('/v1/taxonomy')])
  if(serial!==routeSerial)return
  const releases=history.items.map((release,i)=>card('v'+release.version+' · '+release.date,`<p>${i===0&&history.current?'Current release · ':''}${esc(release.taxonomy)} · ${release.species} species · ${fmt(release.genomes)} genomes</p><ul>${release.changes.map(c=>'<li>'+esc(c)+'</li>').join('')}</ul>
   `)).join('')
  $('pages').innerHTML=card('GTDB R207 → R226',`<p>The DesulfoBase team reclassified the collection using GTDB R226. Before dereplication, ${fmt(items.length)} genomes were classified in both releases. In the original publication, labels such as “D. clade I” were used for genomes without a GTDB species name.</p>
   <p>In R207, tree placement was followed by ANI checks. In R226, ANI screening was performed first. Differences may reflect changes in both the reference and the classification method.</p>
   <div class="filters"><label>Collection<select id="scope"><option value="all">All paired genomes</option><option value="reps">Curated representatives only</option></select></label><label>Name or genome ID<input id="taxFilter" type="search" placeholder="e.g. fairfieldensis"></label><label>Assignments<select id="moves"><option value="changes">Changed names</option><option value="all">All assignments</option><option>newly named</option><option>same name + suffix</option><option>different species</option><option>unchanged</option><option>still unnamed</option></select></label></div>
   <div id="taxStats"></div><div class="flex"><span id="taxCount"></span><button id="taxDownload">Matching genomes TSV ↓</button></div><div id="taxTable"></div>
   <p>“Unnamed” means GTDB assigned no species. A suffix is counted separately from a move to a different species. Only ${fmt(items.filter(t=>t.representative).length)} current representatives appear in both runs. Other representatives lack a paired comparison.</p>`)+
   card('Source verification',`<p>${history.current?'Source files matched the recorded checksums when preparing the snapshot.':'Unversioned inputs differ from the latest manifest. '+esc(history.changed_files.join(', '))}</p><div class="links"><a href="/v1/releases">Release manifest ↗</a><a href="/v1/taxonomy">Paired genome records ↗</a><a href="#methods">Methods</a></div>`)+releases
  function draw(){
   const scope=items.filter(t=>$('scope').value==='all'||t.representative)
   const categories=['newly named','same name + suffix','different species','unchanged','still unnamed']
   const changed=t=>categories.slice(0,3).includes(t.taxonomy_status)
   $('taxStats').innerHTML='<h3>'+fmt(scope.filter(changed).length)+' of '+fmt(scope.length)+' genomes changed names</h3><div class="totals">'+categories.map(k=>'<div><strong>'+fmt(scope.filter(t=>t.taxonomy_status===k).length)+'</strong>'+k+'</div>').join('')+'</div>'
   const q=norm($('taxFilter').value),mode=$('moves').value
   const subset=scope.filter(t=>(mode==='all'||(mode==='changes'?changed(t):mode===t.taxonomy_status))&&[t.genome,t.paper_label,t.gtdb_r207,t.gtdb_r226].some(v=>norm(v).includes(q)))
   const grouped=new Map()
   for(const t of subset){
    const key=JSON.stringify([t.paper_label,t.gtdb_r207,t.gtdb_r226,t.taxonomy_status])
    if(!grouped.has(key))grouped.set(key,{t,n:0})
    grouped.get(key).n++
   }
   $('taxCount').textContent=fmt(subset.length)+' matching genomes'
   $('taxDownload').disabled=!subset.length
   $('taxDownload').onclick=()=>delimited(subset,'GTDB-R207-R226','tsv')
   $('taxTable').innerHTML=table(['Paper label','GTDB R207','GTDB R226','Change','Genomes'],[...grouped.values()].sort((a,b)=>b.n-a.n).map(({t,n})=>{
    const name=shortName(t.gtdb_r226),s=all.find(s=>s.name===name)
    return [esc(t.paper_label),esc(shortName(t.gtdb_r207)),s?profileLink(s):esc(name),esc(t.taxonomy_status),fmt(n)]
   }))
  }
  if(term){
   $('taxFilter').value=term
   $('moves').value='all'
  }
  $('scope').onchange=$('moves').onchange=$('taxFilter').oninput=draw
  draw()
 }catch{if(serial===routeSerial)$('pages').innerHTML=card('History unavailable','Reload to retry.')}
}
