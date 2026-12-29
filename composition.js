// Canonical hexamer composition. Reverse-complement pairs share one counter.
// Streamed input keeps raw sequences out of the reference file and network.
const bins=new Uint16Array(4096), map=new Map(), alphabet=new Int8Array(256).fill(-1)
for(let i=0;i<4096;i++){
  let rc=0
  for(let j=0;j<12;j+=2) rc=(rc<<2)|(3-((i>>>j)&3))
  const key=Math.min(i,rc)
  if(!map.has(key))map.set(key,map.size)
  bins[i]=map.get(key)
}
export const size=map.size
for(const a of 'ACGTacgt')alphabet[a.charCodeAt(0)]='ACGT'.indexOf(a.toUpperCase())
for(const a of 'RYSWKMBDHVNryswkmbdhvn')alphabet[a.charCodeAt(0)]=4
export function counter(){
  const counts=new Uint32Array(size)
  let run=0,word=0,total=0,known=0,gc=0,words=0,header=false,line=true,records=0,nonempty=false
  const invalid=()=>{throw Error('Choose a nucleotide FASTA with a > header and DNA bases. Protein, FASTQ and other file types are unsupported.')}
  return {
    push(bytes){
      for(let i=0;i<bytes.length;i++){
        const ch=bytes[i]
        if(ch===10||ch===13){header=false;line=true;continue}
        if(header||ch===32||ch===9)continue
        if(line&&ch===62){
          if(records&&!nonempty)invalid()
          header=true;line=false;records++;nonempty=false;run=0;word=0;continue
        }
        line=false
        const code=alphabet[ch]
        if(!records||code<0)invalid()
        total++;nonempty=true
        if(code===4){word=0;run=0;continue}
        known++
        if(code===1||code===2)gc++
        word=((word<<2)|code)&4095
        if(++run>=6){counts[bins[word]]++;words++}
      }
    },
    finish(){
      if(!records||!nonempty)invalid()
      if(words<1)throw Error('The file contains no usable six-base windows.')
      return {counts,words,total,known,gc:gc/known*100,records}
    }
  }
}
