/**
 * Browser API for descriptive genome composition. All inputs stay in the caller's
 * browser. Only static, query-independent files are fetched from the public site.
 */
import {counter,size} from './composition.js'
const stored = new Map()
function read(name){
  if(!stored.has(name))stored.set(name,(async()=>{
    const r=await fetch(new URL('./data/'+name+'.bin',import.meta.url))
    if(!r.ok)throw Error('Unable to load the reference. Check the connection and try again.')
    return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  })().catch(e=>{stored.delete(name);throw e}))
  return stored.get(name)
}
const decode=b=>new TextDecoder().decode(b)
export async function referenceGenomes(){
  return JSON.parse(decode(await read('genomes'))).items
}
let cache
async function profileIndex(){
  if(cache)return cache
  const [binary,all,inventory]=await Promise.all([read('composition'),referenceGenomes(),read('inventory')])
  const details=new Map(JSON.parse(decode(inventory)).items.map(i=>[i.genome,i]))
  for(const g of all){
    const info=details.get(g.genome)
    g.gc=info.gc
    g.bp=info.bp
  }
  const n=new DataView(binary).getUint32(4,true),ids=JSON.parse(decode(binary.slice(8,n+8)))
  if(decode(binary.slice(0,4))!=='DBH1'||ids.length!==all.length||binary.byteLength!==n+8+all.length*size*4||
    !all.every((g,i)=>g.genome===ids[i]))throw Error('Reference versions differ. Reload the page and try again.')
  const counts=new Uint32Array(binary.slice(n+8))
  const profile=new Float32Array(counts.length)
  for(let i=0;i<all.length;i++)normalise(counts,i*size,profile)
  cache={profile,all}
  return cache
}
function normalise(counts,offset,profile){
  let n=0
  for(let j=offset;j<offset+size;j++)n+=counts[j]
  if(!n)throw Error('Empty genome profile.')
  for(let j=offset;j<offset+size;j++)profile[j]=Math.sqrt(counts[j]/n)
}
function rank(query,vector,{profile,all},self=-1){
  const matches=[]
  for(let i=0;i<all.length;i++){
    if(i===self)continue
    let sq=0
    for(let j=0;j<size;j++){
      const z=profile[i*size+j]-vector[j]
      sq+=z*z
    }
    const {genome,species_id,species_label,accession,host,gc,genome_size_mb}=all[i]
    matches.push({genome,species_id,species_label,accession,host,gc,genome_size_mb,distance:Math.sqrt(sq/2)})
  }
  matches.sort((a,b)=>a.distance-b.distance||a.genome.localeCompare(b.genome))
  return {query,metric:'Hellinger distance between canonical DNA 6-mer frequency profiles',referenceSize:all.length,matches}
}
// Query one catalogue ID, accession or unambiguous strain alias. Omit itself.
export async function compareReference(id){
  if(typeof id!=='string'||!id.trim())throw Error('Enter a catalogue genome ID or assembly accession.')
  const key=id.trim().toLowerCase(),db=await profileIndex()
  const candidates=db.all.map((g,i)=>[g,i]).filter(([g])=>[g.genome,g.accession,g.paired_accession,g.isolate_alias,g.strain_cluster].some(v=>v&&v.toLowerCase()===key))
  if(!candidates.length)throw Error('No reference with this ID. Select a catalogue suggestion or use a local genome FASTA.')
  if(candidates.length!==1)throw Error('Multiple assemblies share this name. Enter the full genome ID.')
  const [g,i]=candidates[0]
  return rank({id:g.genome,gc:g.gc,bp:g.bp,species:g.species_label,source:'reference'},db.profile.subarray(i*size,(i+1)*size),db,i)
}
// Accept plain FASTA text or a File/Blob, including compressed FASTA.
export async function compareGenome(input){
  if(typeof input==='string')input=new Blob([input])
  if(!(input instanceof Blob)||!input.size)throw Error('Provide a nucleotide FASTA file or FASTA text.')
  const magic=new Uint8Array(await input.slice(0,2).arrayBuffer())
  let stream=input.stream()
  if(magic[0]===31&&magic[1]===139)stream=stream.pipeThrough(new DecompressionStream('gzip'))
  const reader=stream.getReader(), count=counter()
  let bytes=0
  try{
    while(true){
      const {value,done}=await reader.read()
      if(done)break
      bytes+=value.length
      if(bytes>268435456)throw Error('Use a single assembly under 256 MiB after decompression.')
      count.push(value)
    }
  }catch(e){
    await reader.cancel().catch(()=>{})
    if(e instanceof TypeError)throw Error('Unable to read the FASTA. Check the file and gzip compression.')
    throw e
  }finally{reader.releaseLock()}
  const {counts,known,words,total,gc,records}=count.finish()
  if(words<10000)throw Error('Too short for a genome comparison. Use a genome assembly with at least 10,000 valid six-base windows.')
  if(counts.filter(n=>n>0).length<100)throw Error('Too little sequence diversity for a genome comparison.')
  const vector=new Float32Array(size)
  normalise(counts,0,vector)
  return rank({bp:total,gc,known,words,contigs:records,source:'FASTA'},vector,await profileIndex())
}
