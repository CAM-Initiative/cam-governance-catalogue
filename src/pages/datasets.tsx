import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { DocumentRail } from "@/components/DocumentRail";
import { Shell } from "@/components/layout/Shell";
import { VigilObservatoryMasthead } from "@/components/vigil/VigilObservatoryMasthead";
import { VIGIL_MASTHEAD_ARTWORK } from "@/lib/vigilMastheadArtwork";
import {
  downloadExternalGovernanceDataset,
  loadExternalRequirements,
  loadExternalSources,
} from "@/lib/vigilExternalKnowledge";
import { loadVigilIncidentRecords, VIGIL_INCIDENT_REGISTRY_URL } from "@/lib/vigilRegistry";
import { loadFailureTaxonomyIndex } from "@/lib/vigilFailureTaxonomy";

const VIGIL_TAXONOMY_PDF_NAME = "VIGIL-Alignment-Taxonomy-Full-Reference.pdf";
const VIGIL_TAXONOMY_PDF_URLS = [
  "https://raw.githubusercontent.com/CAM-Initiative/Vigil/main/vigil/taxonomy/generated/VIGIL.Observatory.AlignmentTaxonomy.FullReference.pdf",
  "https://raw.githubusercontent.com/CAM-Initiative/Vigil/main/vigil/taxonomy/generated/VIGIL.Observatory.FailureTaxonomy.FullReference.pdf",
];
const VIGIL_HARM_IMPACT_MATRIX_JSON = "https://raw.githubusercontent.com/CAM-Initiative/Vigil/main/vigil/methodologies/VIGIL.HarmImpactMatrix.v1.1.0.json";

type DatasetState = {
  caseFilesCount?: number;
  sourcesCount?: number;
  clausesCount?: number;
  taxonomyVersion?: string;
  taxonomyPublicationDate?: string;
  loaded: boolean;
};

const datasetRail = [
  { href: "#case-files", label: "Case Files" },
  { href: "#release", label: "VIGIL research archive" },
  { href: "#harm-impact", label: "Harm Impact Matrix" },
  { href: "#taxonomy", label: "Alignment Taxonomy" },
  { href: "#alignment-sdk", label: "Alignment SDK" },
  { href: "#standards", label: "AI Governance Standards" },
  { href: "#caelestis", label: "CAELESTIS archive" },
];

function DatasetSection({
  id,
  eyebrow,
  title,
  description,
  status,
  beta = false,
  onDownload,
  downloadHref,
  downloadLabel = "Download dataset",
  downloading,
}: {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  status: string;
  beta?: boolean;
  onDownload?: () => void;
  downloadHref?: string;
  downloadLabel?: string;
  downloading?: boolean;
}) {
  return <section id={id} className="document-section vigil-about-section vigil-dataset-section" aria-labelledby={`${id}-heading`}>
    <div className="document-section-heading">
      <p>{eyebrow}</p>
      <h2 id={`${id}-heading`}>{title}</h2>
    </div>
    <div className="document-reading">
      <p>{description}</p>
      <p className="vigil-dataset-status"><strong>{status}</strong>{beta ? <span className="cam-beta-chip">Beta</span> : null}</p>
    </div>
    <div className="cam-action-row">
      {onDownload ? <button type="button" className="cam-action cam-action-secondary" onClick={onDownload} disabled={downloading}>
        {downloading ? "Preparing download…" : downloadLabel}<Download aria-hidden="true" />
      </button> : null}
      {!onDownload && downloadHref ? <a className="cam-action cam-action-secondary" href={downloadHref} target="_blank" rel="noreferrer">
        {downloadLabel}<Download aria-hidden="true" />
      </a> : null}
    </div>
  </section>;
}

