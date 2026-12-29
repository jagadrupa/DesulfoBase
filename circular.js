// Adapted from the project's 03a figure. Use the whole HQ tree and rotate
// sibling subtrees only. The original Newick and rectangular layouts stay intact.
const treeKeys=(()=>{
 const hosts=['#9ecae1','#b5835a','#fdd0a2','#c7e9c0','#d9d9d9']
 const regions={Europe:'#8dd3c7',EastAsia:'#ffffb3',NorthAmerica:'#bebada',Africa:'#fb8072',Hadza:'#80b1d3',SouthAsia:'#fdb462',SouthAmerica:'#b3de69','Southeast Asia':'#fccde5',MiddleEast:'#bc80bd',CentralAsia:'#ccebc5',Oceania:'#ffed6f',Others:'#f0f0f0',Unknown:'#d9d9d9'}
 const scales=[
  ['gc','GC (%)',[50,54,57,60,63,66],['#e0f3f0','#b8e2dc','#8ecfc6','#62b8ad','#3e9e93']],
  ['genome_size_mb','Size (Mb)',[1.3,2,2.4,2.8,3.2,3.6],['#f2f0f7','#dadaeb','#bcbddc','#9e9ac8','#807dba']],
  ['completeness','Completeness (%)',[90,94,96,98,99,100],['#fde0ef','#fbc7e2','#f7a8d0','#ee88bb','#dd6aa5']],
  ['contamination','Contamination (%)',[0,.1,.3,.6,1,5],['#eef2f6','#d3dce6','#b4c3d3','#93a8bf','#7189a6']]
 ]
 // The source notebook names each clade by a member, not its position.
 const names={
  piger:['D. piger complex','Predominantly human'],
  gallistercoris:['D. gallistercoris group','Avian-associated'],
  sp900319575:['D. sp900319575 group','Primate and poultry'],
  sp009773975:['D. sp009773975 group','Rodent-associated'],
  sp017528345:['D. sp017528345 group','Ruminant-associated'],
  trichonymphae:['D. trichonymphae group','Termite-associated'],
  porci:['D. fairfieldensis–porci group','Mammalian-associated'],
  legallii:['D. legallii group','Human and ruminant'],
  intestinalis:['D. intestinalis group','Mixed'],
  desulfuricans:['D. desulfuricans group','Environmental and human'],
  sp003860215:['D. sp003860215','Unresolved']
 }
 return {hosts,regions,scales,names}
})()
function treeShade(record,[key,,edges,colors]){
 return record[key]==null?'#ddd':colors[edges.slice(1,-1).filter(edge=>record[key]>=edge).length]
}
function regionText(value){
 return (value||'Unknown').replace(/([a-z])([A-Z])/g,'$1 $2')
}
function genusFigure(root, records, focus=null, opts=null){
 const {hosts,regions,scales,names}=treeKeys
 const byId=new Map(records.map(s=>[s.id,s]))
 const groups=[],tips=[]
 function build(node,d){
  const children=(node.children||[]).map(c=>build(c,d+c.length)).sort((a,b)=>a.count-b.count)
  return {children,d,node,id:node.id,count:children.reduce((n,c)=>n+c.count,0)||1}
 }
 const tree=build(root,0)
 // Derive the sectors before filtering. Each sector is a complete subtree,
 // so its surviving tips stay adjacent when sibling order changes.
 const sectorByTip=new Map()
 function assign(n,sector){
  if(!sector&&n.count<=displayTipLimit)sector={}
  if(n.id){
   sectorByTip.set(n.id,sector)
   if(names[n.id])sector.label=names[n.id]
  }else n.children.forEach(c=>assign(c,sector))
 }
 assign(opts?.reference?build(opts.reference,0):tree,null)
 function collect(n){
  if(!n.id)return n.children.forEach(collect)
  const sectors=new Set((n.node.ids||[n.id]).map(id=>sectorByTip.get(id)))
  const sector=sectors.size===1?[...sectors][0]:{label:[sectors.size+' groups','Collapsed clade']}
  if(groups.at(-1)?.sector!==sector)groups.push({sector,tips:[]})
  groups.at(-1).tips.push(n)
  tips.push(n)
 }
 collect(tree)
 const maxD=Math.max(1e-10,...tips.map(t=>t.d)),maxN=Math.max(...records.map(s=>s.genomes))
 const gap=tips.length<=12 ? 0.35 : 2
 const step=tips.length<=12?2*Math.PI/(tips.length+gap*(groups.length>1?groups.length:0)):2*Math.PI*.94/(tips.length-1+gap*(groups.length-1))
 const point=(r,a)=>[r*Math.cos(a),-r*Math.sin(a)].map(x=>x.toFixed(3)).join(' ')
 const arc=(r,a,b)=>'M'+point(r,a)+' A'+r+' '+r+' 0 '+(b-a>Math.PI?1:0)+' 0 '+point(r,b)
 const path=(d,color,w)=>'<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+w+'"/>'
 const textAt=(x,y,t,size=15,weight=500,anchor='start')=>`<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${esc(t)}</text>`
 let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="-720 -720 1440 1440" font-family="Arial, sans-serif" fill="#203b39" aria-label="Desulfovibrio species phylogeny"><title>Desulfovibrio · GTDB R226 · '+tips.length+' species</title><rect x="-720" y="-720" width="1440" height="1440" fill="white"/>'
 let offset=0
 groups.forEach(({tips:g,sector},i)=>{
  g.forEach(t=>t.a=step*offset++)
  offset+=gap
  const a=g[0].a-step*.5,b=g.at(-1).a+step*.5-(tips.length<=12?.001:0),mid=(a+b)/2
  if(i%2===0)svg+=path(arc(216,a,b),'#f3f6f5',432)
  svg+=path(arc(625,a,b),'#68827d',1.6)
  const label=sector.label||['Group '+(i+1),'']
  const flip=Math.sin(mid)<0
  svg+='<g class="sectorLabel" transform="rotate('+(-mid*180/Math.PI)+') translate(655 0) rotate('+(flip?-90:90)+')">'+textAt(0,-4,label[0],opts?17:16,700,'middle')+'<g fill="#506b69">'+textAt(0,16,label[1],opts?15:14,500,'middle')+'</g>'+'</g>'
 })
 function draw(n){
  const r=n.d/maxD*300
  if(!n.children.length){
   svg+=path('M'+point(r,n.a)+' L'+point(308,n.a),'#d1dcd9',.8)
   return
  }
  n.children.forEach(draw)
  n.a=n.children.reduce((sum,c)=>sum+c.a,0)/n.children.length
  if(r)svg+=path(arc(r,n.children[0].a,n.children.at(-1).a),'#566967',1.55)
  for(const c of n.children)svg+=path('M'+point(r,c.a)+' L'+point(c.d/maxD*300,c.a),'#566967',1.55)
 }
 draw(tree)
 if(opts){
  function mark(n){
   if(!n.children.length)return
   const [x,y]=point(n.d/maxD*300,n.a).split(' ')
   svg+=opts.node(n.node,x,y)
   n.children.forEach(mark)
  }
  mark(tree)
 }
 if(focus){
  // Overlay the actual branches, keeping the guide to the rings dashed.
  function trace(n){
   if(n.id)return n.id===focus.id
   const c=n.children.find(trace)
   if(!c)return false
   const r=n.d/maxD*300
   if(r)svg+=path(arc(r,Math.min(n.a,c.a),Math.max(n.a,c.a)),focusRed,4)
   svg+=path('M'+point(r,c.a)+' L'+point(c.d/maxD*300,c.a),focusRed,4)
   return true
  }
  trace(tree)
 }
 for(const t of tips){
  const s=byId.get(t.id), a=t.a, flip=Math.cos(a)<0
  const band=(r,h,color)=>h>0?path(arc(r+h/2,a-step*.477,a+step*.477),color,h):''
  const title=opts?opts.title(s):[s.name,fmt(s.genomes)+' genomes',...sources.map(([k,label])=>label+' '+s[k]),'Main region '+s.main_region,...scales.map(([key,label])=>label+' '+fmt(s[key]))].join(' · ')
  svg+='<g data-id="'+esc(t.id)+'" tabindex="0" role="button" aria-label="'+esc(title)+'" cursor="pointer"><title>'+esc(title)+'</title>'
  const current=focus?.id===t.id,near=focus?.relatives.some(x=>x.id===t.id)
  if(focus){
   const color=current?focusRed:near?relativeBlue:'#425970'
   svg+='<g fill="'+color+'" opacity="'+(current||near?1:.46)+'">'
   if(current||near){
    const r=t.d/maxD*300
    svg+='<g transform="rotate('+(-a*180/Math.PI)+')"><line x1="'+r+'" x2="308" stroke="'+color+'" stroke-width="2.4" stroke-dasharray="4 3"/><circle cx="'+r+'" r="5" fill="'+color+'"/></g>'
    svg+=band(440,178,current?'#ffe1e6':'#e2efff')
    if(current)svg+=path(arc(624,a-step*.48,a+step*.48),color,9)
   }
  }
  if(opts){
   const end=opts.rings(s,band,t.a)
   svg+=end.svg
   const numbered=end.copyCount!=null
   svg+='<g transform="rotate('+(-a*180/Math.PI)+') translate('+end.label+' 0) rotate('+(flip?180:0)+')">'
   if(numbered)svg+='<text class="copyCount" x="'+(flip?-19:19)+'" y="6" font-size="18" font-weight="700" text-anchor="middle" fill="#104d94">'+esc(end.copyCount)+'</text>'
   svg+=textAt(numbered?(flip?-42:42):0,5,s.name,current||numbered?16:14.5,current||near?700:600,flip?'end':'start')+'</g>'
   if(focus)svg+='</g>'
   svg+='</g>'
   continue
  }
  let r=308
  sources.forEach(([key],i)=>{
   const h=28*s[key]/s.genomes
   svg+=band(r,h,hosts[i])
   r+=h
  })
  svg+=band(338,17,regions[s.main_region]||regions.Unknown)
  scales.forEach((scale,j)=>svg+=band(357+19*j,17,treeShade(s,scale)))
  const bar=46*Math.log1p(s.genomes)/Math.log1p(maxN)
  svg+=band(436,bar,'#aeb6b8')
  svg+='<g transform="rotate('+(-a*180/Math.PI)+') translate('+(448+bar)+' 0) rotate('+(flip?180:0)+')">'+textAt(0,5,s.name,current?16:14.5,current||near?700:600,flip?'end':'start')+'</g>'
  if(focus)svg+='</g>'
  svg+=band(308,314,'transparent')+'</g>'
 }
 if(opts)return opts.finish(svg)
 function key(x,y,title,entries){
  svg+=textAt(x,y,title,17,700)
  entries.forEach(([label,color],i)=>{
   const top=y+11+i*21
   svg+='<rect x="'+x+'" y="'+top+'" width="23" height="14" rx="2" fill="'+color+'"/>'+textAt(x+31,top+13,label)
  })
 }
 key(-691,-674,'Host share',sources.map(([,label],i)=>[label,hosts[i]]))
 key(-691,-515,'Genomes',[['log₁₀(n + 1)','#aeb6b8']])
 key(-691,428,'Main region',Object.entries(regions).filter(([k])=>records.some(s=>s.main_region===k)).map(([k,v])=>[k.replace(/([a-z])([A-Z])/g,'$1 $2'),v]))
 scales.forEach(([,title,edges,colors],i)=>key(548,[-674,-524,433,581][i],title,colors.map((color,j)=>[edges[j]+'–'+edges[j+1],color])))
 if(focus)key(-691,-447,focus.search?'Search match':'Position',[[byId.get(focus.id).name,focusRed],...(focus.search?[]:[['Nearest three',relativeBlue]])])
 return svg+'</svg>'
}

