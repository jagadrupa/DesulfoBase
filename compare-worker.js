import {compareGenome,compareReference} from './compare-genome.js'
self.onmessage=async ({data:{mode,input}})=>{
  try {self.postMessage({result:await (mode==='reference'?compareReference:compareGenome)(input)})}
  catch(e){self.postMessage({error:e.message||'Comparison failed. Try another file.'})}
}
