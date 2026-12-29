'use strict'
const genomicRoutes={entry:'Archive record',cluster:'Strain cluster',strains:'Within-species similarity and trees',locus:'Genome Explorer',synteny:'Genome Explorer'}
const routeLink=(path,text)=>'<a href="#'+path+'">'+esc(text)+'</a>'
const strip=(...links)=>'<div class="links genomeLinks">'+links.join('')+'</div>'
const genomicMenu=()=>strip(routeLink('locus','Genome Explorer'),routeLink('genomes','Representatives'),routeLink('strains','ANI & trees'))
const strainLink=id=>strip(routeLink('strains/'+uri(id),'Within-species ANI & strain tree →'))
const genomeActions=g=>strip(routeLink('cluster/'+uri(g.strain_cluster),'Cluster · '+g.strain_cluster),routeLink('strains/'+uri(g.species_id),'ANI & tree'),routeLink('locus/'+uri(g.genome),'Genome Explorer'),routeLink('synteny/'+uri(g.genome),'Compare gene order'),routeLink('entry/'+uri(g.genome),'Provenance & FASTA'))
const entryLink=n=>routeLink('entry/'+uri(n),n)
const clusterLink=r=>r.cluster?routeLink('cluster/'+uri(r.cluster),r.cluster):'Unassigned'
const genomicGet=(type,id)=>get('/v1/genomics/'+type+(id?'/'+uri(id):''))
async function openGenomics(route,id,serial){
 const target=$('genomic')
 try{
  if(route==='locus'||route==='synteny')return await browseGenes(target,id,route==='synteny',serial)
  if(route==='strains')return await strainView(target,id,serial)
  const data=await genomicGet(route==='cluster'?'cluster':'inventory',id)
  if(serial!==routeSerial)return
  if(route==='cluster')target.innerHTML=card(data.items.length+' cluster members',table(['Genome','Source','Role or exclusion','Completeness (%)','Contamination (%)'],data.items.map(r=>[entryLink(r.genome),esc(r.source),r.representative===r.genome?genomeLink(r)+' · representative':esc(r.status),esc(r.completeness),esc(r.contamination)])))
  else if(data.genome)target.innerHTML=entryView(data,route==='entry')
  else throw Error()
 }catch(e){if(serial===routeSerial)target.innerHTML=card('Record unavailable','Check the identifier or return to '+routeLink('genomes','genomes')+'.')}
}
function entryView(r,full){
 const acc=r.accession,ena=[acc,r.paired].find(x=>x?.startsWith('GCA_'))
 const enaLink=x=>x?external('https://www.ebi.ac.uk/ena/browser/view/'+uri(x),'ENA '+x):null
 const rep=r.representative?genomeLink({genome:r.representative}):null
 const download=r.original?'Source genome archive':(acc?external('https://api.ncbi.nlm.nih.gov/datasets/v2/genome/accession/'+uri(acc)+'/download?include_annotation_type=GENOME_FASTA','Request FASTA at NCBI'):'Unavailable')
 return (full&&r.representative===r.genome?genomeActions(records.find(g=>g.genome===r.genome)):'')+
 grid(card('Collection history',fields({'Source':esc(r.source),'Collection':esc(r.collection),'Record type':esc(r.genome_type),'Species label':esc(r.species),'Paper label':esc(r.paper_label),'Outcome':esc(r.status),'Strain cluster':clusterLink(r),'Representative':rep,'Completeness (%)':esc(r.completeness),'Contamination (%)':esc(r.contamination)})),
 card('Study and sequencing',fields({'Study':r.study_project?enaLink(r.study_project):esc(r.study),'NCBI assembly':acc?assemblyLink(acc):null,'GenBank at ENA':enaLink(ena),'Assembly BioProject':r.project?external('https://www.ncbi.nlm.nih.gov/bioproject/'+uri(r.project),r.project):null,'BioSample':r.sample?external('https://www.ncbi.nlm.nih.gov/biosample/'+uri(r.sample),r.sample):null,'Run ID in genome name':enaLink(r.run),'Run project':enaLink(r.run_project),'Run BioSample':enaLink(r.run_sample),'Instrument':esc(r.instrument),'Sequencing technology':esc(r.technology),'Assembly method':esc(r.method)})))+
 card('Assembly files',strip(download,r.original?external('https://doi.org/10.5281/zenodo.17927643','Zenodo 17927643'):'Availability follows the source record')+(r.original?'<p>See the source record for file availability and terms of use.</p>':''))+
 (r.cds!=null?card('Gene annotation',fields({'Prodigal CDS':esc(r.cds),'In family clusters':esc(r.mapped),'With eggNOG family annotation':esc(r.annotated)})): '')
}
async function strainView(target,id,serial){
 const s=all.find(s=>s.id===(id||'sp009773975'))
 if(!s)throw Error()
 const d=await genomicGet('strains',s.id)
 if(serial!==routeSerial)return
 const names=d.ids,n=names.length
 target.innerHTML=card('Species','<div class="links"><select aria-label="Species" id="strainSpecies">'+all.map(a=>'<option value="'+esc(a.id)+'" '+(a===s?'selected':'')+'>'+esc(a.name)+' · '+a.genomes+'</option>').join('')+'</select>'+profileLink(s)+'</div>')+
 (n===1?card('Single representative',entryLink(names[0])+' · No within-species pairs or branching tree.') :
 grid(card('Average nucleotide identity','<canvas id="aniMap" aria-label="Pairwise ANI heatmap"></canvas><div class="links"><span id="aniMin"></span><span class="aniScale"></span>100%</div><p>Both axes follow the genome selector order. Move over a cell to inspect it, or click to select a pair.</p>'),
 card('Inspect a genome pair','<div class="filters">'+['A','B'].map(x=>'<label>Genome '+x+'<select id="ani'+x+'">'+options(names)+'</select></label>').join('')+'</div><div id="aniPair"></div><p id="aniHover" aria-live="polite"></p><button id="aniExport">Matrix TSV ↓</button><p>'+Object.entries(d.methods).map(([m,k])=>fmt(k)+' '+m+' pairs').join(' · ')+' · archived ANI rounded to 0.01%. Reciprocal dRep values are averaged. Diagonal set to 100%.</p>'))+
 card(d.clustering?'ANI similarity dendrogram':s.id==='sp009773975'?'Neighbour-joining strain tree':'Strain phylogeny',
 '<p>'+(d.clustering?'Average linkage on 1 − ANI fraction. No sequence phylogeny is available for these representatives.':s.id==='sp009773975'?'Archived midpoint-rooted neighbour-joining tree from skani distances. Only catalogue tips are shown.':'Archived unrooted FastTree restricted to the matching representatives. Branch lengths are in substitutions per site. The display root has no ancestral interpretation.'+(d.missing.length?' Unmatched: '+d.missing.map(entryLink).join(', '):''))+'</p><div class="links"><button id="exportTree">Newick ↓</button><button id="jumpTip">Locate genome A</button><span id="treeNote"></span></div><div class="scroll" id="strainTree"></div>'))
 $('strainSpecies').onchange=e=>location.hash='strains/'+uri(e.target.value)
 if(n===1)return
 const bytes=atob(d.ani),values=new Uint16Array(bytes.length/2)
 let min=10000
 for(let i=0;i<values.length;i++){values[i]=bytes.charCodeAt(i*2)+256*bytes.charCodeAt(i*2+1);min=Math.min(min,values[i])}
 function at(i,j){if(i<j)return at(j,i);return i===j?10000:values[i*(i-1)/2+j]}
 const value=(i,j)=>(at(i,j)/100).toFixed(2)
 const canvas=$('aniMap'),ctx=canvas.getContext('2d')
 canvas.width=canvas.height=n
 const pixels=ctx.createImageData(n,n)
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
  const z=4*(i*n+j),t=(10000-at(i,j))/Math.max(1,10000-min)
  pixels.data[z]=10+217*t;pixels.data[z+1]=67+179*t;pixels.data[z+2]=139+116*t;pixels.data[z+3]=255
 }
 ctx.putImageData(pixels,0,0)
 $('aniMin').textContent=(min/100).toFixed(2)+'%'
 const a=$('aniA'),b=$('aniB')
 b.selectedIndex=1
 function pair(){
  $('aniPair').innerHTML='<h2>'+value(a.selectedIndex,b.selectedIndex)+'% ANI</h2>'+strip(...[a,b].map(x=>genomeLink({genome:x.value})),...(a.value===b.value?[]:[routeLink('synteny/'+uri(a.value)+','+uri(b.value),'Compare gene order')]))
 }
 a.onchange=b.onchange=pair;pair()
 canvas.onmousemove=canvas.onclick=e=>{
  const rect=canvas.getBoundingClientRect(),cell=v=>Math.max(0,Math.min(n-1,Math.floor(v*n)))
  const i=cell((e.clientY-rect.top)/rect.height),j=cell((e.clientX-rect.left)/rect.width)
  $('aniHover').textContent=names[i]+' × '+names[j]+' · '+value(i,j)+'%'
  if(e.type==='click'){a.selectedIndex=i;b.selectedIndex=j;pair()}
 }
 $('aniExport').onclick=()=>save(new Blob(['genome\t'+names.join('\t')+'\n',...names.map((id,i)=>id+'\t'+names.map((_,j)=>value(i,j)).join('\t')+'\n')]),s.id+'-ANI.tsv')
 const root=d.tree||d.clustering
 let row=0,max=0,lines=[],tips=[]
 function place(node,dist){
  node.x=dist+(node.length||0);max=Math.max(node.x,max)
  if(node.id){node.y=20+21*row++;tips.push(node);return}
  const kids=node.children
  for(const k of kids){place(k,node.x);lines.push([node.x,k.y,k.x,k.y])}
  const first=kids[0].y,last=kids[kids.length-1].y
  node.y=(first+last)/2;lines.push([node.x,first,node.x,last])
 }
 place(root,0)
 const x=v=>15+v*555/(max||1)
 $('strainTree').innerHTML='<svg width="1050" height="'+(row*21+35)+'"><path stroke="#417ba6" fill="none" d="'+lines.map(([u,v,w,y])=>'M'+x(u)+' '+v+'L'+x(w)+' '+y).join('')+'"/>'+tips.map(t=>'<a href="#genome/'+uri(t.id)+'"><text x="'+(x(t.x)+6)+'" y="'+(t.y+4)+'" fill="#12558b" font-size="13">'+esc(t.id)+'</text></a>').join('')+'</svg>'
 $('treeNote').textContent=row+' tips · maximum displayed path '+max.toPrecision(4)
 $('jumpTip').onclick=()=>{const node=tips.find(t=>t.id===a.value);if(node)$('strainTree').scrollTop=node.y-25;$('treeNote').textContent=node?'Located '+node.id:'No matched tip'}
 function nw(n){return (n.id?"'"+n.id.replaceAll("'","''")+"'":'('+n.children.map(nw).join(',')+')')+':'+(n.length||0)}
 $('exportTree').onclick=()=>save(new Blob([nw(root)+';\n']),s.id+(d.clustering?'-ANI-clustering':'-strains')+'.nwk')
}
// Display categories summarize the archived family labels, not individual functional calls.
const genePalette=[
 ['Sulfur metabolism','#235dca',/\b(sulfate|sulfite|sulphate|sulphite|sulfide|sulfur|thiosulfate|dsr[ab]|apr[ab])\b/i],
 ['Motility','#8451bb',/\b(flagell\w*|chemotaxis|fl[gi][a-z])\b/i,'N'],
 ['Transport','#cf6927',/transport|permease|efflux/i],
 ['Translation','#bd9011',/ribosomal|translation/i,'J'],
 ['Carbohydrates','#0597af',/glycosid|carbohydrate|glycoly/i,'G'],
 ['Energy','#168464',/respiratory|cytochrome|ATP synthase/i,'C'],
 ['Other annotated','#557495'],['Uncharacterized','#aab8c9']
]
function geneClass(g){
 if(/hypothetical|uncharacterized|unknown function/i.test(g.description)||(!g.name&&!g.description&&(!g.cog||g.cog==='S')))return 7
 const i=genePalette.findIndex(([, ,re,cog])=>re&&(re.test(g.name+' '+g.description)||cog&&cog===g.cog))
 return i<0?6:i
}
// Only individual queries or coordinate matches, never shared family labels.
const koEvidence={
 added:'eggNOG · exact protein ID',
 position:'Archived eggNOG · exact CDS coordinates',
 renamed:'Archived eggNOG · renamed contig, exact CDS coordinates',
 inferred:'Inferred contig match · exact CDS coordinates',
 mag_vs_human:'eggNOG · exact representative protein (human panel)',
 mag_vs_other_hosts:'eggNOG · exact representative protein (other hosts)',
 mag_vs_mouse_mags:'eggNOG · exact representative protein (mouse MAGs)',
 sp009773975_mag:'eggNOG · exact representative protein (sp009773975)'
}
function koLinks(g){
 if(!g.ko)return '—'
 const links=g.ko.split(',').map(k=>'<a href="https://www.kegg.jp/entry/'+uri(k)+'" target="_blank" rel="noopener noreferrer" title="'+esc(koEvidence[g.koSource])+'">'+esc(k)+'</a>').join(' · ')
 return links+(g.koSource==='inferred'?' (inferred)':'')
}
function makeTrack(d){
 const order=Object.keys(d.lengths).sort((a,b)=>d.lengths[b]-d.lengths[a])
 const genes=[],offset=new Map(),buckets=new Map(),counts=genePalette.map(()=>0)
 let length=0
 for(const c of order){
  offset.set(c,length)
  length+=d.lengths[c]
  const local=[]
  for(const [a,b,strand,num,f] of d.contigs[c]||[]){
   const [ko,koSource]=d.kegg?.[c+'_'+num]||[]
   const [name,cog,description]=(d.labels[f]||[]).map(x=>x==='-'?'':x)
   const gene={a,b,c,strand,num,f,name:name||'',cog,description:description||'',ko,koSource,mid:(a+b)/2,protein:c+'_'+num,index:genes.length}
   gene.type=geneClass(gene)
   gene.search=[gene.name,gene.description,gene.protein,f,cog,ko].join(' ').toLowerCase()
   counts[gene.type]++
   local.push(gene)
   genes.push(gene)
  }
  buckets.set(c,local)
 }
 return {d,record:records.find(r=>r.genome===d.genome),order,length,genes,counts,offset,buckets,c:order[0],pos:1,flip:false,page:0,selected:null,query:''}
}
function koSummary(t){
 const hits=t.genes.filter(g=>g.ko)
 const inferred=hits.filter(g=>g.koSource==='inferred').length
 const partial=hits.length&&!hits.some(g=>['added','position','renamed','inferred'].includes(g.koSource))
 return fmt(hits.length)+' of '+fmt(t.genes.length)+' CDS linked to KEGG'+(inferred?' · '+fmt(inferred)+' inferred contig matches':partial?' · representative proteins only':'')
}
function geneWindow(t,span){
 const length=t.d.lengths[t.c],width=Math.min(length,span)
 const start=Math.max(1,Math.min(length-width+1,Math.round(t.pos-(width-1)/2)))
 return {length,width,start,end:start+width-1}
}
function geneArc(r,a,b,color,width){
 const point=n=>[r*Math.sin(n),-r*Math.cos(n)].map(x=>x.toFixed(3)).join(' ')
 return '<path fill="none" stroke="'+color+'" stroke-width="'+width+'" d="M'+point(a)+'A'+r+' '+r+' 0 '+(b-a>Math.PI?1:0)+' 1 '+point(b)+'"/>'
}
function assemblyDial(t){
 const unit=(Math.PI*2-.04)/t.length
 let paths=''
 for(const [i,c] of t.order.entries()){
  const start=t.offset.get(c)*unit,end=start+t.d.lengths[c]*unit
  paths+='<g data-contig="'+i+'"><title>'+esc(c)+' · '+fmt(t.d.lengths[c])+' bp</title>'+geneArc(107,start,end-Math.min(.006,(end-start)*.08),i%2?'#7eaddf':'#214f8a',9)+'</g>'
 }
 for(const g of t.genes){
  const base=t.offset.get(g.c)
  paths+=geneArc(g.strand===1?94:83,unit*(base+g.a-1),unit*(base+g.b),genePalette[g.type][1],9)
 }
 return '<svg viewBox="-125 -125 250 250" role="img" aria-label="Contigs ordered by length with forward and reverse coding sequences">'+paths+
 '<g text-anchor="middle" fill="#173c68"><text y="-17" font-size="20" font-weight="600">'+(t.length/1e6).toFixed(2)+' Mb</text><text y="0" font-size="11">'+fmt(t.order.length)+' contig'+(t.order.length===1?'':'s')+'</text><text class="dialContig" y="22" font-size="10" font-weight="600"></text><text class="dialRange" y="36" font-size="9"></text></g><g class="dialMarker" pointer-events="none"></g></svg>'
}
// Sequence files are read in this tab only.
async function archiveSequences(t){
 const file=await new Promise((resolve,reject)=>{
  const input=document.createElement('input')
  input.type='file'
  input.accept='.fa,.fna,.fasta,.gz'
  input.onchange=()=>resolve(input.files[0])
  input.oncancel=()=>reject(Error())
  input.click()
 })
 const text=file.name.endsWith('.gz')?await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).text():await file.text(),seq=new Map()
 for(const block of text.split(/^>/m).slice(1)){
  const n=block.indexOf('\n'),id=block.slice(0,n).split(/\s/)[0]
  seq.set(id,block.slice(n+1).replace(/\s/g,'').toUpperCase())
 }
 if(!t.order.every(c=>seq.get(c)?.length===t.d.lengths[c]))throw Error()
 return seq
}
function gcTracks(seq,start,end,x,y,w){
 const step=Math.max(1,Math.ceil((end-start+1)/160))
 const gc=[],skew=[]
 for(let a=start;a<=end;a+=step){
  const b=Math.min(a+step-1,end),s=seq.slice(a-1,b)
  const n=s.replace(/[^ACGT]/g,'').length,g=s.split('G').length-1,c=s.split('C').length-1
  const px=x((a+b)/2)
  if(n)gc.push(px+','+(y-32*(g+c)/n))
  if(g+c)skew.push(px+','+(y+33-16*(g-c)/(g+c)))
 }
 return '<path stroke="#cbd9e9" d="M45 '+(y-16)+'h'+(w-90)+' M45 '+(y+33)+'h'+(w-90)+'"/><g font-size="11"><text x="3" y="'+(y-12)+'">GC</text><text x="3" y="'+(y+37)+'">Skew</text><text x="'+(w-38)+'" y="'+(y-12)+'">50%</text><text x="'+(w-38)+'" y="'+(y+37)+'">0</text></g>'+
 '<polyline points="'+gc.join(' ')+'" stroke="#1765af" stroke-width="1.6" fill="none"/><polyline points="'+skew.join(' ')+'" stroke="#00877b" stroke-width="1.6" fill="none"/>'
}
async function saveRegion(svg,format,name){
 const copy=svg.cloneNode(true)
 copy.setAttribute('xmlns','http://www.w3.org/2000/svg')
 copy.setAttribute('width',svg.viewBox.baseVal.width)
 copy.setAttribute('height',svg.viewBox.baseVal.height)
 const blob=new Blob([copy.outerHTML],{type:'image/svg+xml'})
 if(format==='svg')return save(blob,name+'.svg')
 const img=new Image(),canvas=document.createElement('canvas')
 img.src=URL.createObjectURL(blob)
 try{
  await img.decode()
  canvas.width=3000;canvas.height=Math.round(3000*img.height/img.width)
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(img,0,0,canvas.width,canvas.height)
  const png=await new Promise(resolve=>canvas.toBlob(resolve))
  if(!png)throw Error()
  save(png,name+'.png')
 }finally{URL.revokeObjectURL(img.src)}
}
async function browseGenes(target,id,compare,serial){
 const names=(id.split('?')[0]||'MS027.assembly').split(',')
 const first=records.find(g=>g.genome===names[0])
 if(!first)throw Error()
 if(compare&&!names[1])names[1]=records.find(g=>g.species_id===first.species_id&&g!==first)?.genome||records.find(g=>g!==first).genome
 if(!compare)names.length=1
 if(names.length>2||new Set(names).size!==names.length)throw Error()
 const data=await Promise.all(names.map(n=>genomicGet('locus',n)))
 if(serial!==routeSerial)return
 const tracks=data.map(makeTrack),same=!compare||data[0].panel===data[1].panel
 function unique(t){
  const map=new Map()
  for(const g of t.genes)if(g.f)map.set(g.f,map.has(g.f)?null:g)
  return map
 }
 const [left,right]=tracks.map(unique)
 const pairs=compare&&same?[...left.values()].filter(g=>g&&right.get(g.f)).map(g=>[g,right.get(g.f)]):[]
 pairs.sort((a,b)=>Math.min(...b.map((g,i)=>tracks[i].d.lengths[g.c]))-Math.min(...a.map((g,i)=>tracks[i].d.lengths[g.c])))
 const label=g=>(g.name||'Family '+(g.f||'—'))+' · '+g.protein+(g.ko?' · '+g.ko:'')+' · '+g.a+'–'+g.b
 const state=new URLSearchParams(location.hash.split('?')[1])
 const spans=[1000,2000,5000,10000,20000,50000,100000]
 const span=()=>Number($('span').value)
 const genomesFor=s=>records.filter(g=>g.species_id===s)
 const overview=(t,i)=>{
  const r=t.record
  const stats=[['CDS',fmt(t.genes.length)],['GC',fmt(r.gc)+'%'],['Complete',fmt(r.completeness)+'%'],['Contamination',fmt(r.contamination)+'%']]
  return `<section class="gxProfile">
   <div class="gxMeta">${compare?'<b class="gxBadge">'+(i?'B':'A')+'</b>':''}
    <div><strong>${profileLink({id:r.species_id,name:r.species_label})}</strong> · ${genomeLink(r)}
    <small>${esc(r.host)} · ${esc(r.genome_type)}</small></div>
   </div>
   <div class="gxOverview">
    <div class="gxData">
     <div class="gxStats">${stats.map(([k,v])=>'<span>'+k+'<b>'+v+'</b></span>').join('')}</div>
     <div class="gxCounts">${genePalette.map(([k,color],j)=>{
      const count=t.counts[j],percent=100*count/Math.max(t.genes.length,1)
      return `<div class="gxCategory"><span><i style="background:${color}"></i>${k}</span>
       <div aria-hidden="true"><div style="width:${percent}%;background:${color}"></div></div>
       <b>${fmt(count)}</b><span>${percent>0&&percent<.1?'&lt;0.1':percent.toFixed(1)}%</span></div>`
     }).join('')}</div>
     <div class="gxKEGG">${koSummary(t)}</div>
    </div>
   </div>
  </section>`
 }
 const selectors=(t,i)=>{
  const r=t.record
  return `<section class="gxAssembly">
   <details class="gxSettings" id="settings${i}">
    <summary><b class="gxBadge">${i?'B':'A'}</b><span><strong>${esc(r.species_label)}</strong><small title="${esc(r.genome)}">${esc(r.genome)}</small></span><span class="gxChange">Change</span></summary>
      <div class="filters gxPick">
   <label>Species ${compare?i?'B':'A':''}<input type="search" list="speciesChoices" id="spec${i}" value="${esc(r.species_label)}"></label>
   <label>Genome<input type="search" id="choose${i}" list="genomeOptions${i}" value="${esc(r.genome)}"></label>
   <datalist id="genomeOptions${i}">${options(genomesFor(r.species_id).map(g=>g.genome))}</datalist></div>
   <div class="filters gxMove">
    <label>Contig<input id="ct${i}" type="search" list="cts${i}" value="${esc(t.c)}"></label>
    <datalist id="cts${i}">${t.order.map(c=>'<option value="'+esc(c)+'">'+fmt(t.d.lengths[c])+' bp</option>').join('')}</datalist>
    <label>Centre (bp)<input id="pos${i}" type="number" min="1"></label>
</div>
    <div class="gxHead"><small>Coordinates in base pairs</small><button id="done${i}">Done</button></div>
   </details>
   <div class="filters gxFind"><label><input aria-label="Find gene ${i?"B":"A"}" type="search" id="geneQ${i}" placeholder="Find gene, protein, family or KO…"></label>
   <label class="gxMatches" hidden><span id="nHits${i}">Matches</span><select id="hits${i}"></select></label><button id="go${i}" class="primary">Go</button></div>
  </section>`
 }
 const navigatorRow=i=>`<div class="gxNavigate">
  <b class="gxBadge">${i?'B':'A'}</b>
  <button class="gxLocation" id="loc${i}" title="Change contig or position"></button>
  <button id="back${i}" aria-label="Previous region on track ${i?'B':'A'}">‹</button>
  <div class="gxRail" id="rail${i}" role="slider" tabindex="0" aria-label="Position on contig ${i?'B':'A'}"><span></span></div>
  <button id="next${i}" aria-label="Next region on track ${i?'B':'A'}">›</button>
  <button id="flip${i}">Reverse</button>
 </div>`
 target.innerHTML=`<section class="panel gx" id="gxExplorer">
  <div class="gxHead"><div class="gxTabs"><a id="singleMode" aria-current="${!compare}">Single genome</a><a id="pairMode" aria-current="${compare}">Compare genomes</a></div>
   <button id="shareRegion">Copy link</button><button id="gxFull">Full screen</button></div>
  <datalist id="speciesChoices">${options(all.map(s=>s.name))}</datalist>
  <div class="gxWorkspace ${compare?'dual':''}">
   <div class="gxMaps">
    ${compare?'<div class="gxSwitch"><button data-map="0" aria-pressed="true">Map A</button><button data-map="1" aria-pressed="false">Map B</button></div>':''}
    ${tracks.map((t,i)=>`<div class="gxDial" id="dial${i}" data-visible="${i===0}">
     ${compare?'<b class="gxBadge">'+(i?'B':'A')+'</b>':''}
     ${assemblyDial(t)}
    </div>`).join('')}
   </div>
   <div class="gxLinear">
   ${selectors(tracks[0],0)}
  <div class="gxTools"><button id="zoomOut" aria-label="Zoom out">−</button><select id="span" aria-label="Window">${spans.map(v=>'<option value="'+v+'">'+v/1000+' kb</option>').join('')}</select><button id="zoomIn" aria-label="Zoom in">+</button>
   <select id="paint" aria-label="Colour genes by"><option value="function">Function</option><option value="strand">Strand</option></select>
   ${compare?'':'<button id="showGC">GC &amp; skew · Open FASTA</button>'}
   ${compare?'<label class="gxLock"><input id="gxLinked" type="checkbox" checked> Pan together</label>':''}
   <div class="gxSpacer"></div><button id="gxReset">Reset view</button>
  </div>
  <div class="gxStage">
   ${navigatorRow(0)}
   <div id="trackPlot" tabindex="0" aria-label="Gene tracks. Use arrow keys to pan and plus or minus to zoom."></div>
   ${compare?navigatorRow(1):''}
  </div>
   ${compare?selectors(tracks[1],1):''}
  ${compare?'<div class="filters gxAnchor">'+(pairs.length?'<label><select aria-label="Shared single-copy family" id="anchor">'+pairs.map(([g],i)=>'<option value="'+i+'">'+esc(label(g))+'</option>').join('')+'</select></label><button id="recenter">Recenter</button>':'')+'<span>'+(same?fmt(pairs.length)+' shared single-copy families':'Different family panels. Tracks are independent.')+'</span></div>':''}
   </div>
  </div>
  <div class="gxKey" id="trackHelp">Drag or swipe sideways to pan · Shift + scroll to move · Select ${compare?'a ribbon to align a pair or ':''}a gene for details</div>
  <p class="gxMapKey">Select a ring to jump to a region. The orange arc follows the displayed window. The red mark shows the selected gene.</p>
  <div id="gxLegend"></div>
  <div id="gxStatus" role="status"></div>
  <div id="geneInfo" aria-live="polite"></div>
  <section class="gxSummary" aria-labelledby="gxSummaryTitle">
   <h2 id="gxSummaryTitle">Assembly overview &amp; functional composition</h2>
   <div class="gxAssemblies ${compare?'paired':''}">${tracks.map(overview).join('')}</div>
   <p class="gxKey">The outer ring shows contigs ordered by length, separated by gaps. The inner rings show forward and reverse coding sequences. Circular layout does not imply a closed chromosome.</p>
  </section>
  <div class="gxTools gxExport"><strong>Export figure</strong>
   <div class="gxSpacer"></div><select id="gxFigure" aria-label="Figure to download"><option value="plot">Gene track</option><option value="dial0">Overview${compare?' A':''}</option>${compare?'<option value="dial1">Overview B</option>':''}</select><button id="regionSVG">SVG ↓</button><button id="regionPNG">PNG ↓</button></div>
  <div class="gxCatalogue">${tracks.map((t,i)=>'<div class="gxList"><div class="gxHead"><strong>Gene catalogue'+(compare?' · '+esc(t.d.genome):'')+'</strong><input type="search" aria-label="Filter gene catalogue" placeholder="Filter genes" id="listQuery'+i+'"><button id="genesTSV'+i+'">CDS TSV ↓</button></div><div class="gxTable" id="geneRows'+i+'"></div><div class="gxHead"><button id="prevGenes'+i+'">← Previous</button><span id="geneCount'+i+'"></span><button id="nextGenes'+i+'">Next →</button></div></div>').join('')}</div>
 </section>`+card('Reading the tracks','<p>Coordinates are 1-based and inclusive, from archived CheckM2 Prodigal calls. Names, COG codes and products describe eggNOG family representatives. Functional colours are broad inferences from those labels. The ring and composition counts cover the whole assembly. Choose a colour to emphasize a category on the linear track.</p><p>KEGG Orthology (KO) identifiers come from existing eggNOG predictions. Only the actual query protein receives a representative annotation. Older Prokka entries are linked by unique position and contig length within the genome. Renamed contigs retain a matching name segment. Inferred contigs require a unique length and several matching CDS intervals. The legacy tables lack strand information. A blank KO means no unambiguous match was recovered. It does not establish biological absence.</p><p>Use Find gene to filter the catalogue and TSV across contigs. The ruler follows the current orientation. Shared family order alone cannot establish orthology or base-level alignment. Contig ends may truncate neighbourhoods.</p>')
 $('span').value=spans.includes(+state.get('w'))?state.get('w'):'20000'
 let category=null,active=0,showGC=false
 const status=msg=>{if(serial===routeSerial)$('gxStatus').textContent=msg}
 function regionLink(pair,only=0){
  const view=pair?tracks:[tracks[only]],params=new URLSearchParams({w:span(),a:pair?active:0})
  view.forEach((t,i)=>{
   params.set('c'+i,t.c);params.set('p'+i,t.pos)
   if(t.flip)params.set('r'+i,'1')
   if(t.selected)params.set('g'+i,t.selected.protein)
  })
  if(pair&&compare&&!$('gxLinked').checked)params.set('independent','1')
  if(pair&&!compare&&tracks[0].selected)params.set('align','1')
  return '#'+(pair?'synteny/':'locus/')+view.map(t=>uri(t.d.genome)).join(',')+'?'+params
 }
 function focus(pair){
  if(!pair)return
  tracks.forEach((t,i)=>{t.c=pair[i].c;t.pos=Math.round(pair[i].mid);t.flip=i===1&&pair[0].strand!==pair[1].strand;t.selected=pair[i]})
  // Keep the two anchors in the same screen column even near a contig end.
  // If their allowed intervals do not intersect, retain the closest valid centres.
  const limits=tracks.map((t,i)=>{
   const {length,width}=geneWindow(t,span())
   const lo=Math.floor((width+1)/2),hi=length-Math.floor(width/2)
   return [lo,hi].map(p=>(pair[i].mid-p)*(t.flip?-1:1)).sort((a,b)=>a-b)
  })
  const low=Math.max(limits[0][0],limits[1][0]),high=Math.min(limits[0][1],limits[1][1])
  if(low<=high){
   const shift=Math.max(low,Math.min(0,high))
   tracks.forEach((t,i)=>{t.pos=Math.round(pair[i].mid-shift*(t.flip?-1:1))})
  }
  $('anchor').value=pairs.indexOf(pair)
  draw()
 }
 function details(){
  const t=tracks[active],g=t.selected
  if(!g){$('geneInfo').textContent='Select a coding sequence to inspect its annotation.';return}
  const bp=g.b-g.a+1
  const dna=t.seq?.get(g.c)?.slice(g.a-1,g.b)
  const stop=dna&&(g.strand===1?/TAA$|TAG$|TGA$/.test(dna):/^(TTA|CTA|TCA)/.test(dna))
  const pair=pairs.find(p=>p[active]===g)
  $('geneInfo').innerHTML=`<div class="gxHead"><strong>${esc(g.name||'Unnamed CDS')} · ${esc(g.protein)}</strong>
   ${pair?'<button id="alignGene">Align this family</button>':compare?'<a href="'+esc(regionLink(false,active))+'">Single track →</a>':'<a href="'+esc(regionLink(true))+'">Compare this region →</a>'}</div>
   <p class="gxKO"><strong>KEGG Orthology</strong> ${g.ko?koLinks(g)+' · '+esc(koEvidence[g.koSource]):'No matched KO in the archive'}</p>
   <p>${esc(g.description||'No family description available')}</p>
   <div class="gxDetails">${[['Genome',t.d.genome],['Contig',g.c],['Coordinates',fmt(g.a)+'–'+fmt(g.b)+' bp'],['Strand',g.strand===1?'+ Forward':'− Reverse'],['Length',fmt(bp)+' bp · '+(dna?'':'≈')+fmt(Math.floor(bp/3)-(stop?1:0))+' aa'],['Family',g.f||'Unassigned'],['COG',g.cog||'—'],['Panel',t.d.panel],['Source','Prodigal · eggNOG family']].map(([k,v])=>'<span>'+k+'<b>'+esc(v)+'</b></span>').join('')}</div>
   <small>Protein length is estimated from the CDS span. A detected terminal stop is excluded when sequence is loaded.</small>`
  if($('alignGene'))$('alignGene').onclick=()=>focus(pair)
 }
 function selectGene(i,g,centre=true){
  if(!g)return
  active=i;showMap(i)
  const t=tracks[i]
  t.selected=g;t.c=g.c
  if(centre)t.pos=Math.round(g.mid)
  if(category!==null&&category!==g.type)category=null
  draw()
 }
 function legend(){
  const strand=$('paint').value==='strand'
  $('gxLegend').innerHTML=strand?'<span><i style="background:#2269b0"></i>Forward</span><span><i style="background:#008881"></i>Reverse</span>':
    genePalette.map(([name,color],j)=>'<button data-category="'+j+'" aria-pressed="'+(category===j)+'"><i style="background:'+color+'"></i>'+name+'</button>').join('')
 }
 function showMap(i){
  if(!compare)return
  tracks.forEach((_,j)=>$('dial'+j).dataset.visible=String(i===j))
  target.querySelectorAll('[data-map]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.map===i)))
 }
 target.querySelectorAll('[data-map]').forEach(b=>b.onclick=()=>showMap(+b.dataset.map))
 const plot=$('trackPlot'),help=$('trackHelp').textContent
 const pairIndex=new Map()
 pairs.forEach((pair,j)=>pair.forEach(g=>pairIndex.set(g,j)))
 const plotWidth=()=>Math.max(300,Math.min(1150,plot.clientWidth))
 function draw(moving=false){
  const w=plotWidth(),mobile=w<620,padding=mobile&&!showGC?26:45
  const extent=w-2*padding
  const arrows=[],axes=[],visible=[],ribbons=[]
  for(const [i,t] of tracks.entries()){
   const {length,start,end,width}=geneWindow(t,span())
   t.pos=Math.floor((start+end)/2)
   $('ct'+i).value=t.c;$('pos'+i).max=length;$('pos'+i).value=t.pos
   $('flip'+i).textContent=t.flip?'Forward':'Reverse'
   $('flip'+i).setAttribute('aria-label',(t.flip?'Show forward strand on ':'Reverse orientation of ')+t.d.genome)
   const rail=$('rail'+i),thumb=rail.firstElementChild
   const percent=Math.min(100,Math.max(width/length*100,100*20/Math.max(rail.clientWidth,20)))
   const progress=(start-1)/Math.max(1,length-width)
   thumb.style.width=percent+'%'
   thumb.style.left=(t.flip?1-progress:progress)*(100-percent)+'%'
   rail.setAttribute('aria-valuemin',Math.floor((width+1)/2))
   rail.setAttribute('aria-valuemax',length-Math.floor(width/2))
   rail.setAttribute('aria-valuenow',t.pos)
   rail.setAttribute('aria-valuetext',fmt(t.pos)+' of '+fmt(length)+' bp')
   rail.title=fmt(start)+'–'+fmt(end)+' of '+fmt(length)+' bp'
   $('loc'+i).textContent=t.c.length>5?t.c:'Contig · '+t.c
   $('loc'+i).title=t.c+' · '+fmt(length)+' bp · Change position'
   for(const dir of [-1,1])$((dir<0?'back':'next')+i).disabled=(dir<0)!==t.flip?start===1:end===length
   const unit=(Math.PI*2-.04)/t.length,offset=t.offset.get(t.c)
   const mark=t.selected,dial=$('dial'+i)
   const centre=unit*(offset+(start-1+end)/2),arc=Math.max(.014,unit*width/2)
   dial.querySelector('.dialContig').textContent=t.c.length>19?t.c.slice(0,8)+'…'+t.c.slice(-9):t.c
   dial.querySelector('.dialRange').textContent=fmt(start)+'–'+fmt(end)+' bp'
   dial.querySelector('.dialMarker').innerHTML=geneArc(117,centre-arc,centre+arc,'#e5892a',6)+
    (mark?geneArc(74,unit*(t.offset.get(mark.c)+mark.mid)-.017,unit*(t.offset.get(mark.c)+mark.mid)+.017,'#ab3260',11):'')
   // Keep rulers outside the ribbon space. Both genomes use the same bp scale.
   const y=i?210:104,side=i?1:-1,axis=y+side*45,caption=y+side*84
   const scale=extent/(compare?span():width),origin=(w-width*scale)/2
   const x=p=>origin+(t.flip?end+1-p:p-start)*scale
   const title=(compare?(i?'B':'A')+' · ':'')+t.d.genome+' · '+t.c
   const range=fmt(start)+'–'+fmt(end)+' bp'+(t.flip?' ←':'')
   const limit=Math.max(0,Math.floor((w-36-range.length*7.5)/7.5))
   const text=title.length>limit?title.slice(0,Math.max(0,limit-1))+'…':title
   axes.push(`<text x="14" y="${caption+4}" font-weight="600">${esc(limit<9?(i?'B':'A'):text)}</text><text x="${w-14}" text-anchor="end" y="${caption+4}">${range}</text><path d="M${origin} ${axis}h${width*scale} M${origin} ${y}h${width*scale}" stroke="#b6cde1"/>`)
   const interval=80/scale,base=10**Math.floor(Math.log10(interval))
   const tick=base*[1,2,5,10].find(n=>n*base>=interval)
   for(let p=Math.ceil(start/tick)*tick;p<=end;p+=tick){
    axes.push(`<path stroke="#8eabc8" d="M${x(p)} ${axis-4}v8"/><text font-size="11" fill="#526d89" text-anchor="middle" x="${x(p)}" y="${axis+side*14+4}">${fmt(p)}</text>`)
   }
   const pos=new Map()
   visible.push(pos)
   let last=0
   const genes=t.buckets.get(t.c).filter(g=>g.a<=end&&g.b>=start).sort((g,h)=>x(g.mid)-x(h.mid))
   for(const g of genes){
    let a=x(Math.max(g.a,start)),b=x(Math.min(g.b,end)+1)
    if(g.strand<0)[a,b]=[b,a]
    pos.set(g,[a,b])
    const neck=b-Math.sign(b-a)*Math.min(Math.abs(b-a)*.45,8),mid=(a+b)/2
    const chosen=t.selected===g,match=!!t.query&&g.search.includes(t.query)
    const color=$('paint').value==='strand'?(g.strand===1?'#2269b0':'#008881'):genePalette[g.type][1]
    const dim=category!==null&&category!==g.type&&!chosen&&!match
    const name=g.name&&mid-g.name.length*3.8>last&&mid+g.name.length*3.5<w-5
    if(name)last=mid+g.name.length*3.8+7
    arrows.push(`<g role="button" aria-label="${esc(label(g))}" tabindex="0" data-track="${i}" data-index="${g.index}" data-pair="${pairIndex.get(g)??''}" opacity="${dim?.2:1}">
     <title>${esc(label(g))} · ${esc(g.description)}</title>
     <path d="M${a} ${y-10}H${neck}V${y-16}L${b} ${y}L${neck} ${y+16}V${y+10}H${a}Z" stroke="${chosen?'#102e59':match?'#d54e19':'white'}" stroke-width="${chosen||match?2.5:1}" fill="${color}"/>
     ${name?'<text x="'+mid+'" y="'+(y+side*24+4)+'" text-anchor="middle" font-weight="'+(chosen?700:500)+'">'+esc(g.name)+'</text>':''}
     ${chosen||match?'<path d="M'+a+' '+(y-side*20)+'H'+b+'" stroke="'+(chosen?'#102e59':'#d54e19')+'" stroke-width="3"/>':''}</g>`)
   }
   if(showGC)axes.push(gcTracks(t.seq.get(t.c),start,end,x,y+67,w))
  }
  for(const [g,top] of visible[0]){
   const j=pairIndex.get(g)
   if(j===undefined)continue
   const h=pairs[j][1],bottom=visible[1].get(h)
   if(!bottom)continue
   const [a,b]=top,[c,d]=bottom
   const current=g===tracks[0].selected||h===tracks[1].selected
   const inverted=(b-a)*(d-c)<0
   const hint=(g.name||'Family '+g.f)+' · '+g.protein+' ↔ '+h.protein
   ribbons.push(`<path data-ribbon="${j}" data-pair="${j}" role="button" tabindex="0" aria-label="Align ${esc(hint)}" fill="${inverted?'#bc78ac':current?'#257bc0':'#75aad5'}" opacity="${current?.56:.27}" d="M${a} 115 C${a} 157 ${c} 157 ${c} 199 H${d} C${d} 157 ${b} 157 ${b} 115 Z"><title>${esc(hint)} · Select to align</title></path>`)
  }
  const height=compare?314:showGC?236:142
  plot.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${height}" width="100%" font-family="Arial,sans-serif" font-size="13" fill="#173b63" aria-label="Gene neighbourhood"><rect width="100%" height="100%" fill="#f8fbff"/>${ribbons.join('')}${axes.join('')}${arrows.join('')}</svg>`+(compare&&same?'<small>'+ribbons.length+' shared single-copy families in view · Blue links follow the same direction · Purple links reverse direction</small>':'')
  syncLinks()
  if(moving)return
  $('trackHelp').textContent=help
  $('zoomIn').disabled=span()===spans[0];$('zoomOut').disabled=span()===spans.at(-1)
  legend();details()
 }
 function catalogue(t,i){
  const start=t.page*12,rows=t.filtered.slice(start,start+12)
  $('geneRows'+i).innerHTML=table(['Gene','Protein ID','KEGG KO','Contig','Start','End','Strand','Family','COG','Product'],rows.map(g=>[
   '<button class="plain" data-gene="'+g.index+'"><i style="background:'+genePalette[g.type][1]+'"></i>'+esc(g.name||'View CDS')+'</button>',esc(g.protein),koLinks(g),esc(g.c),fmt(g.a),fmt(g.b),g.strand===1?'+':'−',esc(g.f||'—'),esc(g.cog||'—'),esc(g.description||'—')]))
  $('geneCount'+i).textContent=rows.length?(start+1)+'–'+(start+rows.length)+' of '+fmt(t.filtered.length):'No matching genes'
  $('prevGenes'+i).disabled=!start;$('nextGenes'+i).disabled=start+12>=t.filtered.length
  $('genesTSV'+i).disabled=!rows.length
 }
 function changeGenome(i,g){
  if(g.genome===names[i])return
  const next=names.slice()
  next[i]=g.genome
  if(compare&&next[0]===next[1])next[1-i]=names[i]
  const region=compare&&i===1&&next[0]===names[0]?regionLink(true).split('?')[1]:''
  const params=new URLSearchParams(region)
  for(const key of ['c1','p1','g1','r1'])params.delete(key)
  if(region&&tracks[0].selected)params.set('align','1')
  location.hash=(compare?'synteny/':'locus/')+next.map(uri).join(',')+(region?'?'+params:'')
 }
 for(const [i,t] of tracks.entries()){
  const c=state.get('c'+i)
  if(t.buckets.has(c))t.c=c
  t.pos=Number(state.get('p'+i))||1;t.flip=state.get('r'+i)==='1'
  t.selected=t.genes.find(g=>g.protein===state.get('g'+i))
  if(t.selected)active=i
  $('done'+i).onclick=()=>$('settings'+i).open=false
  $('loc'+i).onclick=()=>{
   $('settings'+i).open=true
   $('ct'+i).focus({preventScroll:true})
   $('ct'+i).scrollIntoView({block:'nearest'})
  }
  const spec=$('spec'+i),choose=$('choose'+i),ct=$('ct'+i)
  for(const input of [spec,choose,ct])input.onfocus=()=>input.select()
  spec.onchange=()=>{
   const s=all.find(s=>[s.name,s.id].some(v=>norm(v)===norm(spec.value)))
   if(s&&s.id!==t.record.species_id)changeGenome(i,genomesFor(s.id)[0])
   else spec.value=t.record.species_label
  }
  choose.onchange=()=>{
   const g=records.find(g=>g.genome===choose.value||g.accession&&g.accession===choose.value)
   if(g)changeGenome(i,g)
   else choose.value=t.d.genome
  }
  function jump(c,p){
   if(!t.buckets.has(c)){ct.value=t.c;return}
   active=i;showMap(i);t.c=c;t.pos=p;t.selected=null;draw()
  }
  ct.onchange=()=>jump(ct.value,1)
  $('pos'+i).onchange=e=>jump(t.c,Number(e.target.value)||1)
  $('flip'+i).onclick=()=>{t.flip=!t.flip;draw()}
  for(const dir of [-1,1])$((dir<0?'back':'next')+i).onclick=()=>pan(i,dir*span()*.5)
  const rail=$('rail'+i)
  let offset=0
  function scrub(e){
   const rect=rail.getBoundingClientRect(),size=rail.firstElementChild.offsetWidth
   const distance=Math.max(1,rect.width-size)
   const fraction=Math.max(0,Math.min(1,(e.clientX-rect.left-offset-size/2)/distance))
   const {length,width}=geneWindow(t,span())
   const centre=Math.floor((width+1)/2)+(length-width)*(t.flip?1-fraction:fraction)
   pan(i,(centre-t.pos)*(t.flip?-1:1))
  }
  rail.onpointerdown=e=>{
   if(e.button!==0)return
   rail.setPointerCapture(e.pointerId)
   const thumb=rail.firstElementChild.getBoundingClientRect()
   offset=e.target===rail?0:e.clientX-thumb.left-thumb.width/2
   scrub(e)
  }
  rail.onpointermove=e=>{if(rail.hasPointerCapture(e.pointerId))scrub(e)}
  rail.onkeydown=e=>panKey(e,i)
  $('dial'+i).onclick=e=>{
   const box=e.currentTarget.querySelector('svg').getBoundingClientRect()
   const x=e.clientX-box.left-box.width/2,y=e.clientY-box.top-box.height/2
   if(Math.hypot(x,y)<box.width*.27)return
   const angle=(Math.atan2(x,-y)+Math.PI*2)%(Math.PI*2)
   const pos=Math.min(t.length-1,angle*t.length/(Math.PI*2-.04))
   const c=t.order.find(c=>t.offset.get(c)+t.d.lengths[c]>pos)
   jump(c,pos-t.offset.get(c)+1)
  }
  const q=$('geneQ'+i),hits=$('hits'+i)
  function filter(){
   t.query=q.value.trim().toLowerCase().replace(/^ko:(?=k[0-9])/,'')
   t.filtered=t.genes.filter(g=>g.search.includes(t.query))
   t.page=0
   hits.parentElement.hidden=!t.query
   $('nHits'+i).textContent=fmt(t.filtered.length)+' matches'
   hits.innerHTML=t.filtered.map(g=>'<option value="'+g.index+'">'+esc(label(g))+'</option>').join('')
   $('go'+i).disabled=!t.filtered.length
   catalogue(t,i)
  }
  filter()
  const listQuery=$('listQuery'+i)
  q.oninput=()=>{listQuery.value=q.value;filter();draw()}
  listQuery.oninput=()=>{q.value=listQuery.value;filter();draw()}
  q.onkeydown=e=>{if(e.key==='Enter')$('go'+i).click()}
  $('go'+i).onclick=()=>selectGene(i,t.genes[+hits.value])
  $('geneRows'+i).onclick=e=>{
   const b=e.target.closest('[data-gene]')
   if(b){selectGene(i,t.genes[+b.dataset.gene]);$('trackPlot').scrollIntoView({block:'center'})}
  }
  $('prevGenes'+i).onclick=()=>{t.page--;catalogue(t,i)}
  $('nextGenes'+i).onclick=()=>{t.page++;catalogue(t,i)}
  $('genesTSV'+i).onclick=()=>delimited(t.filtered.map(g=>({genome:t.d.genome,contig:g.c,start:g.a,end:g.b,strand:g.strand,protein:g.protein,panel:t.d.panel,family:g.f,name:g.name,COG:g.cog,KEGG_KO:g.ko,KO_source:g.koSource,KO_evidence:koEvidence[g.koSource],description:g.description})),t.d.genome+'-genes','tsv')
 }
 // Use signed base-pair offsets so reversed tracks move in screen direction.
 // Clamping at either end of a linked pair keeps the alignment intact.
 const linked=()=>compare&&$('gxLinked').checked
 const centres=()=>tracks.map(t=>t.pos)
 function pan(i,delta,from=centres(),solo=false){
  if(compare&&$('dial'+i).dataset.visible!=='true')showMap(i)
  const requested=delta
  const moving=tracks.map((t,j)=>i===j||linked()&&!solo)
  for(const [j,t] of tracks.entries()){
   if(!moving[j])continue
   const {length,width}=geneWindow(t,span())
   if(length===width){moving[j]=false;continue}
   const lo=Math.floor((width+1)/2)-from[j],hi=length-Math.floor(width/2)-from[j]
   delta=Math.max(t.flip?-hi:lo,Math.min(t.flip?-lo:hi,delta))
  }
  if(!moving[i]||!Number.isFinite(delta))return
  if(linked()&&!solo&&Number.isFinite(requested)&&Math.abs(delta-requested)>1){
   $('trackHelp').textContent='Contig boundary reached. Turn off Pan together to move just one track.'
  }else $('trackHelp').textContent=help
  tracks.forEach((t,j)=>{if(moving[j])t.pos=from[j]+Math.round(delta)*(t.flip?-1:1)})
  draw(true)
 }
 function syncLinks(){
  $('singleMode').href=regionLink(false)
  const compareLink=$('geneInfo').querySelector('a[href^="#synteny/"]')
  if(compareLink)compareLink.href=regionLink(true)
  $('pairMode').href=regionLink(true)
 }
 function panKey(e,i){
  const dir={ArrowLeft:-1,ArrowRight:1,Home:-Infinity,End:Infinity}[e.key]
  if(!dir)return
  e.preventDefault()
  pan(i,dir*span()*(e.shiftKey?.5:.1))
 }
 function trackAt(e){
  const rect=plot.querySelector('svg').getBoundingClientRect()
  return compare&&e.clientY-rect.top>rect.height/2?1:0
 }
 const basesPerPixel=i=>{
  const rect=plot.querySelector('svg').getBoundingClientRect()
  const w=plotWidth()
  return (compare?span():geneWindow(tracks[i],span()).width)/(rect.width*(1-(w<620&&!showGC?52:90)/w))
 }
 let drag=null,moved=false
 plot.onpointerdown=e=>{
  if(e.button!==0||!e.target.closest('svg'))return
  const i=trackAt(e)
  drag={i,start:e.clientX,from:centres(),bases:basesPerPixel(i),pointer:e.pointerId}
  moved=false
 }
 plot.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.pointer)return
  const dx=e.clientX-drag.start
  if(!moved&&Math.abs(dx)<5)return
  moved=true
  if(!plot.hasPointerCapture(e.pointerId))plot.setPointerCapture(e.pointerId)
  pan(drag.i,-dx*drag.bases,drag.from,e.altKey)
 }
 plot.onpointerup=plot.onpointercancel=()=>{drag=null}
 plot.onpointerleave=()=>{if(!moved)drag=null}
 function highlight(e){
  const key=e.target.closest('[data-pair]')?.dataset.pair
  plot.querySelectorAll('.gxHover').forEach(el=>el.classList.remove('gxHover'))
  if(key)plot.querySelectorAll('[data-pair="'+key+'"]').forEach(el=>el.classList.add('gxHover'))
 }
 plot.onpointerover=highlight
 plot.addEventListener('focusin',highlight)
 plot.addEventListener('pointerleave',()=>plot.querySelectorAll('.gxHover').forEach(el=>el.classList.remove('gxHover')))
 function inspect(e){
  const ribbon=e.target.closest('[data-ribbon]')
  if(ribbon){
   e.preventDefault();active=0;focus(pairs[+ribbon.dataset.ribbon])
   if(e.type==='keydown')plot.querySelector('[data-ribbon="'+ribbon.dataset.ribbon+'"]')?.focus()
   return
  }
  const el=e.target.closest('[data-track]')
  if(!el)return
  e.preventDefault()
  const i=+el.dataset.track
  selectGene(i,tracks[i].genes[+el.dataset.index],false)
  if(e.type==='keydown')plot.querySelector('[data-track="'+i+'"][data-index="'+el.dataset.index+'"]')?.focus()
 }
 plot.onclick=e=>{if(!moved)inspect(e)}
 plot.onkeydown=e=>{
  if(['Enter',' '].includes(e.key))inspect(e)
  else if(['+','=','-'].includes(e.key)){e.preventDefault();zoom(e.key==='-'?1:-1)}
  else{
   const i=Number(e.target.closest('[data-track]')?.dataset.track||0)
   panKey(e,i)
   if(!e.target.isConnected)plot.focus({preventScroll:true})
  }
 }
 function zoom(dir){
  const n=spans.indexOf(span())+dir
  if(spans[n]){$('span').value=spans[n];draw()}
 }
 // Leave ordinary vertical scrolling and browser zoom untouched.
 plot.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey)return
  const delta=e.shiftKey?(e.deltaX||e.deltaY):Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:0
  if(!delta)return
  e.preventDefault()
  const i=trackAt(e)
  pan(i,delta*basesPerPixel(i)*(e.deltaMode===1?16:1),centres(),e.altKey)
 },{passive:false})
 if(compare){
  $('gxLinked').checked=same&&!state.has('independent')
  $('gxLinked').onchange=()=>{syncLinks();$('trackHelp').textContent=help}
 }
 const observer=new ResizeObserver(()=>{
  if(!plot.isConnected){observer.disconnect();return}
  if(plot.querySelector('svg')?.viewBox.baseVal.width!==plotWidth())draw()
 })
 observer.observe(plot)
 $('zoomOut').onclick=()=>zoom(1);$('zoomIn').onclick=()=>zoom(-1)
 $('span').onchange=()=>draw()
 $('paint').onchange=()=>{category=null;draw()}
 $('gxLegend').onclick=e=>{
  const b=e.target.closest('[data-category]')
  if(!b)return
  category=category===+b.dataset.category?null:+b.dataset.category
  draw();$('gxLegend').querySelector('[data-category="'+b.dataset.category+'"]').focus()
 }
 if(!compare)$('showGC').onclick=async e=>{
  const button=e.currentTarget,t=tracks[0]
  button.disabled=true
  try{
   if(!t.seq){status('Choose a matching FASTA file. It stays on this device.');t.seq=await archiveSequences(t)}
   if(serial!==routeSerial)return
   showGC=!showGC;button.textContent=showGC?'Hide GC & skew':'GC & skew'
   status(showGC?'GC content and (G − C) / (G + C) use the forward sequence in up to 160 bins. Ambiguous bases are excluded.':'')
   draw()
  }catch{if(serial===routeSerial)status('GC tracks require a matching local FASTA. This assembly could not be loaded.')}
  finally{button.disabled=false}
 }
 $('shareRegion').onclick=async()=>{
  const link=new URL(regionLink(compare),location.href).href
  try{await navigator.clipboard.writeText(link);status('Region link copied.')}
  catch{window.prompt('Copy region link',link)}
 }
 const explorer=$('gxExplorer')
 $('gxFull').onclick=async()=>{
  try{
   if(document.fullscreenElement)await document.exitFullscreen()
   else await explorer.requestFullscreen()
  }catch{explorer.classList.toggle('expanded')}
  $('gxFull').textContent=explorer.matches(':fullscreen,.expanded')?'Exit full screen':'Full screen'
 }
 explorer.onfullscreenchange=()=>{$('gxFull').textContent=document.fullscreenElement?'Exit full screen':'Full screen'}
 for(const f of ['svg','png'])$('region'+f.toUpperCase()).onclick=async()=>{
  const figure=$('gxFigure').value
  const view=figure==='plot'?plot:$(figure)
  const name=figure==='plot'?names.join('-')+'-region':names[Number(figure.at(-1))]+'-overview'
  try{await saveRegion(view.querySelector('svg'),f,name)}
  catch{status('Figure export failed. Try the other format.')}
 }
 $('gxReset').onclick=()=>{
  $('span').value='20000'
  category=null
  if(pairs.length){active=0;focus(pairs[+$('anchor').value]);return}
  tracks.forEach(t=>{t.flip=false;t.pos=t.selected?.mid||1})
  draw()
 }
 if(state.has('a')&&tracks[+state.get('a')])active=+state.get('a')
 showMap(active)
 if(pairs.length){
  $('anchor').onchange=$('recenter').onclick=()=>{active=0;focus(pairs[+$('anchor').value])}
  const pair=pairs.find(p=>p[0]===tracks[0].selected)
  if(pair)$('anchor').value=pairs.indexOf(pair)
  const initial=pairs.find(p=>p.every((g,i)=>Math.min(g.mid,tracks[i].d.lengths[g.c]-g.mid)>span()*1.5))
  if(!state.has('c0')||state.has('align')&&pair){active=0;focus(pair||initial||pairs[0]);return}
 }
 if(compare&&state.has('align'))status('This gene has no shared single-copy match in genome B. The second track is independent.')
 draw()
}
