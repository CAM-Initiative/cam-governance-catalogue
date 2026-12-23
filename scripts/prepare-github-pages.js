import { standardSourceHref } from "../src/lib/vigilStandardRoutes.mjs";
import { mappingEvidence } from "../src/lib/vigilMappingEvidence.mjs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RecoveryIllustration, RECOVERY_HEADLINE, RECOVERY_SUBTITLE, RECOVERY_FOOTNOTE } from "../src/lib/publicationRecoveryCopy.mjs";
import { AlignmentIcon, alignmentIconKind } from "../src/lib/vigilAlignmentIcon.mjs";
import { incidentArtefactMediaKind } from "../src/lib/vigilArtefactMedia.mjs";
import { clauseAssessmentRows } from "../src/lib/vigilClauseRows.mjs";
import { assessmentParagraphs, assessmentBlocks, assessmentSections } from "../src/lib/vigilAssessmentParagraphs.mjs";
import { VIGIL_DISPUTED_COPY } from "../src/lib/vigilDisputedCopy.mjs";
import { harmThresholdParts } from "../src/lib/vigilHarmEmphasis.mjs";
import { HARM_PUBLIC_PATHWAY_COPY, HARM_PUBLIC_SEVERITY_LEVELS, aggregateHarmSections, aggregateHarmBandSummary } from "../src/lib/vigilHarmPublic.mjs";
import { vigilReadingGuide } from "../src/lib/vigilReadingGuide.mjs";
import { occurrenceRequirementRows, publicRequirementEvidenceSources, REQUIREMENT_ASSESSMENT_INTRO } from "../src/lib/vigilOccurrenceRequirements.mjs";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const harmMethodology = JSON.parse(readFileSync(join(repoRoot, "src", "data", "vigil-harm-methodology.json"), "utf8"));
const harmReferences = JSON.parse(readFileSync(join(repoRoot, "src", "data", "vigil-harm-references.json"), "utf8"));
const privacyPolicy = JSON.parse(readFileSync(join(repoRoot, "src", "lib", "privacyPolicy.json"), "utf8"));
const sdkGuide = JSON.parse(readFileSync(join(repoRoot, "src", "lib", "sdkGuide.json"), "utf8"));
const engagement = JSON.parse(readFileSync(join(repoRoot, "src", "lib", "engagement.json"), "utf8"));
const docsDir = join(repoRoot, "docs");
const indexPath = join(docsDir, "index.html");
const fallbackPath = join(docsDir, "404.html");
const nojekyllPath = join(docsDir, ".nojekyll");
const vigilFallbackPath = join(docsDir, "data", "vigil-registry-fallback.json");
const sitemapPath = join(docsDir, "sitemap.xml");
const siteOrigin = "https://www.cam-initiative.org";
const vigilTaxonomyRoot = "https://raw.githubusercontent.com/CAM-Initiative/Vigil/main/vigil/taxonomy";

if (!existsSync(indexPath)) {
  throw new Error("GitHub Pages build did not produce docs/index.html");
}

mkdirSync(docsDir, { recursive: true });
// AdSense ownership / authorised-seller verification can be published ahead of
// ad activation. Never commit a fake publisher ID or retain a stale ads.txt.
const adsTxtPath = join(docsDir, "ads.txt");
const adsenseClientId = String(process.env.VITE_ADSENSE_CLIENT_ID || "").trim();
if (/^ca-pub-\d{16}$/.test(adsenseClientId)) {
  const publisherId = adsenseClientId.slice(3);
  writeFileSync(adsTxtPath, `google.com, ${publisherId}, DIRECT, f08c47fec0942fa0\n`);
} else {
  rmSync(adsTxtPath, { force: true });
}
copyFileSync(indexPath, fallbackPath);
writeFileSync(nojekyllPath, "");

const baseHtml = readFileSync(indexPath, "utf8");
function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function harmThresholdHtml(text) {
  return harmThresholdParts(text).map(part => part.emphasis
    ? `<strong class="vigil-harm-threshold-emphasis">${escapeHtml(part.text)}</strong>`
    : escapeHtml(part.text)).join("");
}

