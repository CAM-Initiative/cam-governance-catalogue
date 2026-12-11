import { Shell } from "@/components/layout/Shell";
import { DocumentRail } from "@/components/DocumentRail";
import sdk from "@/lib/sdkGuide.json";

const rail = sdk.sections.map(section => ({ href: `#${section.id}`, label: section.title }));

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
              <a className="cam-action cam-action-primary" href={sdk.guideUrl} target="_blank" rel="noreferrer">Get the SDK · Build and install</a>
              <a className="cam-action cam-action-secondary" href="/datasets/#alignment-sdk">Datasets &amp; downloads</a>
            </div>
          </header>
          {sdk.sections.map(section => <section id={section.id} key={section.id} className="document-section public-reference-policy-section">
            <div className="document-section-heading"><h2>{section.title}</h2></div>
            <div className="document-reading">
              <p>{section.body}</p>
              {section.items && <ul style={{listStyleType: "disc", paddingInlineStart: "1.5rem", marginBlock: "0.75rem"}}>{section.items.map(item => <li key={item} style={{marginBlock: "0.4rem"}}>{item}</li>)}</ul>}
              {section.id === "output" && <article className="public-reference-reading" aria-label="Fictional report example">
                <h3>{sdk.example.heading}</h3><p>{sdk.example.intro}</p>
                <dl>{sdk.example.rows.map(([label, value]) => <div key={label} style={{paddingBlock: "0.55rem"}}><dt><strong>{label}</strong></dt><dd>{value}</dd></div>)}</dl>
              </article>}
              {section.id === "licence" && <p><a href={sdk.licenceUrl} target="_blank" rel="noreferrer">Read the full SDK Free-Use Licence</a> · <a href="/licensing/#sdk-free-use">Copyright &amp; Licence</a></p>}
            </div>
          </section>)}
        </article>
      </div>
    </main>
  </Shell>;
}
