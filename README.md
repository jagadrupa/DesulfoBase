# DesulfoBase: genomic diversity and functional specialisation of *Desulfovibrio* across diverse ecological niches

**Jagadrupa Sahoo** · First author · Manuscript in preparation

[Open DesulfoBase](https://jagadrupa.github.io/DesulfoBase/) · [Compare a genome](https://jagadrupa.github.io/DesulfoBase/abstract.html#compare) · [Interactive abstract](https://jagadrupa.github.io/DesulfoBase/abstract.html) · [One-page PDF](./DesulfoBase-Abstract.pdf)

## Species phylogeny

[![Species phylogeny](./figures/GTDB-R226.svg)](https://jagadrupa.github.io/DesulfoBase/#tree)

[Explore the tree](https://jagadrupa.github.io/DesulfoBase/#tree) · [Full-size tree](./figures/GTDB-R226.svg) · [Graphical abstract](./DesulfoBase-graphical-abstract.svg)

## Abstract

Members of the genus *Desulfovibrio* inhabit animal intestines and a range of environmental niches. To examine how their genetic capacity for motility and sulfur metabolism varies across hosts, we compiled 2,864 genomes from the collection of Zheng and colleagues and the Genome Taxonomy Database (GTDB R226). Quality filtering and clustering at 99.9% average nucleotide identity yielded 2,023 strain representatives spanning 78 species.

Human samples contributed 1,841 genomes but accounted for only 33 species. Across the collection, 1,748 genomes carried a complete predicted sulfate uptake pathway. Two species recovered exclusively from mice showed contrasting profiles. *D.* sp009773975 carried a median of nine flagellin genes per genome and lacked a complete sulfate uptake pathway in all 34 genomes. *D.* sp910575755 carried a median of three flagellin genes, and seven of eight genomes had a complete pathway. In the predominantly human-associated *D. piger*, we detected no flagellin genes, yet 155 of 157 genomes carried the complete pathway.

These differences between two mouse-associated species show that host origin alone cannot explain the distribution of these traits. DesulfoBase places these gene profiles on a species tree and lets users compare the sequence composition of a new genome with the full collection.

## Using a FASTA file

### 1. Choose an assembly

Open [Compare a genome](https://jagadrupa.github.io/DesulfoBase/abstract.html#compare) and select **FASTA file**. Choose one `.fa`, `.fna` or `.fasta` file, optionally compressed with gzip. Select **Compare genome** to run the comparison in your browser.

![FASTA file selected with the Compare genome button below it](./figures/choose-fasta.png)

### 2. Read the ranking

The closest composition matches appear first. Here the example assembly `GCF_948604435.1` already belongs to the collection, so its own profile ranks first with zero distance. Use **Show** to keep one match per species, or download the ranking as **CSV** or **JSON**.

![Ranked references for the example assembly, with a zero distance for the first match](./figures/ranked-references.png)

To try the tool without a file, select **Try a mouse genome**. This example excludes the selected reference itself.

## Browser API and interpretation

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