const displayTipLimit=12
const focusRed='#bc193e',relativeBlue='#155cba'

// Rank by the summed branch lengths on the path between each pair of tips.
function neighbourhood(root,id){
 const paths=new Map()
 function visit(node,ancestors){
  const chain=[...ancestors,node]
  if(node.id)paths.set(node.id,chain)
  else node.children.forEach(child=>visit(child,chain))
 }
 visit(root,[])
 const target=paths.get(id)
 const total=nodes=>nodes.reduce((sum,n)=>sum+n.length,0)
 const ranked=[]
 for(const [other,chain] of paths){
  if(other===id)continue
  let i=0
  while(chain[i]===target[i])i++
  ranked.push({id:other,distance:total(target.slice(i))+total(chain.slice(i))})
 }
 const relatives=ranked.sort((a,b)=>a.distance-b.distance||a.id.localeCompare(b.id)).slice(0,3)
 // The first ancestor small enough to be a circular sector contains the whole display group.
 const members=new Map()
 for(const [tip,chain] of paths){
  for(const node of chain){
   if(!members.has(node))members.set(node,new Set())
   members.get(node).add(tip)
  }
 }
 const sectorOf=chain=>members.get(chain.find(n=>members.get(n).size<=displayTipLimit))
 const sector=sectorOf(target)
 const groupNames=new Map()
 for(const [tip,chain] of paths){
  const name=[...sectorOf(chain)].map(k=>treeKeys.names[k]).find(Boolean)
  groupNames.set(tip,name?.join(' · ')||'Unlabelled group')
 }
 const group=ranked.filter(r=>sector.has(r.id))
 const keep=new Set([id,...relatives.map(r=>r.id)])
 // Show the induced subtree. Contract single-child nodes without changing distances.
 function prune(n,kept){
  if(n.id)return kept.has(n.id)?{id:n.id,length:n.length}:null
  const children=n.children.map(child=>prune(child,kept)).filter(Boolean)
  if(!children.length)return null
  if(children.length===1)return {...children[0],length:children[0].length+n.length}
  return {children,length:n.length}
 }
 return {id,relatives,ranked,groupNames,root:prune(root,keep),group,groupRoot:prune(root,sector)}
}

