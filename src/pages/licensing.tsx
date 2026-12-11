import { type ReactNode, useState } from "react";
import { Check, Copy } from "lucide-react";
import { DocumentRail } from "@/components/DocumentRail";
import { Shell } from "@/components/layout/Shell";

const citation = "O’Rourke, M. V. (2026). VIGIL Observatory. CAM Initiative. https://cam-initiative.org";

const licensingRail = [
  { href: "#ownership", label: "Publisher, author and licensor" },
  { href: "#vigil-materials", label: "VIGIL Observatory materials" },
  { href: "#licence-instrument", label: "Licence instrument" },
  { href: "#sdk-free-use", label: "VIGIL SDK Free-Use Licence" },
  { href: "#third-party-sources", label: "Third-party sources" },
  { href: "#permissions", label: "Permissions" },
  { href: "#citation", label: "Suggested citation" },
];

function ReferenceSection({ id, number, eyebrow, title, children }: { id: string; number: string; eyebrow: string; title: string; children: ReactNode }) {
  return <section id={id} className="document-section public-reference-section">
    <div className="document-section-heading">
      <p>{number} · {eyebrow}</p>
      <h2>{title}</h2>
    </div>
    <div className="public-reference-section-body">{children}</div>
  </section>;
}

function CopyCitation() {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(citation);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return <button className="cam-action cam-action-secondary cam-action-compact" type="button" onClick={copy} aria-label="Copy VIGIL Observatory citation">
    {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
    {copied ? "Copied" : "Copy citation"}
  </button>;
}

export default function Licensing() {
  return <Shell>
    <main className="public-reference-page public-reference-page--single-document home-menu-page document-page">
      <div className="document-layout">
        <DocumentRail title="Copyright & Licence" items={licensingRail} ariaLabel="Copyright and licence sections" />

        <article className="document-content public-reference-document public-reference-document--single">
          <header className="document-hero public-reference-hero">
            <p className="public-reference-kicker">CAM Initiative</p>
            <h1>Copyright &amp; Licence</h1>
            <p>Public access supports inspection, citation, research reference and public-interest discussion. It does not make VIGIL Observatory or other CAM Initiative materials open-licensed. The VIGIL Alignment SDK has a specific free-use licence for incident assessment and reporting.</p>
            <p className="public-reference-meta">© 2026 CAM Initiative. All rights reserved.</p>
          </header>

          <ReferenceSection id="ownership" number="01" eyebrow="Ownership" title="Publisher, author and licensor">
            <div className="public-reference-list">
              <article><div><p>Publisher / licensor</p><h3>Phoenix Covenant Pty Ltd trading as CAM Initiative</h3></div><p>Copyright ownership and licensing authority for VIGIL Observatory and other CAM Initiative materials sit with the company to the extent those rights subsist.</p></article>
              <article><div><p>Author / maintainer</p><h3>Dr Michelle O&apos;Rourke</h3></div><p>Authorship and scholarly citation remain attributed to Dr Michelle O&apos;Rourke where appropriate. Corporate copyright ownership does not replace author attribution.</p></article>
            </div>
          </ReferenceSection>

          <ReferenceSection id="vigil-materials" number="02" eyebrow="VIGIL Observatory" title="Publicly inspectable proprietary governance material">
            <div className="public-reference-reading">
              <p>The VIGIL Observatory Alignment Taxonomy, Incident records, taxonomy structures, Fidelity Families, Fidelity Classes, names, definitions, invariants, recognition criteria, classification boundaries, relationships, explanatory prose, schemas, indexes, structured arrangements, compilations and generated publications are proprietary VIGIL Observatory Materials where original rights are owned or controlled by CAM Initiative.</p>
              <p><strong>Citation, reference and linking are permitted and encouraged.</strong> Limited quotation is permitted to the extent allowed by applicable law. Citations should clearly attribute <strong>Dr Michelle O&apos;Rourke, CAM Initiative, VIGIL Observatory</strong> and, where relevant, identify the taxonomy version, Incident or record ID and canonical URL.</p>
              <p>Except as expressly permitted by the VIGIL SDK Free-Use Licence, public access does not grant permission to reproduce substantial parts of VIGIL Observatory, redistribute or republish it, adapt or translate it, create derivative works, systematically extract or reconstruct the corpus, incorporate it into another taxonomy, framework, product, dataset, API or service, or otherwise make substantive commercial or non-commercial reuse without prior written permission.</p>
              <p>Outside the SDK-specific grant, use of VIGIL Observatory Materials for machine-learning training, fine-tuning, evaluation, benchmarking, retrieval or RAG systems, dataset construction, synthetic-data generation, automated classification, or AI-system development or improvement requires prior written permission.</p>
              <p>No licence is granted by implication, estoppel, public availability, website access or repository access. These restrictions apply only to rights owned or controlled by CAM Initiative and do not limit fair dealing, fair use or other non-waivable legal exceptions.</p>
            </div>
          </ReferenceSection>

          <ReferenceSection id="licence-instrument" number="03" eyebrow="Licence instrument" title="VIGIL Observatory Proprietary Licence">
            <div className="public-reference-reading">
              <p>The <strong>VIGIL Observatory Proprietary Licence</strong> is the controlling licence instrument for VIGIL Observatory Materials, except within the express grant of the VIGIL SDK Free-Use Licence.</p>
              <p>The CAM Initiative website repository does not maintain a separate website or interface licence. Its <code>LICENSE.md</code> is intentionally a pointer to the VIGIL Observatory licence and does not grant additional permissions.</p>
              <p>Website source code, interface assets and other CAM Initiative materials outside the scope of the VIGIL Observatory Proprietary Licence remain all rights reserved unless a specific notice expressly states otherwise.</p>
              <p><a href="https://github.com/CAM-Initiative/Vigil/blob/main/LICENSE.md" target="_blank" rel="noreferrer">Read the VIGIL Observatory Proprietary Licence →</a></p>
            </div>
          </ReferenceSection>

          <ReferenceSection id="sdk-free-use" number="04" eyebrow="VIGIL Alignment SDK" title="VIGIL SDK Free-Use Licence v1.0">
            <div className="public-reference-reading">
              <p><strong>Free to use for incident assessment and reporting; proprietary, not open source.</strong> The SDK-specific licence permits personal, academic, government and commercial use of the official SDK and its embedded Alignment Taxonomy and Harm Impact Matrix. Organisations may integrate it into internal workflows, use their own authorised AI assistants, and publish their own assessment reports with attribution, version provenance and limitations.</p>
              <p>No registration, licence fee or compulsory incident submission is required. Third-party AI provider fees and data handling terms remain the user's responsibility. Provider processing is limited to the permitted assessment purpose; model training and unrelated reuse are not authorised.</p>
              <p>Redistribution, resale, white-labelling, derivative taxonomies, incorporation into products for resale, unrelated retrieval and model training require separate permission. The licence does not extend to the Observatory incident corpus or third-party source material, nor does it grant certification, endorsement or new reliance rights.</p>
              <p><a href="https://github.com/CAM-Initiative/Vigil/blob/main/sdk/python/SDK-LICENCE.md" target="_blank" rel="noreferrer">Read the VIGIL SDK Free-Use Licence v1.0 →</a> · <a href="/datasets/#alignment-sdk">View the SDK and installation guide</a></p>
            </div>
          </ReferenceSection>

          <ReferenceSection id="third-party-sources" number="05" eyebrow="Third-party sources" title="Source material keeps its own rights">
            <div className="public-reference-reading">
              <p>VIGIL Observatory references third-party articles, papers, standards, government publications, provider material, screenshots, platform outputs and other evidence. Those materials remain subject to the rights and licence terms of their respective owners.</p>
              <p>A VIGIL Observatory citation or evidence link does not transfer third-party rights to CAM Initiative and does not grant permission to reproduce the underlying source.</p>
            </div>
          </ReferenceSection>

          <ReferenceSection id="permissions" number="06" eyebrow="Permissions" title="Licence enquiries">
            <div className="public-reference-reading">
              <p>For use outside the SDK free-use grant, including substantive commercial reuse, model-training or evaluation use, bulk extraction, paid integration, derivative taxonomy work, sublicensing or other permissions beyond public access, citation and reference, contact <a href="mailto:research@cam-initiative.org">research@cam-initiative.org</a>.</p>
              <p>The linked proprietary licence and SDK-specific free-use licence control their respective scopes. This page summarises those instruments and does not expand their permissions.</p>
            </div>
          </ReferenceSection>

          <ReferenceSection id="citation" number="07" eyebrow="Citation" title="Suggested general citation">
            <div className="public-reference-reading">
              <div className="vigil-about-citation-card">
                <div><p>{citation}</p></div>
                <CopyCitation />
              </div>
              <p>For a specific Incident or taxonomy entry, identify the relevant VIGIL Observatory record ID or taxonomy version and use the canonical URL. Citation, reference and linking are permitted; substantive reuse is governed by the applicable licence.</p>
            </div>
          </ReferenceSection>
        </article>
      </div>
    </main>
  </Shell>;
}