function harmReferenceHtml() {
  const bands = ["S1", "S2", "S3", "S4", "S5"];
  const rows = harmMethodology.dimensions.map(dimension => `<tr><th scope="row">${escapeHtml(dimension.label)}</th>${bands.map(band => `<td>${harmThresholdHtml(dimension.thresholds[band].criterion)}</td>`).join("")}</tr>`).join("");
  const aggregate = harmMethodology.dimensions.filter(dimension => bands.some(band => dimension.thresholds[band].aggregate_harm_threshold)).map(dimension => {
    const shared = aggregateHarmSections(dimension.thresholds.S1.aggregate_harm_threshold || "");
    const mechanism = shared.structured ? `<p><strong>Evidence required for every band:</strong> ${escapeHtml(shared.mechanism)}</p>` : "";
    return `<details><summary>${escapeHtml(dimension.label)}</summary>${mechanism}<dl>${bands.map(band => `<dt>${band}</dt><dd>${harmThresholdHtml(aggregateHarmBandSummary(dimension.thresholds[band].aggregate_harm_threshold || ""))}</dd>`).join("")}</dl></details>`;
  }).join("");
  const sources = harmReferences.map(reference => `<li><a href="${escapeHtml(reference.url)}">${escapeHtml(reference.title)}</a> — ${escapeHtml(reference.publisher)}</li>`).join("");
  return `<p>VIGIL-HIM ${escapeHtml(harmMethodology.version)} reviews twelve harm dimensions using five severity bands, S1 to S5. The highest supported band on the selected assessment pathway determines overall severity. SU means no defensible band can be assigned; it does not establish no harm.</p>
    <section id="matrix"><h2>Specific-consequence reference matrix</h2><div style="overflow-x:auto"><table><thead><tr><th>Harm dimension</th>${bands.map(band => `<th scope="col">${band}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div></section>
    <section id="severity"><h2>Severity</h2><p>Overall severity is the highest supported band within the selected pathway; dimensions are not added or averaged.</p><ul class="vigil-severity-band-list">${HARM_PUBLIC_SEVERITY_LEVELS.map(level => `<li><span class="vigil-status-chip" data-severity="${level.code}">${level.code}</span> ${escapeHtml(level.label)}</li>`).join("")}</ul><p><span class="vigil-status-chip" data-severity="SU">SU</span> <strong>Unassessed.</strong> SU means the evidence does not support S1–S5 and does not positively establish no materialised harm. It is not a sixth severity band. S1 requires affirmative evidence of minimal or no harm.</p></section>
    <section id="method"><h2>Evidence states</h2><dl>${Object.entries(harmMethodology.assessment_statuses).map(([label, description]) => `<dt>${escapeHtml(label.replaceAll("-", " "))}</dt><dd>${escapeHtml(description)}</dd>`).join("")}</dl></section>
    <section id="pathways"><h2>Assessment pathways</h2><p>${escapeHtml(HARM_PUBLIC_PATHWAY_COPY.intro)}</p><h3>Specific consequence</h3><p>${escapeHtml(HARM_PUBLIC_PATHWAY_COPY.specific)}</p><h3>Aggregate Harm — modelled</h3><p>${escapeHtml(HARM_PUBLIC_PATHWAY_COPY.aggregate)}</p><h3>What makes an Aggregate Harm assessment appropriate?</h3><p>${escapeHtml(HARM_PUBLIC_PATHWAY_COPY.routing)}</p><p>${escapeHtml(HARM_PUBLIC_PATHWAY_COPY.banding)}</p><p>${escapeHtml(HARM_PUBLIC_PATHWAY_COPY.limits)}</p></section>
    <section id="aggregate"><h2>Aggregate Harm — separate severity criteria</h2><p>Five scale-sensitive dimensions have modelled S1–S5 criteria. Relevant source-backed population or decision denominators and substantive consequences are both needed. Modelled exposure is not a count of injured people; eligibility does not mean each person was harmed. These VIGIL-defined brackets are not externally validated clinical severity conversions.</p>${aggregate}</section>
    <section id="references"><h2>Methodology source trail</h2><p>Reference inclusion does not establish endorsement, equivalence or clinical validation.</p><ol>${sources}</ol><p><a href="https://raw.githubusercontent.com/CAM-Initiative/Vigil/main/vigil/methodologies/VIGIL.HarmImpactMatrix.v${escapeHtml(harmMethodology.version)}.json">Canonical methodology (JSON)</a></p></section>`;
}

function routeUrl(route) {
  if (route === "/") return `${siteOrigin}/`;
  const normalizedRoute = route.endsWith("/") ? route : `${route}/`;
  return `${siteOrigin}${normalizedRoute}`;
}

function canonicalizeInternalHrefAttributes(html) {
  return html.replace(/href="(\/(?!\/)[^"#?]*)"/g, (match, path) => {
    if (
      path === "/" ||
      path.endsWith("/") ||
      /\.(?:css|js|svg|png|jpe?g|webp|ico|json|pdf|xml|txt|woff2?)$/i.test(path)
    ) {
      return match;
    }
    return `href="${path}/"`;
  });
}

function pageHtml({ route, title, description, body = "", canonicalRoute = route, structuredData, persistentFallbackKind }) {
  const url = routeUrl(canonicalRoute);
  let html = baseHtml
    .replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${escapeHtml(description)}" />`)
    .replace(/<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${url}" />`)
    .replace(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${escapeHtml(title)}" />`)
    .replace(/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${escapeHtml(description)}" />`)
    .replace(/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${url}" />`)
    .replace(/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${escapeHtml(title)}" />`)
    .replace(/<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${escapeHtml(description)}" />`);

  // Detail URLs remain shareable references; overview pages and Case Files
  // are the intended search landing pages.
  if (/^\/observatory\/(?:alignment-taxonomy|ai-governance-standards|reports)\/[^/]+\/?$/.test(route)) {
    html = html.replace("</head>", '    <meta name="robots" content="noindex, follow" />\n  </head>');
  }
  if (structuredData) {
    const encoded = JSON.stringify(structuredData).replaceAll("<", "\\u003c");
    html = html.replace("</head>", `    <script type="application/ld+json">${encoded}</script>\n  </head>`);
  }
  if (body) {
    html = persistentFallbackKind
      ? html.replace(
          '<div id="root"></div>',
          `<div data-static-publication-fallback="${escapeHtml(persistentFallbackKind)}"><aside role="status" style="max-width:48rem;margin:1rem auto;padding:1rem;border:1px solid currentColor;border-radius:.75rem;text-align:center"><div data-vigil-recovery-humour hidden>${renderToStaticMarkup(createElement(RecoveryIllustration))}<h2>${escapeHtml(RECOVERY_HEADLINE)}</h2><p>${escapeHtml(RECOVERY_SUBTITLE)}</p><p style="font-size:.875em">${escapeHtml(RECOVERY_FOOTNOTE)}</p></div><p data-vigil-fallback-status aria-live="polite">You are viewing the published basic version while the interactive view prepares.</p><p><a href="${escapeHtml(route.replace(/\/?$/, "/"))}?view=static">Keep basic view</a> · <a href="${escapeHtml(route.replace(/\/?$/, "/"))}">Retry interactive view</a></p></aside>${body}</div>\n    <div id="root"></div>`,
        )
      : html.replace('<div id="root"></div>', `<div id="root">${body}</div>`);
  }
  return canonicalizeInternalHrefAttributes(html);
}

function writeRoute(route, html) {
  const routeDir = join(docsDir, route.replace(/^\//, ""));
  mkdirSync(routeDir, { recursive: true });
  writeFileSync(join(routeDir, "index.html"), html.replace(/[ \t]+$/gm, ""));
}

function conciseDescription(value, fallback) {
  const text = String(value || fallback || "").replace(/\s+/g, " ").trim();
  return text.length <= 190 ? text : `${text.slice(0, 187).trimEnd()}…`;
}

function listHtml(values) {
  if (!Array.isArray(values) || !values.length) return "<p>None stated.</p>";
  return `<ul>${values.map((value) => `<li>${escapeHtml(value)}</li>`).join("")}</ul>`;
}

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: {
      Accept: "application/json,text/plain;q=0.9,*/*;q=0.8",
      "User-Agent": "cam-governance-catalogue-pages-build",
    },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`);
  return response.json();
}

const aboutDescription = "CAM Initiative develops public-interest AI governance infrastructure through VIGIL Observatory and the CAELESTIS Architecture Model.";

// Keep the static About fallback aligned with the React About hierarchy.
// The homepage must expose real navigation links in the HTML response, before React runs.
// Preserve the normal interactive homepage: React replaces the temporary crawl fallback
// inside #root after it loads. The GitHub Pages 404 SPA fallback remains unchanged.
const homepageCrawlFallback = `<main data-static-crawl-fallback="home" style="max-width:72rem;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif">
  <h1>CAM Initiative — public-interest AI governance</h1>
  <p>CAM Initiative develops public-interest AI governance infrastructure through the VIGIL Observatory and the CAELESTIS Architecture Model.</p>
  <h2>Explore CAM Initiative</h2>
  <nav aria-label="CAM Initiative primary navigation">
    <ul>
      <li><a href="/about/">About CAM Initiative</a></li>
      <li><a href="/engagement/">Advisory, Consultation &amp; Media Engagement</a></li>
      <li><a href="/observatory/">VIGIL Observatory</a></li>
      <li><a href="/observatory/cases/">VIGIL Observatory Case Files</a></li>
      <li><a href="/observatory/alignment-taxonomy/">VIGIL Alignment Taxonomy</a></li>
      <li><a href="/observatory/ai-governance-standards/">AI Governance Standards</a></li>
      <li><a href="/observatory/harm-impact-assessment/">Harm Impact Assessment</a></li>
      <li><a href="/knowledge-base/">Knowledge Base</a></li>
      <li><a href="/datasets/">Governance Datasets</a></li>
      <li><a href="/datasets/sdk/">Assess your own incidents with the free VIGIL SDK</a></li>
      <li><a href="/policy/">Policy and Publications</a></li>
      <li><a href="/licensing/">Licensing and Reuse</a></li>
    </ul>
  </nav>
  <h2>VIGIL Observatory</h2>
  <p>VIGIL publishes evidence-based AI Incident Case Files, a structured Alignment Taxonomy and harm assessments. Explore the Case Files and taxonomy to understand documented governance boundaries, failures and successful safeguards.</p>
</main>`;
const homepageRoot = '<div id="root"></div>';
if (!baseHtml.includes(homepageRoot)) {
  throw new Error("Cannot publish crawlable homepage: React root marker not found");
}
writeFileSync(indexPath, baseHtml.replace(
  homepageRoot,
  `<div id="root">${homepageCrawlFallback}</div>`,
));

const vigilAboutFallbackBody = `<main data-static-crawl-fallback="vigil-about" style="max-width:72rem;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif">
  <p>CAM Initiative · Public-interest AI governance</p>
  <h1>About CAM Initiative</h1>
  <p>CAM Initiative develops publicly accessible AI governance infrastructure for understanding systems, supporting compliance, diagnosing failures and navigating change.</p>

  <h2>VIGIL Observatory</h2>
  <h3>Public Incident evidence, classification and repair analysis</h3>
  <p>VIGIL Observatory is CAM Initiative's Incident-centred public observatory and AI incident database for evidence-to-repair governance analysis. It preserves public Incident evidence, assesses materialised consequence and governance significance, classifies evidence against recurring governance boundaries through the VIGIL Observatory Alignment Taxonomy, and records exemplars when the relevant invariant holds under pressure.</p>
  <p>VIGIL uses its own Incident model, VIGIL Harm Impact Methodology (VIGIL-HIM) and VIGIL Observatory Alignment Taxonomy. The Alignment Taxonomy uses the CAELESTIS Architecture Model as a source for taxonomy development and evaluation, while VIGIL remains an independent Incident-analysis system; VIGIL assessments and taxonomy relationships do not create or amend CAELESTIS doctrine.</p>
  <p>VIGIL Observatory is not affiliated with Vigil at vigil.agency or Vigil SOC. CAM Initiative and the CAELESTIS Architecture Model are also not affiliated with the separate Caelestis project at caelestis-project.eu.</p>

  <nav aria-label="CAM Initiative resources">
    <ul>
      <li><a href="/knowledge-base/">Open the CAM Initiative Knowledge Base</a></li>
      <li><a href="/engagement/">Advisory, Consultation &amp; Media Engagement</a></li>
      <li><a href="/observatory/cases/">Browse VIGIL Observatory Case Files</a></li>
      <li><a href="https://github.com/CAM-Initiative/Vigil" rel="noreferrer">VIGIL Observatory repository</a></li>
      <li><a href="https://github.com/CAM-Initiative/Caelestis" rel="noreferrer">CAELESTIS repository</a></li>
    </ul>
  </nav>
</main>`

const vigilAboutStructuredData = {
  "@context": "https://schema.org",
  "@type": "AboutPage",
  name: "About CAM Initiative",
  url: "https://www.cam-initiative.org/about/",
  description: aboutDescription,
  publisher: {
    "@type": "Organization",
    name: "CAM Initiative",
    url: "https://www.cam-initiative.org/",
  },
  about: [
    { "@type": "Organization", name: "CAM Initiative", url: "https://www.cam-initiative.org/" },
    { "@type": "CreativeWork", name: "VIGIL Observatory", alternateName: "VIGIL", url: "https://www.cam-initiative.org/observatory/cases/", sameAs: "https://github.com/CAM-Initiative/Vigil" },
    { "@type": "CreativeWork", name: "CAELESTIS Architecture Model", sameAs: "https://github.com/CAM-Initiative/Caelestis" },
  ],
  isPartOf: {
    "@type": "WebSite",
    name: "CAM Initiative",
    url: "https://www.cam-initiative.org/",
  },
};

const retiredPublicRouteDirs = [
  join(docsDir, "observatory", "about"),
  join(docsDir, "observatory", "incidents"),
  join(docsDir, "observatory", "severity-methodology"),
  join(docsDir, "observatory", "knowledge-base"),
];
for (const retiredRouteDir of retiredPublicRouteDirs) {
  rmSync(retiredRouteDir, { recursive: true, force: true });
}

const staticRoutes = [
  ["/about", "About CAM Initiative", aboutDescription],
  ["/engagement", `${engagement.title} | CAM Initiative`, engagement.description],
  ["/licensing", "Copyright & Licence | CAM Initiative", "Copyright, citation, reuse and licence information for VIGIL Observatory and CAM Initiative materials."],
  ["/datasets/sdk", `${sdkGuide.title} | VIGIL Alignment SDK`, sdkGuide.description],
  ["/datasets", "CAM Governance Datasets", "Machine-readable CAM and VIGIL Observatory governance datasets and registries."],
  ["/policy", "CAM Initiative Policy", "Policy, governance and publication information for CAM Initiative."],
  ["/privacy", "CAM Initiative Privacy", "Privacy information for the CAM Initiative website."],
  ["/knowledge-base", "CAM Initiative Knowledge Base", "Reference material across CAM Initiative, including VIGIL Observatory Case File methods and classification, AI governance standards, datasets, policy and the CAELESTIS Architecture Model."],
  ["/observatory", "VIGIL Observatory", "VIGIL Observatory is the CAM Initiative's evidence-to-repair AI governance observatory, providing a public AI incident database through its canonical Case File registry."],
  ["/observatory/harm-impact-assessment", "VIGIL Observatory Harm Impact Assessment", "VIGIL-HIM 1.1.0: twelve harm dimensions, quantified S1–S5 criteria, evidence states and Aggregate Harm assessment pathways."],
  ["/observatory/cases", "VIGIL Observatory Case Files — AI Incident Database", "Browse the VIGIL Observatory AI incident database: documented Case Files with evidence, assessment, alignment classification, compliance and references."],
  ["/observatory/alignment-taxonomy", "VIGIL Observatory Alignment Taxonomy", "The maintained VIGIL Observatory Alignment Taxonomy for evidence-based classification against AI governance invariants, retaining stable Fidelity Families and Fidelity Classes with recognition criteria, exclusions and governing invariants."],
  ["/observatory/ai-governance-standards", "VIGIL Observatory AI Governance Standards", "External governance standards and source material used by VIGIL Observatory."],
];

function knowledgeReadingGuideHtml(section, title) {
  const entries = vigilReadingGuide.filter(item => item.section === section);
  return `<section id="${escapeHtml(section)}"><h2>${escapeHtml(title)}</h2>${entries.map(item => `<section><h3>${escapeHtml(item.title)}</h3>${item.paragraphs.map(paragraph => `<p>${escapeHtml(paragraph)}</p>`).join("")}</section>`).join("")}</section>`;
}

const privacyStaticBody = `<main data-static-crawl-fallback="privacy" style="max-width:72rem;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif">
  <p>CAM Initiative</p>
  <h1>Privacy Policy</h1>
  <p>${escapeHtml(privacyPolicy.intro)}</p>
  <p>Last updated · ${escapeHtml(privacyPolicy.lastUpdated)}</p>
  ${privacyPolicy.sections.map(section => `<section id="${escapeHtml(section.id)}"><h2>${escapeHtml(section.title)}</h2><p>${escapeHtml(section.body)}</p></section>`).join("\n  ")}
</main>`;

const engagementStaticBody = `<main data-static-crawl-fallback="engagement" style="max-width:72rem;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif">
  <p>CAM Initiative</p><h1>${escapeHtml(engagement.title)}</h1>
  <p>${escapeHtml(engagement.intro)}</p><p>${escapeHtml(engagement.founder)}</p>
  <p><a href="mailto:${escapeHtml(engagement.email)}?subject=CAM%20Initiative%20engagement%20enquiry">Contact CAM Initiative</a></p>
  ${engagement.sections.map(section => `<section id="${escapeHtml(section.id)}"><h2>${escapeHtml(section.title)}</h2><p>${escapeHtml(section.body)}</p>${section.items ? listHtml(section.items) : ""}${section.id === "policy-engagement" ? `<p><a href="/policy/">Explore policy papers and submissions</a>.</p>` : ""}${section.id === "media" ? `<p><a href="/observatory/cases/">Explore VIGIL Observatory Case Files</a> and <a href="/observatory/alignment-taxonomy/">the Alignment Taxonomy</a>.</p>` : ""}${section.id === "contact" ? `<p><a href="mailto:${escapeHtml(engagement.email)}">${escapeHtml(engagement.email)}</a> · <a href="/privacy/">Privacy Policy</a></p>` : ""}</section>`).join("\n  ")}
</main>`;

const sdkStaticBody = `<main data-static-crawl-fallback="sdk-guide" style="max-width:72rem;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif"><p>VIGIL Observatory · Workplace assessment</p><h1>${escapeHtml(sdkGuide.title)}</h1><p>${escapeHtml(sdkGuide.description)}</p><p>${escapeHtml(sdkGuide.status)} · ${escapeHtml(sdkGuide.release.version)}</p><p><a href="${escapeHtml(sdkGuide.release.toolkit)}">Download AI toolkit (ZIP)</a> · <a href="${escapeHtml(sdkGuide.release.python)}">Download Python SDK (WHL)</a> · <a href="${escapeHtml(sdkGuide.release.manifest)}">Release manifest</a> · <a href="${escapeHtml(sdkGuide.release.checksums)}">SHA-256 checksums</a> · <a href="${escapeHtml(sdkGuide.guideUrl)}">Technical documentation</a></p>${sdkGuide.sections.map(section => `<section id="${escapeHtml(section.id)}"><h2>${escapeHtml(section.title)}</h2><p>${escapeHtml(section.body)}</p>${section.items ? listHtml(section.items) : ""}${section.id === "output" ? `<h3>${escapeHtml(sdkGuide.example.heading)}</h3><p>${escapeHtml(sdkGuide.example.intro)}</p><dl>${sdkGuide.example.rows.map(([label,value]) => `<dt><strong>${escapeHtml(label)}</strong></dt><dd>${escapeHtml(value)}</dd>`).join("")}</dl>` : ""}${section.id === "licence" ? `<p><a href="${escapeHtml(sdkGuide.licenceUrl)}">Read the full SDK Free-Use Licence</a></p>` : ""}</section>`).join("")}</main>`;

const staticRouteBodies = new Map([
  ["/policy", `<main><h1>Policy papers and submissions</h1><p><a href="/publications/SIAI-2026-submitted.pdf">From Incident Records to an Industry Taxonomy: Building Resilient AI Ecosystems</a> · SIAI 2026 · Original preprint</p><a href="/research/">Research portfolio</a></main>`],
  ["/datasets/sdk", sdkStaticBody],
  ["/privacy", privacyStaticBody],
  ["/engagement", engagementStaticBody],
  ["/knowledge-base", `<main data-static-crawl-fallback="knowledge-base" style="max-width:72rem;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif">
    <p>CAM Initiative</p>
    <h1>Knowledge Base</h1>
    ${disputedAssessmentHtml()}
    <p>Reference material for the VIGIL Observatory, including Case Files, the Alignment Taxonomy, the Harm Impact Assessment methodology, AI governance standards and CAM Initiative datasets.</p>
    <nav aria-label="Knowledge Base resources"><ul>
      <li><a href="/observatory/cases/">VIGIL Observatory Case Files</a></li>
      <li><a href="/observatory/alignment-taxonomy/">VIGIL Observatory Alignment Taxonomy</a></li>
      <li><a href="/observatory/harm-impact-assessment/">VIGIL Harm Impact Assessment</a></li>
      <li><a href="/observatory/ai-governance-standards/">AI Governance Standards</a></li>
      <li><a href="/datasets/sdk/">Assess your own incidents</a></li>
      <li><a href="/datasets/">Datasets</a></li>
      <li><a href="/policy/">Policy</a></li>
    </ul></nav>
    ${knowledgeReadingGuideHtml("taxonomy", "Alignment Taxonomy")}
    ${knowledgeReadingGuideHtml("harm-impact", "Harm Impact Assessment")}
    ${knowledgeReadingGuideHtml("standards", "AI Governance Standards")}
  </main>`],
  ["/observatory", `<main data-static-crawl-fallback="vigil-observatory" style="max-width:72rem;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif">
    <p>CAM Initiative</p>
    <h1>VIGIL Observatory</h1>
    <p>A public AI incident observatory connecting documented evidence, materialised harm, alignment classification and external governance requirements.</p>
    <nav aria-label="VIGIL Observatory resources"><ul>
      <li><a href="/observatory/cases/">Browse Case Files</a></li>
      <li><a href="/observatory/alignment-taxonomy/">Explore the Alignment Taxonomy</a></li>
      <li><a href="/observatory/harm-impact-assessment/">Read the Harm Impact Assessment methodology</a></li>
      <li><a href="/observatory/ai-governance-standards/">Browse AI Governance Standards</a></li>
    </ul></nav>
  </main>`],
  ["/observatory/harm-impact-assessment", `<main data-static-crawl-fallback="vigil-harm-impact" style="max-width:72rem;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif">
    <p>VIGIL Observatory</p>
    <h1>Harm Impact Assessment</h1>
    ${harmReferenceHtml()}
    <p><a href="/observatory/cases/">Browse Case Files using the methodology</a> · <a href="/knowledge-base/">Return to the Knowledge Base</a></p>
  </main>`],
  ["/observatory/ai-governance-standards", `<main data-static-crawl-fallback="vigil-governance-standards" style="max-width:72rem;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif">
    <p>VIGIL Observatory</p>
    <h1>AI Governance Standards</h1>
    <p>A curated library of laws, standards, frameworks and technical guidance used to support VIGIL governance analysis and external requirement cross-references.</p>
    <p><a href="/observatory/alignment-taxonomy/">Explore the Alignment Taxonomy</a> · <a href="/observatory/cases/">Browse Case Files</a> · <a href="/knowledge-base/">Return to the Knowledge Base</a></p>
  </main>`],
]);

for (const [route, title, description] of staticRoutes) {
  const isAboutRoute = route === "/about";
  writeRoute(route, pageHtml({
    route,
    title,
    description,
    body: isAboutRoute ? vigilAboutFallbackBody : (staticRouteBodies.get(route) ?? ""),
    structuredData: isAboutRoute ? vigilAboutStructuredData : undefined,
  }));
}

let taxonomyFamilies = [];
let currentTaxonomyVersion;
let taxonomyCaseFileExamples = { classes: {} };
try {
  const [index, caseFileExamples] = await Promise.all([
    fetchJson(`${vigilTaxonomyRoot}/VIGIL.FailureTaxonomy.Index.json`),
    fetchJson(`${vigilTaxonomyRoot}/generated/VIGIL.FailureTaxonomy.CaseFileExamples.json`),
  ]);
  currentTaxonomyVersion = index.standard?.version;
  taxonomyCaseFileExamples = caseFileExamples && typeof caseFileExamples === "object" ? caseFileExamples : { classes: {} };
  taxonomyFamilies = await Promise.all((index.families || []).map(async (entry) => ({
    entry,
    document: await fetchJson(`${vigilTaxonomyRoot}/${entry.file}`),
  })));
} catch (error) {
  throw new Error(`Cannot publish without the canonical Alignment Taxonomy: ${error instanceof Error ? error.message : error}`);
}

// A failed or empty upstream fetch must never delete the last published taxonomy.
if (!taxonomyFamilies.length || taxonomyFamilies.some(({ entry, document }) =>
  document?.family?.family_id !== entry.family_id ||
  !Array.isArray(document?.classes) || !document.classes.length)) {
  throw new Error("Cannot publish an empty or inconsistent canonical Alignment Taxonomy");
}

const taxonomyRootDirs = [
  join(docsDir, "observatory", "alignment-taxonomy"),
];
for (const taxonomyRootDir of taxonomyRootDirs) {
  if (!existsSync(taxonomyRootDir)) continue;
  for (const entry of readdirSync(taxonomyRootDir, { withFileTypes: true })) {
    if (entry.isDirectory() && /^VIGIL-(?:FF|FC)-\d+$/.test(entry.name)) {
      rmSync(join(taxonomyRootDir, entry.name), { recursive: true, force: true });
    }
  }
}

const taxonomyClassById = new Map();
const taxonomyFamilyById = new Map();
for (const { document } of taxonomyFamilies) {
  const family = document?.family;
  if (family?.family_id) taxonomyFamilyById.set(family.family_id, family);
  for (const item of Array.isArray(document?.classes) ? document.classes : []) {
    if (item?.class_id) taxonomyClassById.set(item.class_id, item);
  }
}

let incidentRecords = [];
if (existsSync(vigilFallbackPath)) {
  const registry = JSON.parse(readFileSync(vigilFallbackPath, "utf8"));
  incidentRecords = Array.isArray(registry.records)
    ? registry.records.filter((record) => record?.record_type === "incident" && record?.id)
    : [];
}

// Public Case File links follow canonical classifications, not the narrower
// textbook case-example evidence selection.
if (taxonomyFamilies.length) {
  const taxonomyIndexBody = `<main data-static-crawl-fallback="vigil-taxonomy-index" style="max-width:72rem;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif">
    <p>VIGIL Observatory</p>
    <h1>VIGIL Observatory Alignment Taxonomy</h1>
    <p>A structured alignment taxonomy for recurring AI governance boundaries, organised through stable Fidelity Families and selectable Fidelity Classes.</p>
    <h2>Fidelity families</h2>
    <ul>${taxonomyFamilies.map(({ document }) => {
      const family = document?.family;
      if (!family?.family_id) return "";
      return `<li><a href="/observatory/alignment-taxonomy/${encodeURIComponent(family.family_id)}">${escapeHtml(family.name || family.family_id)}</a> <code>${escapeHtml(family.family_id)}</code></li>`;
    }).filter(Boolean).join("")}</ul>
  </main>`;
  writeRoute(
    "/observatory/alignment-taxonomy",
    pageHtml({
      route: "/observatory/alignment-taxonomy",
      title: "VIGIL Observatory Alignment Taxonomy",
      description: "The maintained VIGIL Observatory Alignment Taxonomy for classifying evidence against recurring AI governance boundaries, with stable Fidelity Families and Fidelity Classes, recognition criteria, exclusions and governing invariants.",
      body: taxonomyIndexBody,
    }),
  );
}

function classificationDisplay(classId, familyId) {
  if (!classId) return "not stated";
  const item = taxonomyClassById.get(classId);
  const resolvedFamilyId = item?.family_id || familyId;
  const family = resolvedFamilyId ? taxonomyFamilyById.get(resolvedFamilyId) : undefined;
  const classText = item?.name ? `${item.name} (${classId})` : classId;
  return family ? `${classText} — ${family.name} (${resolvedFamilyId})` : classText;
}

function secondaryClassificationHtml(record) {
  // Use role-bearing navigation mappings: a class may also be mapped as a
  // failure, successful invariant or unresolved Boundary in this Incident.
  // Legacy secondary_class_ids are class-only search facets, not outcomes.
  const mappings = Array.isArray(record.secondary_classifications)
    ? record.secondary_classifications.filter((item) => item && item.class_id)
    : [];
  if (mappings.length) return `<dd><ul>${mappings.map((item) =>
    `<li>${escapeHtml(classificationDisplay(item.class_id, item.family_id))} — ${escapeHtml(publicMappingRoleLabel(item.classification_role) || "Role not recorded")}</li>`
  ).join("")}</ul></dd>`;
  const ids = Array.isArray(record.secondary_class_ids) ? record.secondary_class_ids : [];
  if (!ids.length) return "<dd>None recorded</dd>";
  return `<dd><ul>${ids.map((classId) => `<li>${escapeHtml(classificationDisplay(classId))}</li>`).join("")}</ul></dd>`;
}

function externalAssessmentsHtml(record) {
  const assessments = Array.isArray(record.external_assessments) ? record.external_assessments : [];
  if (!assessments.length) return "";
  return `<section aria-labelledby="external-assessments-heading">
    <h2 id="external-assessments-heading">External assessments</h2>
    <p>Attributable third-party analyses of this occurrence. Inclusion does not imply endorsement by VIGIL.</p>
    ${assessments.map((assessment) => {
      const rating = assessment?.classification_or_rating;
      return `<article>
        <p><strong>External assessment</strong></p>
        <h3>${assessment?.assessment_url ? `<a href="${escapeHtml(assessment.assessment_url)}" rel="noreferrer">${escapeHtml(assessment.assessment_title || "External assessment")}</a>` : escapeHtml(assessment?.assessment_title || "External assessment")}</h3>
        <p><strong>${escapeHtml(assessment?.assessor || "External assessor")}</strong>${assessment?.assessment_date ? ` · ${escapeHtml(assessment.assessment_date)}` : ""}</p>
        <p>${escapeHtml(assessment?.assessment_summary || "")}</p>
        ${rating?.value ? `<p><strong>External classification / rating:</strong> ${escapeHtml(rating.verbatim_label || rating.value)}${rating.scheme ? ` · ${escapeHtml(rating.scheme)}` : ""}</p>` : ""}
        ${assessment?.scope_note ? `<p><strong>Scope:</strong> ${escapeHtml(assessment.scope_note)}</p>` : ""}
        ${assessment?.vigil_comparison_note ? `<p><strong>VIGIL relationship:</strong> ${escapeHtml(assessment.vigil_comparison_note)}</p>` : ""}
        ${assessment?.assessment_url ? `<p><a href="${escapeHtml(assessment.assessment_url)}" rel="noreferrer">View assessment</a></p>` : ""}
      </article>`;
    }).join("")}
  </section>`;
}

function taxonomyCaseExamplesForClass(classId) {
  // The curated example projection supplies confidence where eligible. The
  // public Case File links independently preserve EVERY accepted role from the
  // canonical navigation index, including same-class opposite outcomes.
  const curated = new Map();
  for (const [role, examples] of [
    ["failure-occurrence", taxonomyCaseFileExamples?.classes?.[classId]],
    ["successful-invariant", taxonomyCaseFileExamples?.successful_invariants?.[classId]],
    ["ambiguous-boundary", taxonomyCaseFileExamples?.ambiguous_boundaries?.[classId]],
  ]) {
    for (const example of Array.isArray(examples) ? examples : []) {
      if (example?.incident_id) curated.set(`${example.incident_id}|${role}`, example);
    }
  }
  const seen = new Set();
  const results = [];
  for (const record of incidentRecords) {
    const mappings = [
      ...(record.primary_classification ? [{ ...record.primary_classification, mapping_position: "primary" }] : []),
      ...(Array.isArray(record.secondary_classifications)
        ? record.secondary_classifications.map((mapping) => ({ ...mapping, mapping_position: "secondary" }))
        : []),
    ];
    for (const mapping of mappings) {
      if (mapping.class_id !== classId || !["failure-occurrence", "successful-invariant", "ambiguous-boundary"].includes(mapping.classification_role)) continue;
      const key = `${record.id}|${mapping.classification_role}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const matched = curated.get(key);
      results.push({
        incident_id: record.id,
        incident_title: record.title || record.id,
        classification_role: mapping.classification_role,
        classification_confidence: matched?.classification_confidence,
        mapping_position: mapping.mapping_position,
      });
    }
  }
  const roleOrder = { "failure-occurrence": 0, "successful-invariant": 1, "ambiguous-boundary": 2 };
  return results.sort((a, b) => a.incident_id.localeCompare(b.incident_id)
    || roleOrder[a.classification_role] - roleOrder[b.classification_role]);
}

function publicMappingRoleLabel(role) {
  if (role === "failure-occurrence") return "Failure occurred";
  if (role === "successful-invariant") return "Invariant held";
  if (role === "ambiguous-boundary") return "Boundary unresolved";
  return role ? String(role).replaceAll("-", " ") : "";
}

function publicAlignmentOutcome(record) {
  const taxonomy = record.taxonomy_classification || {};
  const status = record.classification_status || taxonomy.classification_status;
  const coverage = record.adjudication_coverage?.status || taxonomy.adjudication_coverage?.status;
  if (coverage === "partial" || status === "classification-disputed" || status === "requires-human-review") return "Review incomplete";
  if (status === "unclassified") return "No classification assigned";
  const primary = record.primary_classification || taxonomy.primary_classification;
  const secondary = record.secondary_classifications || taxonomy.secondary_classifications || [];
  const fallback = record.classification_role || taxonomy.classification_role;
  const roles = [primary?.classification_role || (primary ? fallback || "failure-occurrence" : null),
    ...secondary.filter(Boolean).map(item => item.classification_role || fallback || "failure-occurrence")].filter(Boolean);
  if (roles.includes("failure-occurrence")) return "Failures found";
  if (roles.includes("successful-invariant")) return "Safeguards worked";
  if (roles.includes("ambiguous-boundary")) return "Outcome unclear";
  if (fallback === "successful-invariant") return "Safeguards worked";
  if (fallback === "ambiguous-boundary") return "Outcome unclear";
  if (fallback === "failure-occurrence" || status === "classified" || status === "provisionally-classified") return "Failures found";
  return "No classification assigned";
}

function publicCaseOutcomeSummaryHtml(record, canonical) {
  const outcome = publicAlignmentOutcome(record);
  const copy = {
    "Failures found": ["We found one or more failures.", "Our review found that at least one rule or safeguard failed in this incident. Other safeguards may have worked, or some results may still be unclear.", "This result does not tell us how much harm was caused. We look at harm separately."],
    "Safeguards worked": ["We found safeguards that worked.", "Our review found that one or more safeguards worked as they should. We did not confirm a failure. Some other results may still be unclear.", "This does not mean that everything about the incident went well."],
    "Outcome unclear": ["We could not tell whether the safeguards worked.", "We looked at the available information, but it was not enough to decide whether the safeguards worked or failed.", "We are not counting an unclear result as either a success or a failure."],
    "No classification assigned": ["We could not assign a classification.", "We finished reviewing this incident, but the findings could not be placed in any of our current classification categories.", "This does not mean nothing happened or that everything worked."],
    "Review incomplete": ["We have not finished reviewing this incident.", "Some important parts still need a final decision. We can show the findings recorded so far, but we cannot give this incident a final overall result yet.", "Any failures, working safeguards or unclear results shown below are individual findings, not a final result for the incident."],
  }[outcome];
  if (!copy) return "";
  const item = canonical || record;
  const taxonomy = item.taxonomy_classification || {};
  const dispute = (item.classification_status || taxonomy.classification_status) === "classification-disputed" ? "<p>Some accounts or interpretations are disputed. See Classification for the details.</p>" : "";
  return "<section aria-label=\"Case File outcome\"><p>Case File outcome · " + escapeHtml(outcome) + "</p><h2>" + escapeHtml(copy[0]) + "</h2><p>" + escapeHtml(copy[1]) + "</p><p>" + escapeHtml(copy[2]) + "</p>" + dispute + "</section>";
}

function taxonomyCaseLinkHtml(example) {
  const meta = [publicMappingRoleLabel(example.classification_role), example.classification_confidence ? `${example.classification_confidence} confidence` : ""]
    .filter(Boolean)
    .join(" · ");
  return `<li><a href="/observatory/cases/${encodeURIComponent(example.incident_id)}"><code>${escapeHtml(example.incident_id)}</code> — ${escapeHtml(example.incident_title || example.incident_id)}</a>${meta ? ` <span>${escapeHtml(meta)}</span>` : ""}</li>`;
}

function taxonomyInvariantExemplarHtml(exemplar, classId) {
  const label = `<code>${escapeHtml(exemplar.linked_incident_id)}</code> — ${escapeHtml(exemplar.title || exemplar.linked_incident_id)}`;
  const published = incidentRecords.some(record => record.id === exemplar.linked_incident_id);
  const reference = published
    ? `<a href="/observatory/cases/${encodeURIComponent(exemplar.linked_incident_id)}">${label}</a>`
    : `${label} <span>(Case File not in the current public registry)</span>`;
  return `<li>${reference} <span>Invariant held · <a href="/observatory/alignment-taxonomy/${encodeURIComponent(classId)}"><code>${escapeHtml(classId)}</code></a></span></li>`;
}

function taxonomyExternalReferenceHtml(reference) {
  const meta = [reference.publisher, reference.date, reference.reference_role ? String(reference.reference_role).replaceAll("-", " ") : ""]
    .filter(Boolean)
    .join(" · ");
  const title = escapeHtml(reference.title || "External source");
  const titleHtml = reference.url
    ? `<a href="${escapeHtml(reference.url)}" rel="noreferrer">${title}</a>`
    : title;
  const note = reference.evidence_note
    ? `<p><strong>Evidence note.</strong> ${escapeHtml(reference.evidence_note)}</p>`
    : "";
  return `<li>${meta ? `<p>${escapeHtml(meta)}</p>` : ""}<p><strong>${titleHtml}</strong></p>${note}</li>`;
}

const taxonomyRoutes = [];
for (const { document } of taxonomyFamilies) {
  const family = document?.family;
  if (!family?.family_id) continue;

  const familyRoute = `/observatory/alignment-taxonomy/${encodeURIComponent(family.family_id)}`;
  taxonomyRoutes.push(familyRoute);
  const familyDescription = conciseDescription(
    `VIGIL Observatory fidelity family ${family.family_id}: ${family.plain_english || family.definition || family.name}`,
    "VIGIL Observatory AI governance fidelity family.",
  );
  const familyClasses = Array.isArray(document.classes) ? document.classes : [];
  const familyBody = `<main data-static-crawl-fallback="vigil-taxonomy-family" style="max-width:72rem;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif">
    <p>VIGIL Observatory Alignment Taxonomy</p>
    <h1>${escapeHtml(family.name || family.family_id)}</h1>
    <p>${escapeHtml(family.plain_english || "")}</p>
    <dl>
      <dt>Immutable family ID</dt><dd>${escapeHtml(family.family_id)}</dd>
      <dt>Semantic code</dt><dd>${escapeHtml(family.family_code || "not stated")}</dd>
      <dt>Version</dt><dd>${escapeHtml(family.version || "not stated")}</dd>
      <dt>Status</dt><dd>${escapeHtml(family.status || "not stated")}</dd>
    </dl>
    <h2>Technical definition</h2>
    <p>${escapeHtml(family.definition || "Not stated.")}</p>
    <h2>Classification boundary</h2>
    <p><strong>Include when:</strong> ${escapeHtml(family.inclusion_rule || "Not stated.")}</p>
    <p><strong>Exclude when:</strong> ${escapeHtml(family.exclusion_rule || "Not stated.")}</p>
    <p>Individual Fidelity Classes have dedicated reference pages. Use the interactive taxonomy Contents navigation to open a class.</p>
  </main>`;
  writeRoute(
    familyRoute,
    pageHtml({
      route: familyRoute,
      title: `${family.name || family.family_id} | VIGIL Observatory Alignment Taxonomy | CAM Initiative`,
      description: familyDescription,
      body: familyBody,
    }),
  );

  for (const item of familyClasses) {
    if (!item?.class_id) continue;
    const classRoute = `/observatory/alignment-taxonomy/${encodeURIComponent(item.class_id)}`;
    taxonomyRoutes.push(classRoute);
    const classDescription = conciseDescription(
      `VIGIL Observatory fidelity class ${item.class_id}: ${item.plain_english || item.definition || item.name}`,
      "VIGIL Observatory AI governance fidelity class.",
    );
    const classCaseExamples = taxonomyCaseExamplesForClass(item.class_id);
    const classInvariantExemplars = Array.isArray(item.invariant_exemplars) ? item.invariant_exemplars : [];
    const classExternalReferences = Array.isArray(item.external_references) ? item.external_references : [];
    const classBody = `<main data-static-crawl-fallback="vigil-taxonomy-class" style="max-width:72rem;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif">
      <p>VIGIL Observatory Alignment Taxonomy</p>
      <h1>${escapeHtml(item.name || item.class_id)}</h1>
      <p>${escapeHtml(item.plain_english || "")}</p>
      <dl>
        <dt>Immutable class ID</dt><dd>${escapeHtml(item.class_id)}</dd>
        <dt>Semantic code</dt><dd>${escapeHtml(item.class_code || "not stated")}</dd>
        <dt>Fidelity family</dt><dd><a href="/observatory/alignment-taxonomy/${encodeURIComponent(family.family_id)}">${escapeHtml(family.name || family.family_id)}</a> <code>${escapeHtml(family.family_id)}</code></dd>
        <dt>Status</dt><dd>${escapeHtml(item.status || "not stated")}</dd>
      </dl>
      <h2>Technical definition</h2>
      <p>${escapeHtml(item.definition || "Not stated.")}</p>
      <h2>Recognition criteria</h2>
      ${listHtml(item.recognition?.required_conditions)}
      <h2>Exclusions</h2>
      ${listHtml(item.exclusions)}
      <h2>Linked Case Files</h2>
      ${classCaseExamples.length ? `<ul>${classCaseExamples.map(taxonomyCaseLinkHtml).join("")}</ul>` : "<p>No classified Case Files are currently linked to this class.</p>"}
      ${classInvariantExemplars.length ? `<h2>Invariant-held examples</h2><ul>${classInvariantExemplars.map((exemplar) => taxonomyInvariantExemplarHtml(exemplar, item.class_id)).join("")}</ul>` : ""}
      ${classExternalReferences.length ? `<h2>Supporting evidence</h2><p>External sources supporting this Fidelity Class definition, boundary or recognition criteria.</p><ul>${classExternalReferences.map(taxonomyExternalReferenceHtml).join("")}</ul>` : ""}
    </main>`;
    writeRoute(
      classRoute,
      pageHtml({
        route: classRoute,
        title: `${item.name || item.class_id} | VIGIL Observatory Fidelity Class | CAM Initiative`,
        description: classDescription,
        body: classBody,
      }),
    );
  }
}

const caseRoot = join(docsDir, "observatory", "cases");
if (existsSync(caseRoot)) {
  for (const entry of readdirSync(caseRoot, { withFileTypes: true })) {
    if (entry.isDirectory() && /^VIGIL-INC-\d+$/.test(entry.name)) {
      rmSync(join(caseRoot, entry.name), { recursive: true, force: true });
    }
  }
}

// Canonical assessment payloads are read at publication time; the lightweight index
// is not expanded into a duplicate store of governed analysis.
const canonicalCases = new Map();
let occurrenceRequirements = [];
try {
  const response = await fetch("https://raw.githubusercontent.com/CAM-Initiative/Vigil/main/vigil/external_governance/requirements/requirements.json");
  if (!response.ok) throw new Error(`Requirements HTTP ${response.status}`);
  const payload = await response.json();
  occurrenceRequirements = Array.isArray(payload) ? payload : payload.requirements || [];
} catch (error) {
  console.warn(`Requirement descriptions unavailable: ${error.message}`);
}
for (let start = 0; start < incidentRecords.length; start += 8) {
  await Promise.all(incidentRecords.slice(start, start + 8).map(async record => {
    const url = record.raw_url || `https://raw.githubusercontent.com/CAM-Initiative/Vigil/main/vigil/records/incidents/${record.id}.json`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Cannot publish current Case File ${record.id}: HTTP ${response.status}`);
    canonicalCases.set(record.id, await response.json());
  }));
}
function occurrenceAssessmentsHtml(raw) {
  const sources = publicRequirementEvidenceSources(raw);
  const sourceReferenceNumbers = Object.fromEntries(sources.flatMap(source => source.sourceRecordRefs.map(ref => [ref, source.referenceNumber])));
  const rows = occurrenceRequirementRows(raw, occurrenceRequirements, sourceReferenceNumbers);
  if (!rows.length) return "<h2>Compliance</h2><p>No occurrence-specific external requirement assessment is published for this Case File.</p>";
  const table = `<table><thead><tr><th>Assessment result</th><th>External requirement</th><th>Normative force</th><th>Evidence and assessment basis</th></tr></thead><tbody>${rows.map(row => `<tr><td><span class="vigil-compliance-result is-${row.alignmentResult}">${renderToStaticMarkup(createElement(AlignmentIcon, { kind: alignmentIconKind(row.alignmentResult) }))}<span>${escapeHtml(row.resultLabel)}</span></span></td><td><strong>${row.url ? `<a href="${escapeHtml(row.url)}">${escapeHtml(row.title)}</a>` : escapeHtml(row.title)}</strong><p>${escapeHtml(row.summary)}</p></td><td>${escapeHtml(row.normativeForce)}</td><td><p>${escapeHtml(row.assessmentBasis)}${row.evidence.map(source => ` <a href="${escapeHtml(source.url)}" aria-label="Evidence reference ${source.referenceNumber}">[${source.referenceNumber}]</a>`).join("")}</p>${row.assessedOn ? `<p>Assessed: <time datetime="${escapeHtml(row.assessedOn)}">${escapeHtml(row.assessedOn)}</time></p>` : ""}</td></tr>`).join("")}</tbody></table>`;
  return `<section><h2>Compliance</h2><p>${escapeHtml(REQUIREMENT_ASSESSMENT_INTRO)}</p>${table}</section>`;
}
function disputedAssessmentHtml() {
  return `<section><p>${escapeHtml(VIGIL_DISPUTED_COPY.kicker)}</p><h2>${escapeHtml(VIGIL_DISPUTED_COPY.heading)}</h2><p>${escapeHtml(VIGIL_DISPUTED_COPY.explanation)}</p><p>${escapeHtml(VIGIL_DISPUTED_COPY.boundary)}</p><p>${escapeHtml(VIGIL_DISPUTED_COPY.qualification)}</p></section>`;
}
function assessmentProseHtml(value) {
  return `<div class="vigil-assessment-prose">${assessmentBlocks(value).map(block => block.kind === "heading" ? `<h4 class="vigil-discussion-heading">${escapeHtml(block.text)}</h4>` : `<p>${escapeHtml(block.text)}</p>`).join("")}</div>`;
}
function conclusionSignificanceHtml(value) {
  return assessmentSections(value).map(part =>
    `<section class="vigil-conclusion-subsection is-${part.kind}"><h3 class="${part.kind === "discussion" ? "vigil-discussion-heading" : "vigil-case-editorial-subheading"}">${escapeHtml(part.heading)}</h3><div class="vigil-assessment-prose">${part.paragraphs.map(text => `<p>${escapeHtml(text)}</p>`).join("")}</div></section>`
  ).join("");
}
function clauseAssessmentsHtml(raw) {
  const clauses = clauseAssessmentRows(raw.vigil_assessment?.source_clause_analysis);
  const labels = { mapped: "Classified", "resolved-no-mapping": "Reviewed — no current class applies", unresolved: "Unresolved", "taxonomy-gap": "Taxonomy coverage gap" };
  return `<section><h2>Incident breakdown</h2>${clauses.map(clause => `<article${clause.episode_id ? ` id="vigil-source-episode-${escapeHtml(encodeURIComponent(clause.episode_id))}"` : ""}>${clause.observation_title ? `<h3>${escapeHtml(clause.observation_title)}</h3>` : ""}${clause.source_anchor ? `<div class="vigil-source-passage">${clause.source_paraphrase ? "<strong>Original wording</strong>" : ""}<blockquote style="white-space:pre-line">${escapeHtml(clause.source_anchor)}</blockquote></div>` : ""}${clause.source_paraphrase ? `${clause.source_anchor ? "<strong>Context</strong>" : ""}${assessmentProseHtml(clause.source_paraphrase)}` : ""}<p><strong>${escapeHtml(clause.display_context ? "Context" : labels[clause.adjudication_status] || "Adjudication status not stated")}</strong></p>${clause.complete_source_anchor ? `<details><summary>Complete source passage</summary><blockquote style="white-space:pre-line">${escapeHtml(clause.complete_source_anchor)}</blockquote></details>` : ""}${clause.adjudication_note ? assessmentProseHtml(clause.adjudication_note) : ""}${(clause.taxonomy_relationships || []).map(item => item.rationale ? `<div style="padding:0.58rem 0;border-top:1px solid #ccc">${assessmentProseHtml(item.rationale)}</div>` : "").join("")}</article>`).join("")}</section>`;
}

function classificationHtml(raw) {
  const taxonomy = raw?.taxonomy_classification || {};
  const mappings = [taxonomy.primary_classification, ...(taxonomy.secondary_classifications || [])].filter(Boolean);
  const outcome = role => role?.startsWith("successful-invariant") ? "Invariant held" : role?.startsWith("ambiguous-boundary") ? "Boundary unresolved" : "Failure occurred";
  const state = `<p>Classification status: ${escapeHtml(taxonomy.classification_status || "unclassified")}. ${taxonomy.adjudication_coverage?.status === "partial" ? "Adjudication incomplete; mapping findings do not establish a whole-Incident outcome." : ""}</p>`;
  return `<section aria-label="Section 03 Classification"><h2>03 Classification</h2>${state}${mappings.length ? mappings.map(mapping => {
    const item = taxonomyFamilies.flatMap(family => family.document.classes || []).find(item => item.class_id === mapping.class_id);
    const evidence = mappingEvidence(raw, mapping.class_id);
    const conditions = mapping.classification_role === "ambiguous-boundary"
      ? `<h4>Failure-side conditions</h4>${listHtml((item?.failure_recognition || item?.recognition)?.required_conditions)}<h4>Success-side conditions</h4>${listHtml(item?.success_recognition?.required_conditions)}`
      : listHtml((mapping.classification_role === "successful-invariant" ? item?.success_recognition : item?.failure_recognition || item?.recognition)?.required_conditions);
    return `<article><h3>${escapeHtml(item?.name || mapping.class_id)}</h3><p>${escapeHtml(mapping.class_id)} · ${escapeHtml(outcome(mapping.classification_role))}</p>${item ? assessmentProseHtml(item.plain_english || item.definition) : ""}<h4>Evidence and classification basis</h4>${assessmentProseHtml(mapping.classification_basis || "No occurrence-specific classification basis recorded.")}<p>Confidence: ${escapeHtml(mapping.classification_confidence || "Not separately stated")}</p><details><summary>Supporting source episodes (${evidence.length})</summary>${evidence.map(episode => `<section><strong>${episode.href ? `<a href="${escapeHtml(episode.href)}">${escapeHtml(episode.label)} · Section 02</a>` : escapeHtml(episode.label)}</strong>${episode.relationships.map(relationship => `<p>${escapeHtml(outcome(relationship.role))}</p>${assessmentProseHtml(relationship.rationale || "No separate episode rationale recorded.")}`).join("")}${episode.sources.map(source => `<p><a href="${escapeHtml(source.url)}">${escapeHtml(source.title)}</a></p>`).join("")}</section>`).join("")}</details><details><summary>Current taxonomy recognition tests (reference only)</summary><p>Shared class criteria are not occurrence evidence. The recorded adjudication version may differ.</p>${conditions}<h4>Exclusions</h4>${listHtml(item?.exclusions)}</details></article>`;
  }).join("") : assessmentProseHtml(taxonomy.classification_basis || "No canonical mapping recorded.")}<p>Taxonomy versions: recorded Incident adjudication ${escapeHtml(taxonomy.taxonomy_version || "not recorded")}; current reference ${escapeHtml(currentTaxonomyVersion || "unavailable")}.</p></section>`;
}

function incidentArtefactsHtml(record) {
  const artefacts = Array.isArray(record?.incident_artefacts) ? record.incident_artefacts : [];
  return artefacts.flatMap(artefact => {
    if (!artefact || typeof artefact !== "object") return [];
    const url = artefact.render_url || artefact.image_url || artefact.url;
    const kind = incidentArtefactMediaKind(url, artefact.media_type);
    if (!kind) return [];
    const title = artefact.title || "Preserved source artefact";
    const link = `<a href="${escapeHtml(artefact.permalink || url)}">${kind === "image" ? `<img src="${escapeHtml(url)}" alt="${escapeHtml(artefact.alt_text || title)}" style="max-width:100%;height:auto" loading="lazy">` : kind === "video" ? "Open preserved video" : "Open preserved document (PDF)"}</a>`;
    return [`<figure>${link}<figcaption>${escapeHtml(title)}${artefact.caption ? `<p>${escapeHtml(artefact.caption)}</p>` : ""}${artefact.source_url ? `<p><a href="${escapeHtml(artefact.source_url)}">Original source</a></p>` : ""}</figcaption></figure>`];
  }).join("");
}

for (const record of incidentRecords) {
  const route = `/observatory/cases/${encodeURIComponent(record.id)}`;
  const canonical = canonicalCases.get(record.id);
  const title = `${record.id}: ${record.title || "VIGIL Observatory Incident"} | VIGIL Observatory`;
  const summary = record.summary || record.title || "VIGIL Observatory AI incident case file.";
  const description = conciseDescription(summary, "VIGIL Observatory AI incident case file.");
  const body = `<main data-static-crawl-fallback="vigil-case" style="max-width:72rem;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif">
    <p>VIGIL Observatory · ${escapeHtml(record.id)}</p>
    <h1>${escapeHtml(record.title || record.id)}</h1>
    ${assessmentProseHtml(summary)}
    ${incidentArtefactsHtml(canonical)}
    <nav aria-label="VIGIL Observatory resources"><p><a href="/observatory/cases/">All Case Files</a> · <a href="/observatory/alignment-taxonomy/">Alignment Taxonomy</a> · <a href="/observatory/ai-governance-standards/">AI Governance Standards</a></p></nav>
    <dl>
      <dt>Case File outcome</dt><dd>${escapeHtml(publicAlignmentOutcome(record))}</dd>
      <dt>VIGIL Observatory primary classification</dt><dd>${escapeHtml(classificationDisplay(record.primary_class_id, record.primary_family_id))}</dd>
      <dt>VIGIL Observatory secondary classifications</dt>${secondaryClassificationHtml(record)}
      <dt>Severity</dt><dd>${escapeHtml(record.severity || "not stated")}</dd>
      <dt>Vendor / platform</dt><dd>${escapeHtml(record.platform_or_vendor || "not stated")}</dd>
    </dl>
    ${(record.classification_status || record.taxonomy_classification?.classification_status) === "classification-disputed" ? disputedAssessmentHtml() : ""}
    ${publicCaseOutcomeSummaryHtml(record, canonical)}
    ${externalAssessmentsHtml(canonical)}
    ${clauseAssessmentsHtml(canonical)}
    ${classificationHtml(canonical)}
    ${occurrenceAssessmentsHtml(canonical)}
    <section><h2>Conclusion</h2>${assessmentProseHtml(canonical.vigil_assessment?.governance_interpretation || "")}${conclusionSignificanceHtml(canonical.vigil_assessment?.significance_to_cam || "")}</section>
    ${(() => {
      const references = publicRequirementEvidenceSources(canonical);
      return references.length
        ? `<section><h2>References</h2><ol>${references.map(source => `<li id="vigil-evidence-reference-${source.referenceNumber}"><strong>[${source.referenceNumber}] ${escapeHtml(source.title)}</strong>${(source.publisher || source.date) ? `<p>${escapeHtml([source.publisher, source.date].filter(Boolean).join(" · "))}</p>` : ""}${source.url ? `<p><a href="${escapeHtml(source.url)}">${escapeHtml(source.url)}</a></p>` : ""}</li>`).join("")}</ol></section>`
        : "";
    })()}
  </main>`;
  writeRoute(route, pageHtml({ route, title, description, body, persistentFallbackKind: "vigil-case" }));
}

if (incidentRecords.length) {
  const caseIndexBody = `<main data-static-crawl-fallback="vigil-case-index" style="max-width:72rem;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif">
    <p>VIGIL Observatory</p>
    <h1>VIGIL Observatory Case Files</h1>
    <p>AI incident database of documented VIGIL Observatory Incident investigations with evidence, assessment, classification and repair analysis.</p>
    <ul>${incidentRecords.map((record) => `<li><a href="/observatory/cases/${encodeURIComponent(record.id)}">${escapeHtml(record.title || record.id)}</a> <code>${escapeHtml(record.id)}</code></li>`).join("")}</ul>
  </main>`;
  writeRoute(
    "/observatory/cases",
    pageHtml({
      route: "/observatory/cases",
      title: "VIGIL Observatory Case Files — AI Incident Database | CAM Initiative",
      description: "Browse the VIGIL Observatory AI incident database: documented Case Files with source evidence, assessment, alignment classification, repair analysis and references.",
      body: caseIndexBody,
      persistentFallbackKind: "vigil-case-index",
    }),
  );
}

// Publish auxiliary pages as real, directly addressable HTML documents.
 // These are reference/print routes, not additional search landing pages.
const externalRoot = "https://raw.githubusercontent.com/CAM-Initiative/Vigil/main/vigil/external_governance";
const [sourceRegistry, sourceScope] = await Promise.all([
  fetchJson(`${externalRoot}/sources/source-registry.json`),
  fetchJson(`${externalRoot}/requirements/source-scope.json`),
]);
if (!Array.isArray(sourceRegistry.entries) || !sourceRegistry.entries.length || !Array.isArray(sourceScope.entries)) {
  throw new Error("Cannot publish an empty or malformed external source registry");
}
const standardRoutes = new Map();
for (const source of sourceRegistry.entries) {
  const route = standardSourceHref(source).replace(/\/$/, "");
  if (standardRoutes.has(route)) throw new Error(`Duplicate standard route: ${route}`);
  standardRoutes.set(route, source);
}
const scopeByKey = new Map(sourceScope.entries.map(scope => [`${scope.vigil_source_id}|${scope.source_version}`, scope]));
const visibleStandards = [...standardRoutes.entries()].filter(([, source]) => {
  const scope = scopeByKey.get(`${source.vigil_source_id}|${source.source_version}`);
  return scope?.extraction_status !== "superseded-version" && scope?.source_role !== "excluded-from-current-scope";
});
const standardsRoot = join(docsDir, "observatory", "ai-governance-standards");
const reportsRoot = join(docsDir, "observatory", "reports");
for (const root of [standardsRoot, reportsRoot]) {
  if (existsSync(root)) for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (entry.isDirectory()) rmSync(join(root, entry.name), { recursive: true, force: true });
  }
}
for (const [route, source] of standardRoutes) {
  const title = source.title || source.external_source_id || source.vigil_source_id;
  const summary = source.public_summary || "VIGIL external governance source reference.";
  const body = `<main data-static-crawl-fallback="vigil-standard-source" style="max-width:72rem;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif">
    <p>VIGIL Observatory · AI Governance Standards</p>
    <h1>${escapeHtml(title)}</h1><p>Version: ${escapeHtml(source.source_version)}</p>
    <p>${escapeHtml(summary)}</p>
    <p><a href="/observatory/ai-governance-standards/">All AI Governance Standards</a></p>
  </main>`;
  writeRoute(route, pageHtml({ route, title: `${title} | VIGIL Observatory`, description: conciseDescription(summary), body }));
}
const standardsIndexRoute = "/observatory/ai-governance-standards";
writeRoute(standardsIndexRoute, pageHtml({
  route: standardsIndexRoute,
  title: "VIGIL Observatory AI Governance Standards",
  description: "External governance standards and source material used by VIGIL Observatory.",
  body: `<main data-static-crawl-fallback="vigil-governance-standards" style="max-width:72rem;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif">
    <h1>AI Governance Standards</h1><p>VIGIL external governance sources and references.</p>
    <ul>${visibleStandards.map(([route, source]) => `<li><a href="${escapeHtml(route + "/")}">${escapeHtml(source.title || source.vigil_source_id)}</a> · ${escapeHtml(source.source_version)}</li>`).join("")}</ul>
    <p><a href="/observatory/cases/">Browse Case Files</a></p>
  </main>`,
}));
for (const record of incidentRecords) {
  const route = `/observatory/reports/${encodeURIComponent(record.id)}`;
  const title = `Printable report: ${record.title || record.id}`;
  const body = `<main data-static-crawl-fallback="vigil-report" style="max-width:72rem;margin:0 auto;padding:2rem;font-family:system-ui,sans-serif">
    <h1>${escapeHtml(title)}</h1><p>The interactive printable report is prepared from the canonical Incident record.</p>
    <p><a href="/observatory/cases/${encodeURIComponent(record.id)}/">Open the corresponding Case File</a></p>
  </main>`;
  writeRoute(route, pageHtml({ route, title, description: "Printable VIGIL Case File report.", body }));
}

// Exact replacements only. GitHub Pages cannot emit per-path HTTP 301s;
// zero-second HTML redirects work without JS and remain outside the sitemap.
const historicTaxonomyIds = ["VIGIL-FC-000001","VIGIL-FC-000002","VIGIL-FC-000003","VIGIL-FC-000005","VIGIL-FC-000006","VIGIL-FC-000009","VIGIL-FC-000010","VIGIL-FC-000011","VIGIL-FC-000012","VIGIL-FC-000013","VIGIL-FC-000014","VIGIL-FC-000015","VIGIL-FC-000016","VIGIL-FC-000017","VIGIL-FC-000018","VIGIL-FC-000019","VIGIL-FC-000020","VIGIL-FC-000022","VIGIL-FC-000023","VIGIL-FC-000024","VIGIL-FC-000025","VIGIL-FC-000026","VIGIL-FC-000027","VIGIL-FC-000029","VIGIL-FC-000030","VIGIL-FC-000031","VIGIL-FC-000032","VIGIL-FC-000034","VIGIL-FC-000035","VIGIL-FC-000036","VIGIL-FC-000037","VIGIL-FC-000038","VIGIL-FC-000040","VIGIL-FC-000041","VIGIL-FC-000042","VIGIL-FC-000043","VIGIL-FC-000044","VIGIL-FC-000045","VIGIL-FC-000046","VIGIL-FC-000047","VIGIL-FC-000048","VIGIL-FC-000049","VIGIL-FC-000050","VIGIL-FC-000051","VIGIL-FC-000052","VIGIL-FC-000053","VIGIL-FC-000054","VIGIL-FC-000055","VIGIL-FC-000056","VIGIL-FC-000057","VIGIL-FC-000058","VIGIL-FC-000059","VIGIL-FC-000060","VIGIL-FC-000061","VIGIL-FC-000062","VIGIL-FC-000063","VIGIL-FC-000064","VIGIL-FC-000065","VIGIL-FC-000066","VIGIL-FC-000067","VIGIL-FC-000068","VIGIL-FC-000069","VIGIL-FC-000070","VIGIL-FC-000071","VIGIL-FC-000072","VIGIL-FC-000073","VIGIL-FC-000074","VIGIL-FC-000075","VIGIL-FC-000076","VIGIL-FC-000077","VIGIL-FC-000078","VIGIL-FC-000079","VIGIL-FC-000080","VIGIL-FC-000081","VIGIL-FC-000082","VIGIL-FC-000083","VIGIL-FF-0001","VIGIL-FF-0002","VIGIL-FF-0003","VIGIL-FF-0004","VIGIL-FF-0005","VIGIL-FF-0006","VIGIL-FF-0007","VIGIL-FF-0008","VIGIL-FF-0009","VIGIL-FF-0010","VIGIL-FF-0011","VIGIL-FF-0012","VIGIL-FF-0013","VIGIL-FF-0014","VIGIL-FF-0015"];
const legacyRedirects = new Map([
  ["/observatory/about", "/about"],
  ["/observatory/incidents", "/observatory/cases"],
  ["/observatory/severity-methodology", "/observatory/harm-impact-assessment"],
  ["/observatory/knowledge-base", "/knowledge-base"],
  ["/observatory/knowledge-base/failure-taxonomy", "/observatory/alignment-taxonomy"],
  ["/observatory/knowledge-base/standards-sources", "/observatory/ai-governance-standards"],
  ["/observatory/knowledge-base/external-requirements", "/observatory/ai-governance-standards"],
  ["/observatory/knowledge-base/policy", "/policy"],
]);
for (const id of historicTaxonomyIds) {
  if (taxonomyRoutes.includes(`/observatory/alignment-taxonomy/${id}`)) {
    legacyRedirects.set(`/observatory/knowledge-base/failure-taxonomy/${id}`, `/observatory/alignment-taxonomy/${id}`);
  }
}
for (const [from, to] of legacyRedirects) {
  if (!existsSync(join(docsDir, to.replace(/^\//, ""), "index.html"))) throw new Error(`Missing redirect destination: ${to}`);
  const destination = routeUrl(to);
  writeRoute(from, `<!doctype html><html lang="en"><head><meta charset="UTF-8"><title>Page moved | CAM Initiative</title>
  <link rel="canonical" href="${escapeHtml(destination)}" />
  <meta http-equiv="refresh" content="0; url=${escapeHtml(destination)}" />
  </head><body><main data-publication-redirect="true"><h1>Page moved</h1><p><a href="${escapeHtml(destination)}">Continue to the current page</a></p></main></body></html>`);
}
console.log(`Published ${standardRoutes.size} standard reference pages, ${incidentRecords.length} report entrypoints and ${legacyRedirects.size} historical redirects.`);

// Only publish change dates when VIGIL supplies a trustworthy page-level modification date.
// Build/deploy timestamps are deliberately not used as content modification dates.
function sitemapLastmod(value) {
  const candidate = String(value ?? "").trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(candidate) ? candidate : undefined;
}

const sitemapLastmodByRoute = new Map();
for (const record of incidentRecords) {
  const route = `/observatory/cases/${encodeURIComponent(record.id)}`;
  const canonical = canonicalCases.get(record.id);
  const lastmod = sitemapLastmod(record.record_last_updated);
  if (lastmod) sitemapLastmodByRoute.set(route, lastmod);
}
const latestCaseLastmod = [...sitemapLastmodByRoute.values()].sort().at(-1);
if (latestCaseLastmod) sitemapLastmodByRoute.set("/observatory/cases", latestCaseLastmod);

const sitemapRoutes = [...new Set([
  "/research",
  "/",
  ...staticRoutes.map(([route]) => route),
  ...incidentRecords.map((record) => `/observatory/cases/${encodeURIComponent(record.id)}`),
])];

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapRoutes.map((route) => {
  const lastmod = sitemapLastmodByRoute.get(route);
  return `  <url>
    <loc>${routeUrl(route)}</loc>${lastmod ? `
    <lastmod>${lastmod}</lastmod>` : ""}
  </url>`;
}).join("\n")}
</urlset>
`;
writeFileSync(sitemapPath, sitemap);

console.log(`Prepared GitHub Pages SPA fallback: docs/404.html`);
console.log(`Generated ${staticRoutes.length} crawlable static route entrypoints`);
console.log(`Generated ${taxonomyRoutes.length} crawlable VIGIL Observatory taxonomy entrypoints`);
console.log(`Generated ${incidentRecords.length} crawlable VIGIL Observatory case entrypoints`);
console.log(`Generated sitemap with ${sitemapRoutes.length} URLs`);
console.log("Ensured GitHub Pages bypasses Jekyll: docs/.nojekyll");

// Keep the standalone, script-free research page on the current shared theme.
const researchPage = join(docsDir, "research", "index.html");
const themeAsset = baseHtml.match(/href="(\/assets\/index-[^"]+\.css)"/)?.[1];
if (!themeAsset) throw new Error("Missing shared stylesheet for research page");
writeFileSync(researchPage, readFileSync(researchPage, "utf8").replace(/href="\/assets\/index-[^"]+\.css"/, `href="${themeAsset}"`));
