# DesulfoBase

[Open the interactive website](https://jagadrupa.github.io/DesulfoBase/) · [Read the research abstract](https://jagadrupa.github.io/DesulfoBase/abstract.html) · [Download the one-page PDF](https://jagadrupa.github.io/DesulfoBase/DesulfoBase-Abstract.pdf)

DesulfoBase brings together 2,023 strain representatives from 78 *Desulfovibrio* species. Explore the phylogeny, search by species or accession, compare genome annotations and download summary tables.

## Research

**DesulfoBase: genomic diversity and functional specialisation of *Desulfovibrio* across diverse ecological niches**

Manuscript in preparation. Jagadrupa Sahoo is first author. The analysis compared 2,864 input genomes and retained one high-quality representative per qualifying strain cluster. Species profiles report genomic predictions. The distribution of hosts reflects the studies in the collection.

[![Phylogeny, source distributions, gene profiles and genome comparison](./DesulfoBase-graphical-abstract.svg)](https://jagadrupa.github.io/DesulfoBase/abstract.html)

## Compare a genome

[Try a FASTA or catalogue ID](https://jagadrupa.github.io/DesulfoBase/abstract.html#compare) · [Browser API](https://jagadrupa.github.io/DesulfoBase/abstract.html#api)

Choose one assembled DNA genome as a local FASTA file, a gzipped FASTA or pasted FASTA text. The browser downloads the same reference summaries for every query. Neither the query nor its filename leaves the browser. The results table can show all matches or the closest representative per species. Export the selected ranking as CSV or JSON.

The JavaScript module works in a browser with native gzip decompression. A catalogue query excludes the selected reference itself.

```js
import { compareGenome, compareReference, referenceGenomes }
  from 'https://jagadrupa.github.io/DesulfoBase/compare-genome.js'

const demo = await compareReference('GCF_948604435.1')
console.table(demo.matches.slice(0, 5))
// For a local assembly, pass a File, Blob or FASTA string to compareGenome.
// await referenceGenomes() returns the full catalogue.
```

**Interpretation.** The ranking uses Hellinger distance between the two canonical DNA 6-mer frequency distributions. Each contig contributes overlapping words. Ambiguity breaks a window, and reverse complements share a bin. Distances run from zero for identical frequency profiles to one for disjoint profiles. These are composition distances. They do not provide ANI, species assignments or phylogenetic placement. The tree shows the archived GTDB R226 reference topology. Use the strain viewer for available within-species ANI comparisons.

**Reference data.** The compressed composition table holds genome IDs and 2,080 aggregate counts per reference. The public site contains no FASTA assemblies. Inputs need at least 10,000 valid windows and 100 occupied bins and must fit within 256 MiB uncompressed.

## Sources

The reference set combines the [collection described by Zheng et al.](https://www.nature.com/articles/s41467-026-78314-1) and [associated data record](https://doi.org/10.5281/zenodo.17927643) with additional genomes from the [Genome Taxonomy Database](https://gtdb.ecogenomic.org/), release 226. See [Methods and citations](https://jagadrupa.github.io/DesulfoBase/#methods) for curation details. The browser distributes derived annotations, public accession metadata and aggregate summaries. Sequence data remain with their source archives. Source terms apply.

## Local use

Serve this folder over HTTP, for example with `python3 -m http.server 8000 --bind 127.0.0.1`, then open [the local browser](http://127.0.0.1:8000/). The catalogue uses the browser's built-in gzip decompression. No build or database server is required.
