import { DocumentRail } from "@/components/DocumentRail";
import { Shell } from "@/components/layout/Shell";
import { Link } from "wouter";
import engagement from "@/lib/engagement.json";

const rail = engagement.sections.map(section => ({ href: `#${section.id}`, label: section.title }));

export default function Engagement() {
  return <Shell>
    <main className="public-reference-page home-menu-page document-page">
      <div className="document-layout">
        <DocumentRail title="Engagement" items={rail} ariaLabel="Advisory and media engagement sections" />
        <article className="document-content public-reference-document">
          <header className="document-hero public-reference-hero">
            <p className="public-reference-kicker">CAM Initiative</p>
            <h1>{engagement.title}</h1>
            <p>{engagement.intro}</p>
            <p>{engagement.founder}</p>
            <div className="cam-action-row">
              <a className="cam-action cam-action-primary" href={`mailto:${engagement.email}?subject=CAM%20Initiative%20engagement%20enquiry`}>Contact CAM Initiative</a>
            </div>
          </header>
          {engagement.sections.map(section => <section id={section.id} key={section.id} className="document-section public-reference-policy-section">
            <div className="document-section-heading"><h2>{section.title}</h2></div>
            <div className="document-reading">
              <p>{section.body}</p>
              {section.items && <ul className="engagement-expertise-list" style={{listStyleType: "disc", paddingInlineStart: "1.5rem", marginBlock: "0.75rem"}}>{section.items.map(item => <li key={item} style={{marginBlock: "0.4rem"}}>{item}</li>)}</ul>}
              {section.id === "policy-engagement" && <p><Link href="/policy/">Explore policy papers and submissions</Link>.</p>}
              {section.id === "media" && <p><Link href="/observatory/cases/">Explore VIGIL Observatory Case Files</Link> and <Link href="/observatory/alignment-taxonomy/">the Alignment Taxonomy</Link>.</p>}
              {section.id === "contact" && <p><a href={`mailto:${engagement.email}`}>{engagement.email}</a> · <Link href="/privacy/">Privacy Policy</Link></p>}
            </div>
          </section>)}
        </article>
      </div>
    </main>
  </Shell>;
}