const hostPalette={
 human:['Human','#2677cf'],mouse:['Mouse','#935931'],other_animal:['Other animal','#e18618'],
 environment:['Environment','#198456'],multiple:['Multiple','#8245b7'],unknown:['Unknown','#99a7b8']
}
function tipHost(s){
 const known=['human','mouse','other_animal','environment'].filter(key=>s[key]>0)
 const key=known.length>1?'multiple':known[0]||'unknown'
 const [label,color]=hostPalette[key]
 return {key,label,color,counts:sources.map(([k,name])=>name+' '+s[k]).join(' · ')}
}

// The horizontal tracks use the same colours and whole-catalogue log scale as the rings.
function localFigure(focus,byId,group=false){
 const root=group?focus.groupRoot:focus.root
 const {hosts,regions,scales}=treeKeys
 const maxN=Math.max(...Array.from(byId.values(),s=>s.genomes))
 const distances=new Map(focus.ranked.map(r=>[r.id,r.distance]))
 distances.set(focus.id,0)
 const tips=[]
 let depth=0
 function layout(n,d){
  n.d=d
  if(n.id){
   n.y=105+tips.length*50
   tips.push(n)
   n.active=n.id===focus.id
   depth=Math.max(depth,d)
  }else{
   n.children.forEach(c=>layout(c,d+c.length))
   n.y=(n.children[0].y+n.children.at(-1).y)/2
   n.active=n.children.some(c=>c.active)
  }
 }
 layout(root,0)
 const groups=[...new Set(tips.map(t=>focus.groupNames.get(t.id)))]
 const footer=85+tips.length*50,height=footer+156+groups.length*22
 const heading=(group?'Clade neighbourhood':'Nearest relatives')+' · '+byId.get(focus.id).name+' · GTDB R226'
 const text=(x,y,t,size=14,weight=500,anchor='start',color='#193859')=>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${color}">${esc(t)}</text>`
 const rect=(x,y,w,h,color,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}"/>`
 let svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1180 ${height}" font-family="Arial,sans-serif" aria-label="${esc(heading)}">${rect(0,0,1180,height,'white')}${text(12,24,heading,18,700)}`
 svg+=rect(0,40,1180,40,'#f0f5fb',6)+text(14,65,'Phylogeny',14,600)+text(218,65,'Species',14,600)
 const columns=[[447,'Host share'],[575,'Main region'],[683,'GC (%)'],[771,'Size (Mb)'],[879,'Complete (%)'],[992,'Contam. (%)'],[1082,'Genomes'],[1150,'Distance']]
 for(const [cx,label] of columns)svg+=text(cx,65,label,13,700,'middle')
 const x=n=>12+173*n.d/(depth||1)
 function paint(n){
  if(!n.id){
   for(const c of n.children){
    svg+=`<path d="M${x(n)} ${n.y} V${c.y} H${x(c)}" stroke="${c.active?focusRed:relativeBlue}" stroke-width="${c.active?3:1.7}" fill="none"/>`
    paint(c)
   }
   return
  }
  const s=byId.get(n.id),host=tipHost(s),y=n.y
  const color=n.active?focusRed:group?'#27476b':relativeBlue
  const title=[s.name,focus.groupNames.get(n.id),fmt(s.genomes)+' genomes',host.counts,regionText(s.main_region),...scales.map(([k,label])=>label+' '+fmt(s[k]))].join(' · ')
  svg+=`<g data-id="${esc(n.id)}" data-host="${host.key}" role="link" tabindex="0" cursor="pointer" aria-label="${esc(title)}"><title>${esc(title)}</title>
   <path d="M${x(n)} ${y} H194" stroke="#a8baca" stroke-dasharray="3 3"/>
   <circle cx="${x(n)}" cy="${y}" r="3.4" fill="${color}"/>`
  svg+=rect(195,y-22,985,44,n.active?'#ffe5eb':'#f6f9fd',5)
  svg+=`<circle cx="207" cy="${y}" r="6" fill="${host.color}"/>`
  svg+=text(219,y+5,s.name,14,n.active?700:600,'start',color)
  if(groups.length>1)svg+=text(376,y+4,groups.indexOf(focus.groupNames.get(n.id))+1,12,700,'middle')
  let left=392
  sources.forEach(([key],i)=>{
   const w=110*s[key]/s.genomes
   if(w)svg+=rect(left,y-9,w,18,hosts[i])
   left+=w
  })
  svg+=rect(510,y-16,130,32,regions[s.main_region]||regions.Unknown,4)
  svg+=text(575,y+5,regionText(s.main_region),14,500,'middle','#0e243a')
  scales.forEach((scale,i)=>{
   const cx=columns[2+i][0],width=[74,94,114,100][i]
   svg+=rect(cx-width/2,y-16,width,32,treeShade(s,scale),4)
   svg+=text(cx,y+5,fmt(s[scale[0]]),15,600,'middle','#081931')
  })
  svg+=text(1082,y,fmt(s.genomes),14,600,'middle')
  svg+=rect(1050,y+6,64*Math.log1p(s.genomes)/Math.log1p(maxN),7,'#aeb6b8',2)
  svg+=text(1150,y+5,distances.get(n.id).toFixed(5),13,500,'middle')+'</g>'
 }
 paint(root)
 if(depth){
  const scale=Number((depth/4).toPrecision(1))
  svg+=`<path d="M12 ${footer+9} v5 h${173*scale/depth} v-5" stroke="#425970" fill="none" stroke-width="2"/>`+text(84,footer+18,scale+' branch length units',13)
 }
 svg+=text(392,footer+18,'Genome bars use log₁₀(n + 1). Distances follow the branches between each tip and the profile species.',14)
 svg+=text(12,footer+48,'Host share',14,700)
 sources.forEach(([,name],i)=>{
  const cx=148+i*155
  svg+=rect(cx,footer+36,20,14,hosts[i],2)+text(cx+27,footer+48,name)
 })
 svg+=text(12,footer+76,'Host marker',14,700)
 Object.values(hostPalette).forEach(([label,color],i)=>{
  const cx=158+i*155
  svg+=`<circle cx="${cx}" cy="${footer+71}" r="6" fill="${color}"/>`+text(cx+17,footer+76,label)
 })
 svg+=text(12,footer+104,'GC, genome size, completeness and contamination are species medians. Main region is the most frequent known region.',14)
 groups.forEach((label,i)=>svg+=text(12,footer+132+i*22,(groups.length>1?'Group '+(i+1):'Display group')+' · '+label,14,600))
 return svg+'</svg>'
}
