// Browser adapter for static, compressed catalogue files.
function unpackTracks({features,codes,...d}){
 const kegg=Object.create(null),contigs=Object.create(null)
 for(const [c,v] of Object.entries(features)){
  let end=0
  const genes=contigs[c]=[]
  for(let i=0;i<v.length;i+=4){
   const a=end+v[i],n=genes.length+1
   end=a+Math.abs(v[i+1])
   genes.push([a,end,Math.sign(v[i+1]),n,v[i+2]])
   if(v[i+3])kegg[c+'_'+n]=codes[v[i+3]-1]
  }
 }
 return {...d,kegg,contigs}
}
const snapshotGet=(()=>{
 const cache=new Map()
 function load(key){
  if(!/^[A-Za-z0-9_]+$/.test(key))throw Error('Unknown data file')
  if(!cache.has(key)){
   if(cache.size>18)cache.delete(cache.keys().next().value)
   cache.set(key,fetch('./data/'+key+'.bin',{signal:AbortSignal.timeout(60000)}).then(async response=>{
    if(!response.ok)throw Error(response.status)
    return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json()
   }).catch(error=>{cache.delete(key);throw error}))
  }
  return cache.get(key)
 }
 return async function snapshotGet(path){
  const url=new URL(path,location.origin)
  const [prefix,v,k,name,id]=url.pathname.split('/').map(decodeURIComponent)
  if(v!=='v1')throw Error('Unsupported route')
  if(!k)return {snapshot:'DesulfoBase',exports:['tree','genomes','species','taxonomy','releases','annotations']}
  if(!name&&['tree','genomes','species','taxonomy','releases','annotations'].includes(k))return structuredClone(await load(k))
  if(k==='species')return structuredClone((await load('details'))[name])
  if(k==='genomes')return (await load('genomes')).items.find(g=>g.genome===name)
  if(k==='compare'){
   const all=await load('comparison')
   return {items:url.searchParams.getAll('id').map(key=>structuredClone(all[key])),version:(await load('releases')).current}
  }
  if(k==='genomics'){
   if(name==='strains')return (await load('strains'))[id]
   if(name==='locus'){
    const file=(await load('index'))[id]
    if(!file)throw Error('Unknown genome')
    const d=unpackTracks((await load(file))[id]),panel=await load(d.panel),labels={}
    for(const genes of Object.values(d.contigs))for(const gene of genes)if(panel[gene[4]])labels[gene[4]]=panel[gene[4]]
    return {...d,labels}
   }
   const archive=await load('inventory')
   if(name==='inventory')return id?archive.items.find(g=>g.genome===id):archive
   if(name==='cluster')return {items:archive.items.filter(g=>g.cluster===id)}
  }
  throw Error('Unknown record')
 }
})()
document.addEventListener('click',async e=>{
 const link=e.target.closest('a[href^="/v1"]')
 if(!link)return
 e.preventDefault()
 try{save(new Blob([JSON.stringify(await snapshotGet(link.href),null,2)],{type:'application/json'}),'record.json')}
 catch{alert('The selected data could not be loaded.')}
})
