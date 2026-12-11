import { useEffect, useState } from "react";
import { Shell } from "@/components/layout/Shell";
import { DocumentRail } from "@/components/DocumentRail";
import sdk from "@/lib/sdkGuide.json";

const rail = [{ href: "#downloads", label: "Downloads and installation" }, ...sdk.sections.map(section => ({ href: `#${section.id}`, label: section.title }))];

const steps = [
  ["01 · Get the toolkit", "Download the AI workflow toolkit ZIP and unzip it. No Python is needed to start an AI-assisted assessment. Technical teams can install the Python SDK for validation."],
  ["02 · Supply evidence", "Give your authorised assistant the workflow pack and approved source material: logs, screenshots, incident records and supporting documents."],
  ["03 · Assess", "Use ChatGPT, Claude or a local model to draft evidence-based fidelity findings and screen the harm pathway. Manual assessment is also supported."],
  ["04 · Human review", "Check evidence, exclusions, uncertainty and harm; attest review before importing an AI draft."],
  ["05 · Validate and export", "The SDK validates structure and derives severity. Export JSON or Markdown; your organisation decides whether to share."]
];
function Workflow() {
  return <figure aria-label="SDK assessment workflow">
    <ol className="about-method-list">
      {steps.map(([label, description], i) => <li key={label}>
        <span className="about-method-number">{String(i + 1).padStart(2, "0")}</span>
        <div><h3>{label.replace(/^\d+ · /, "")}</h3><p>{description}</p></div>
      </li>)}
    </ol>
  </figure>;
}
function ExampleReport() {
  return <article className="document-reading" aria-label="Example assessment">
    <h3>{sdk.example.heading}</h3><p>{sdk.example.intro}</p>
    <dl>{sdk.example.rows.map(([label, value]) => <div key={label}>
      <dt><strong>{label}</strong></dt><dd><p>{value}</p></dd>
    </div>)}</dl>
  </article>;
}

// The release manifest is uploaded only after public package verification.
function useVerifiedRelease() {
  const [release, setRelease] = useState(sdk.release);
  useEffect(() => {
    const controller = new AbortController();
    fetch("https://api.github.com/repos/CAM-Initiative/Vigil/releases?per_page=100", { signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error("Release lookup unavailable"); return response.json(); })
      .then((items: unknown) => {
        if (!Array.isArray(items)) return;
        const candidates = items.flatMap(item => {
          if (!item || item.draft || typeof item.tag_name !== "string" || !/^sdk-v\d+\.\d+\.\d+a\d+$/.test(item.tag_name) || !Array.isArray(item.assets)) return [];
          const version = item.tag_name.slice(5);
          const base = "https://github.com/CAM-Initiative/Vigil/releases/download/" + item.tag_name + "/";
          const asset = (name: string) => item.assets.find((a: {name?: string; browser_download_url?: string; state?: string; digest?: string}) =>
            a.name === name && a.browser_download_url === base + name && a.state === "uploaded" && /^sha256:[0-9a-f]{64}$/.test(a.digest ?? ""))?.browser_download_url;
          const toolkit = asset("vigil-ai-toolkit.zip"), python = asset("vigil_sdk-" + version + "-py3-none-any.whl"), manifest = asset("release-manifest.json"), checksums = asset("SHA256SUMS.txt");
          return toolkit && python && manifest && checksums ? [{version, toolkit, python, manifest, checksums}] : [];
        });
        const rank = (version: string) => version.split(/[.a]/).map(Number);
        const compare = (a: string, b: string) => { const x = rank(a), y = rank(b); for (let i=0;i<4;i++) if(x[i] !== y[i]) return x[i]-y[i]; return 0; };
        candidates.sort((a,b) => compare(b.version,a.version));
        if (candidates[0] && compare(candidates[0].version,sdk.release.version) >= 0 && !controller.signal.aborted) setRelease(candidates[0]);
      }).catch(() => { /* Keep the last verified, bundled release during outages. */ });
    return () => controller.abort();
  }, []);
  return release;
}

export default function SdkGuide() {
  const release = useVerifiedRelease();
  return <Shell>
    <main className="public-reference-page public-reference-page--single-document home-menu-page document-page">
      <div className="document-layout">
        <DocumentRail title="VIGIL Alignment SDK" items={rail} ariaLabel="SDK guide sections" />
        <article className="document-content public-reference-document public-reference-document--single">
          <header className="document-hero public-reference-hero">
            <p className="public-reference-kicker">VIGIL Observatory · Workplace assessment</p>
            <h1>{sdk.title}</h1>
            <p>{sdk.description}</p>
            <p className="public-reference-meta">{sdk.status} · {release.version}</p>
            <p><a href={release.manifest}>Release manifest</a> · <a href={release.checksums}>SHA-256 checksums</a></p>
            <div className="cam-action-row">
              <a className="cam-action cam-action-primary" href={release.toolkit}>Download AI toolkit (ZIP)</a>
              <a className="cam-action cam-action-primary" href={release.python}>Download Python SDK (WHL)</a>
              
            </div>
          </header>
          <section id="downloads" className="document-section vigil-about-section" aria-labelledby="sdk-downloads-heading">
            <div className="document-section-heading"><h2 id="sdk-downloads-heading">Downloads and installation</h2></div>
            <div className="document-reading">
              <h3>AI assessment toolkit</h3>
              <p>Download and extract the ZIP. Supply its files and approved source material to your authorised AI assistant. No Python installation is required to begin.</p>
              <h3>Python SDK</h3>
              <p>Install the prebuilt wheel with Python 3.10 or later. No Git or source build is required. The SDK validates the assessment structure and derives harm severity.</p>
              <p>From your downloads folder, run:</p>
              <p><code style={{overflowWrap: "anywhere"}}>python -m pip install vigil_sdk-{release.version}-py3-none-any.whl</code></p>
              <p><a href={sdk.guideUrl}>Technical documentation</a></p>
            </div>
          </section>
          {sdk.sections.map(section => <section id={section.id} key={section.id} className="document-section public-reference-policy-section">
            <div className="document-section-heading"><h2>{section.title}</h2></div>
            <div className="document-reading">
              <p>{section.body}</p>
              {section.id === "workflow" && <Workflow />}
              {section.items && section.id !== "workflow" && <ul style={{listStyleType: "disc", paddingInlineStart: "1.5rem", marginBlock: "0.75rem"}}>{section.items.map(item => <li key={item} style={{marginBlock: "0.4rem"}}>{item}</li>)}</ul>}
              {section.id === "output" && <ExampleReport />}
              {section.id === "licence" && <p><a href={sdk.licenceUrl} target="_blank" rel="noreferrer">Read the full SDK Free-Use Licence</a> · <a href="/licensing/#sdk-free-use">Copyright &amp; Licence</a></p>}
            </div>
          </section>)}
        </article>
      </div>
    </main>
  </Shell>;
}