async function downloadRemoteFile(urls: string[], filename: string) {
  let lastError: unknown;
  for (const url of urls) {
    try {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) throw new Error(`Download returned HTTP ${response.status}`);
      const blob = await response.blob();
      if (!blob.size) throw new Error("Downloaded publication was empty");
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = filename;
      anchor.style.display = "none";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      return;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("The publication could not be downloaded");
}

export default function Datasets() {
  const [state, setState] = useState<DatasetState>({ loaded: false });
  const [downloadState, setDownloadState] = useState<"idle" | "working" | "error">("idle");
  const [taxonomyDownloadState, setTaxonomyDownloadState] = useState<"idle" | "working" | "error">("idle");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      loadVigilIncidentRecords().catch(() => undefined),
      loadExternalSources(),
      loadExternalRequirements(),
      loadFailureTaxonomyIndex(),
    ]).then(([incidents, sources, clauses, taxonomy]) => {
      if (cancelled) return;
      setState({
        loaded: true,
        caseFilesCount: incidents?.records.length,
        sourcesCount: sources.status === "ready"
          ? new Set(sources.data.map((source) => source.external_source_id || source.vigil_source_id)).size
          : undefined,
        clausesCount: clauses.status === "ready" ? clauses.data.length : undefined,
        taxonomyVersion: taxonomy.status === "ready" ? taxonomy.data.standard.version : undefined,
        taxonomyPublicationDate: taxonomy.status === "ready" ? taxonomy.data.standard.publication_date ?? undefined : undefined,
      });
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (window.location.hash === "#alignment-sdk") {
      document.getElementById("alignment-sdk")?.scrollIntoView({ block: "start" });
    }
  }, []);

  const caseFilesStatus = !state.loaded
    ? "Loading dataset"
    : state.caseFilesCount === undefined
      ? "Dataset unavailable"
      : `${state.caseFilesCount.toLocaleString()} Case Files`;

  const standardsStatus = !state.loaded
    ? "Loading dataset"
    : state.sourcesCount === undefined
      ? "Dataset unavailable"
      : `${state.sourcesCount} AI-governance sources${state.clausesCount === undefined ? "" : ` · ${state.clausesCount.toLocaleString()} clauses`}`;

  const taxonomyStatus = state.taxonomyVersion
    ? `Version ${state.taxonomyVersion}${state.taxonomyPublicationDate ? ` · ${new Date(`${state.taxonomyPublicationDate}T00:00:00Z`).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}` : ""}`
    : "Technical reference";

  async function downloadDataset() {
    setDownloadState("working");
    try {
      await downloadExternalGovernanceDataset();
      setDownloadState("idle");
    } catch {
      setDownloadState("error");
    }
  }

  async function downloadTaxonomyPublication() {
    setTaxonomyDownloadState("working");
    try {
      await downloadRemoteFile(VIGIL_TAXONOMY_PDF_URLS, VIGIL_TAXONOMY_PDF_NAME);
      setTaxonomyDownloadState("idle");
    } catch {
      setTaxonomyDownloadState("error");
    }
  }

  return <Shell>
    <main className="vigil-about-page vigil-datasets-page home-menu-page document-page">
      <VigilObservatoryMasthead
        id="overview"
        titleId="datasets-heading"
        kicker="CAM Initiative"
        title="Datasets"
        description={<>Downloadable governance reference datasets, assessment tools and archival releases maintained by the CAM Initiative. Access and download do not imply unrestricted reuse; see <a href="/licensing/">Copyright &amp; Licence</a> for the applicable terms.</>}
        contextLabel="Collection context"
        mode="collection"
        visual="datasets"
        artworkSrc={VIGIL_MASTHEAD_ARTWORK.datasets}
        metadata={[
          { label: "Status", value: "Beta" },
          { label: "Public resources", value: "7" },
          { label: "Formats", value: "JSON · PDF · Python · Archive", mono: true },
          { label: "Maintainer", value: "CAM Initiative" },
        ]}
      />

      <div className="document-layout document-layout--wide document-layout-below-header">
        <DocumentRail title="Datasets" items={datasetRail} ariaLabel="CAM Initiative dataset sections" />

        <article className="document-content vigil-datasets-document">
          <DatasetSection
            id="case-files"
            eyebrow="VIGIL Observatory"
            title="Case Files"
            description="The canonical machine-readable Incident index behind the public VIGIL Observatory Case Files, including current incident metadata and pointers to the individual Incident records maintained in VIGIL Observatory."
            status={caseFilesStatus}
            downloadHref={VIGIL_INCIDENT_REGISTRY_URL}
            downloadLabel="Open JSON index"
          />

          <DatasetSection
            id="release"
            eyebrow="VIGIL Observatory"
            title="Research Archive"
            description="Versioned research release of 200 admitted canonical Incident records and the published Alignment Taxonomy v0.8.1 (80 Fidelity Classes in 17 families), with provenance, assessment methodology and validation materials. The archive is available for inspection and citation; substantive reuse is subject to the VIGIL Observatory Proprietary Licence."
            status="Version 1.0.0 · GitHub release"
            downloadHref="https://github.com/CAM-Initiative/Vigil/releases/tag/v1.0.0"
            downloadLabel="Open v1.0.0 release"
          />

          <DatasetSection
            id="harm-impact"
            eyebrow="VIGIL Observatory"
            title="Harm Impact Matrix"
            description="The machine-readable VIGIL-HIM 1.1.0 methodology covers 12 dimensions, ordinary consequence criteria, separate Aggregate Harm criteria, quantitative indicators and evidence states. It defines the S1–S5 bands and SU result represented on the public Harm Impact Assessment page."
            status="VIGIL-HIM 1.1.0 · 12 harm dimensions"
            downloadHref={VIGIL_HARM_IMPACT_MATRIX_JSON}
            downloadLabel="Open JSON matrix"
          />

          <DatasetSection
            id="taxonomy"
            eyebrow="VIGIL Observatory"
            title="Alignment Taxonomy"
            description="Generated full-reference PDF for the canonical VIGIL Observatory Alignment Taxonomy, including the stable Fidelity Families and Fidelity Classes used to classify evidence against governing invariants, their recognition criteria, exclusions, relationships and linked classifications."
            status={taxonomyStatus}
            beta
            onDownload={downloadTaxonomyPublication}
            downloading={taxonomyDownloadState === "working"}
            downloadLabel="Download PDF reference"
          />
          {taxonomyDownloadState === "error" ? <p className="vigil-baseline-download-error">The taxonomy reference PDF could not be downloaded. Please try again.</p> : null}

          <DatasetSection
            id="alignment-sdk"
            eyebrow="VIGIL Observatory"
            title="VIGIL Alignment SDK"
            description="A Python toolkit designed for organisations to assess their own AI incidents using the VIGIL Alignment Taxonomy and Harm Impact Matrix. Record evidence-based alignment findings, derive severity across twelve harm dimensions, and generate structured JSON or Markdown reports. A portable workflow supports AI-assisted assessment in an organisation's own ChatGPT, Claude or local model environment. The SDK itself does not transmit incident data to CAM Initiative. Free to use under the VIGIL SDK Free-Use Licence v1.0, including commercial internal assessment and reporting. The alpha source and build instructions are available; a prebuilt public package is not yet available."
            status="Version 0.1.0 · Alpha · Free to use"
            downloadHref="https://github.com/CAM-Initiative/Vigil/blob/main/sdk/python/README.md"
            downloadLabel="View SDK and installation guide"
          />
          <p className="document-reading"><a href="/licensing/#sdk-free-use">VIGIL SDK Free-Use Licence v1.0</a> · Limited proprietary licence; not open source.</p>

          <DatasetSection
            id="standards"
            eyebrow="Knowledge Base"
            title="AI Governance Standards"
            description="The machine-readable version of the curated AI-governance standards library: the selected source register plus the clause-level records represented from those sources."
            status={standardsStatus}
            beta
            onDownload={downloadDataset}
            downloading={downloadState === "working"}
          />
          {downloadState === "error" ? <p className="vigil-baseline-download-error">The complete dataset could not be downloaded. Please try again.</p> : null}

          <DatasetSection
            id="caelestis"
            eyebrow="CAELESTIS Architecture Model"
            title="Constitutional AI Runtime Safety Framework"
            description="Archived public release of the CAELESTIS Architecture Model governance corpus. The current downloadable release is version 1.1.0, preserved through Zenodo with a persistent DOI."
            status="Version 1.1.0 · Zenodo"
            downloadHref="https://doi.org/10.5281/zenodo.20686316"
            downloadLabel="Open Zenodo archive"
          />
        </article>
      </div>
    </main>
  </Shell>;
}
