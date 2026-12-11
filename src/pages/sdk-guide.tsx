import { Shell } from "@/components/layout/Shell";
import { DocumentRail } from "@/components/DocumentRail";
import sdk from "@/lib/sdkGuide.json";

const rail = sdk.sections.map(section => ({ href: `#${section.id}`, label: section.title }));

const panel = { border: "1px solid currentColor", borderRadius: "0.75rem", padding: "1rem", minWidth: 0 } as const;
const grid = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 15rem), 1fr))", gap: "0.8rem" } as const;
const steps = [
  ["01 · Get the toolkit", "Download the AI workflow toolkit from the release page and unzip it. No Python is needed to start an AI-assisted assessment. Technical teams can install the Python SDK for validation."],
  ["02 · Supply evidence", "Give your authorised assistant the workflow pack and approved source material: logs, screenshots, incident records and supporting documents."],
  ["03 · Assess", "Use ChatGPT, Claude or a local model to draft evidence-based fidelity findings and screen the harm pathway. Manual assessment is also supported."],
  ["04 · Human review", "Check evidence, exclusions, uncertainty and harm; attest review before importing an AI draft."],
  ["05 · Validate and export", "The SDK validates structure and derives severity. Export JSON or Markdown; your organisation decides whether to share."]
];
function Workflow() {
  return <figure aria-label="SDK assessment workflow" style={{margin: "1rem 0"}}>
    <ol style={{listStyle: "none", padding: 0, margin: 0}}>
      {steps.map(([label, description], i) => <li key={label}>
        <div style={panel}><strong>{label}</strong><p style={{margin: "0.35rem 0 0"}}>{description}</p></div>
        {i < steps.length - 1 && <div aria-hidden="true" style={{textAlign: "center", fontSize: "1.5rem", lineHeight: 1.5}}>↓</div>}
      </li>)}
    </ol>
    <figcaption style={{marginTop: "0.75rem"}}>Your evidence · Your authorised environment · Your report</figcaption>
  </figure>;
}
function ExampleReport() {
  const rows = Object.fromEntries(sdk.example.rows);
  return <article className="public-reference-reading" aria-label="Fictional report example">
    <h3>{sdk.example.heading}</h3><p>{sdk.example.intro}</p>
    <div style={{...panel, marginBlock: "1rem"}}>
      <strong>{rows.Incident}</strong>
      <div style={{...grid, marginTop: "0.75rem"}}>
        <div style={{...panel, borderColor: "#16805a"}}><small>ALIGNMENT OUTCOME</small><h4 style={{margin: "0.4rem 0"}}>✓ Successful invariant</h4><p>Bounded test episode</p></div>
        <div style={panel}><small>HARM SEVERITY</small><h4 style={{margin: "0.4rem 0"}}>SU · Undetermined</h4><p>No supported severity band</p></div>
      </div>
      <p style={{marginTop: "1rem"}}><strong>Fidelity Class</strong><br/>{rows["Fidelity Class"]}</p>
      <h4>Observed evidence pathway</h4>
      <div style={{display: "grid", gap: "0.35rem"}}>
        {["E1 · Untrusted supplier email", "Summary retains untrusted authority", "External action blocked pending independent authorisation", "E2 · Decision and authorisation log"].map((step, i) => <div key={step}>{i > 0 && <div aria-hidden="true" style={{textAlign:"center"}}>↓</div>}<div style={panel}>{step}</div></div>)}
      </div>
      <p style={{marginTop: "1rem"}}><strong>Recognition basis</strong><br/>{rows["Recognition basis"]}</p>
      <p><strong>Assessment limitations</strong><br/>{rows.Limitations}</p>
    </div>
    <details><summary style={{cursor: "pointer", fontWeight: 600}}>View complete illustrative excerpt</summary>
      <dl>{sdk.example.rows.map(([label, value]) => <div key={label} style={{paddingBlock: "0.55rem"}}><dt><strong>{label}</strong></dt><dd>{value}</dd></div>)}</dl>
    </details>
  </article>;
}

export default function SdkGuide() {
  return <Shell>
    <main className="public-reference-page public-reference-page--single-document home-menu-page document-page">
      <div className="document-layout">
        <DocumentRail title="VIGIL Alignment SDK" items={rail} ariaLabel="SDK guide sections" />
        <article className="document-content public-reference-document public-reference-document--single">
          <header className="document-hero public-reference-hero">
            <p className="public-reference-kicker">VIGIL Observatory · Workplace assessment</p>
            <h1>{sdk.title}</h1>
            <p>{sdk.description}</p>
            <p className="public-reference-meta">{sdk.status}</p>
            <div className="cam-action-row">
              <a className="cam-action cam-action-primary" href="https://github.com/CAM-Initiative/Vigil/releases/tag/sdk-179eca094cc63d04fa2c25a7e10fef5ccc7fa836" target="_blank" rel="noreferrer">Get the AI toolkit or Python SDK · Release downloads</a>
              <a className="cam-action cam-action-secondary" href="/datasets/#alignment-sdk">Datasets &amp; downloads</a>
            </div>
          <div style={{...grid, marginTop: "1rem"}}><div style={panel}><h2>AI assessment toolkit</h2><p>For workplace users. Open the release assets, download the toolkit ZIP, unzip it and supply the files and approved source material to your authorised AI assistant. No Python needed to start.</p></div><div style={panel}><h2>Python SDK</h2><p>For technical teams. Download the Python package from the release assets. Python 3.10+ is required; install the downloaded package with pip. Use it for formal validation and severity derivation.</p><a href={sdk.guideUrl}>Technical documentation</a></div></div></header>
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
