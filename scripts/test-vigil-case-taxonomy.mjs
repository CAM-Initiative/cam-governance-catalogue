import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [
  caseFile,
  report,
  reportCss,
  printableReport,
  polishCss,
  assessmentLayoutCss,
  mainTs,
  shell,
  darkAppearanceCss,
  indexCss,
] = await Promise.all([
  readFile(new URL("../src/pages/vigil-case-file.tsx", import.meta.url), "utf8"),
  readFile(new URL("../src/pages/evidence-chain-report-deterministic.tsx", import.meta.url), "utf8"),
  readFile(new URL("../src/vigil-deterministic-report.css", import.meta.url), "utf8"),
  readFile(new URL("../src/pages/evidence-chain-report-printable.tsx", import.meta.url), "utf8"),
  readFile(new URL("../src/vigil-case-file-polish.css", import.meta.url), "utf8"),
  readFile(new URL("../src/vigil-assessment-layout-v2.css", import.meta.url), "utf8"),
  readFile(new URL("../src/main.tsx", import.meta.url), "utf8"),
  readFile(new URL("../src/components/layout/Shell.tsx", import.meta.url), "utf8"),
  readFile(new URL("../src/dark-appearance.css", import.meta.url), "utf8"),
  readFile(new URL("../src/index.css", import.meta.url), "utf8"),
]);

// A statement projection cannot turn a still-unresolved material observation
// or a taxonomy-gap into a completed reviewed/no-mapping conclusion.
const { clauseAssessmentRows } = await import("../src/lib/vigilClauseRows.mjs");
const split = (status, relationshipFlags) => clauseAssessmentRows({
  clauses: [{
    episode_id: "E001",
    adjudication_status: status,
    source_paraphrase: "Material occurrence with distinguishable statements",
    taxonomy_relationships: relationshipFlags.map(mapped => ({
      class_id: mapped ? "VIGIL-FC-000001" : "VIGIL-FC-000002",
      canonical_taxonomy_mapping: mapped,
      relationship: mapped ? "failure-occurrence" : "candidate boundary",
    })),
    statement_analysis: relationshipFlags.map((_, index) => ({
      source_paraphrase: "Statement " + index,
      taxonomy_relationship_indices: [index],
    })),
  }],
}).filter(row => !row.display_context);
assert.deepEqual(split("taxonomy-gap", [false]).map(row => row.adjudication_status), ["taxonomy-gap"]);
assert.deepEqual(split("unresolved", [false]).map(row => row.adjudication_status), ["unresolved"]);
assert.deepEqual(split("taxonomy-gap", [true, false]).map(row => row.adjudication_status), ["mapped", "taxonomy-gap"]);
assert.deepEqual(split("unresolved", [true, false]).map(row => row.adjudication_status), ["mapped", "unresolved"]);
assert.deepEqual(split("mapped", [true, false]).map(row => row.adjudication_status), ["mapped", "resolved-no-mapping"]);
assert.deepEqual(split("resolved-no-mapping", [false]).map(row => row.adjudication_status), ["resolved-no-mapping"]);

// A reviewed, no-mapping source clause may have no separate adjudication_note or
// taxonomy_relationships. Its recovered interpretation must still appear in the
// public Incident analysis column rather than rendering an unexplained dash.
const clauseAssessmentComponent = await readFile(
  new URL("../src/components/vigil/CaseTaxonomyAssessment.tsx", import.meta.url),
  "utf8",
);
assert.match(clauseAssessmentComponent, /clause\.status === "resolved-no-mapping" \? clause\.recoveredInvariant : undefined/);
assert.match(clauseAssessmentComponent, /analysisText &&[\s\S]*assessmentParagraphs\(analysisText\)/);
assert.match(clauseAssessmentComponent, /!analysisText && <span>—<\/span>/);
assert.match(clauseAssessmentComponent, /status === "taxonomy-gap"/);
assert.match(clauseAssessmentComponent, /status === "unresolved"/);

// Episode identifiers are internal navigation keys, not public Assessment labels.
assert.doesNotMatch(clauseAssessmentComponent, /vigil-source-episode-id|Episode\s+\{clause\.episodeId\}/);
assert.match(clauseAssessmentComponent, /id=\{clause\.episodeId \? `vigil-source-episode-\$\{encodeURIComponent\(clause\.episodeId\)\}/);

// Composite (class, role) mappings remain distinct at every reporting surface.
const mixedRoleClassificationComponent = await readFile(new URL("../src/components/vigil/CaseTaxonomyClassification.tsx", import.meta.url), "utf8");
const taxonomyReferences = await readFile(new URL("../src/lib/vigilTaxonomyClassification.ts", import.meta.url), "utf8");
const staticPublisher = await readFile(new URL("../scripts/prepare-github-pages.js", import.meta.url), "utf8");
assert.match(mixedRoleClassificationComponent, /canonicalEpisodeRefs\(raw\)/);
assert.match(mixedRoleClassificationComponent, /episodeRefs\?\.get\(/);
assert.match(mixedRoleClassificationComponent, /item\.role \?\? "unclassified"/);
assert.match(clauseAssessmentComponent, /classId: text\(relationship\.class_id\)/);
assert.match(clauseAssessmentComponent, /relationshipRoleLabel\(relationship\.relationship\)/);
assert.match(taxonomyReferences, /const key = \`\$\{relationship\}:\$\{id\}:\$\{role/);
assert.match(staticPublisher, /\$\{record\.id\}\|\$\{mapping\.classification_role\}/);
assert.match(staticPublisher, /taxonom[yY]CaseFileExamples\?\.successful_invariants/);
assert.match(staticPublisher, /taxonom[yY]CaseFileExamples\?\.ambiguous_boundaries/);

// Canonical Case File retains taxonomy-derived Classification and Compliance without
// reviving retired record machinery.
assert.match(caseFile, /CaseTaxonomyClassification/);
assert.match(caseFile, /CaseTaxonomyCompliance/);
assert.match(caseFile, /STANDARD_VIGIL_ASSESSMENT_LIMITS/);
assert.match(await readFile(new URL("../src/lib/vigilOccurrenceRequirements.mjs", import.meta.url), "utf8"), /compare the evidence from this occurrence[\s\S]*do not establish organisation-wide compliance or certification/);
assert.match(caseFile, /ExternalAlignmentClassification/);
assert.doesNotMatch(caseFile, /deriveFailureModePublicDetail/);
assert.doesNotMatch(caseFile, /failureId=/);
assert.doesNotMatch(caseFile, /incident-specific assessment rather than the full methodology reference table/);
assert.match(caseFile, /<HarmImpactMatrix[\s\S]*assessment=\{harmImpactAssessment\}[\s\S]*evidenceReferenceNumbers=\{harmEvidenceReferenceNumbers\}[\s\S]*methodologyReferenceNumber=\{harmMethodologyReferenceNumber\}[\s\S]*methodologyReferenceHref="#vigil-harm-methodology-reference"/);
assert.doesNotMatch(caseFile, /Repair is shown only for mappings classified as failures/);
assert.doesNotMatch(caseFile, /Successful-invariant exemplar mappings remain in Classification/);
assert.doesNotMatch(caseFile, /vigil-repair-boundary/);
assert.doesNotMatch(caseFile, /Compliance shows the external standards, regulations and guidance connected to the governance issues identified in this Case File/);

// Deterministic report retains the same canonical projection.
assert.match(report, /CaseTaxonomyClassification/);
assert.match(report, /CaseTaxonomyCompliance/);
assert.doesNotMatch(report, /deriveFailureModePublicDetail/);
assert.doesNotMatch(report, /failureId=/);

// Print/report typography and publication hierarchy remain coherent.
assert.match(reportCss, /\.vigil-evidence-reading-stack > \.vigil-evidence-column p,[\s\S]*font-family: var\(--app-font-sans\) !important;/);
assert.doesNotMatch(reportCss, /\.report-label,\s*\n\.vigil-deterministic-report-host \.report-substantive-label,/);
assert.match(reportCss, /report-hero-meta/);
assert.match(reportCss, /Publication hierarchy correction: narrative and analytical prose is the paper surface/);
assert.match(reportCss, /\.report-metadata-panel,[\s\S]*\.vigil-evidence-metadata-panel,[\s\S]*background: hsl\(var\(--report-panel-strong\)\) !important;/);
assert.match(reportCss, /\.report-subpanel,[\s\S]*\.vigil-evidence-reading-stack > \.vigil-evidence-column,[\s\S]*background: hsl\(var\(--report-paper\)\) !important;/);
assert.match(reportCss, /@media print \{[\s\S]*background: #f1f1ee !important;/);
assert.match(reportCss, /report-section-header/);
assert.match(reportCss, /report-analysis-grid/);
assert.match(reportCss, /report-reference-list/);
assert.match(reportCss, /font-size: 11pt !important/);
assert.doesNotMatch(reportCss, /font-size: 12pt !important/);
assert.match(reportCss, /--report-paper: 0 0% 100%/);
assert.match(reportCss, /--report-panel: 0 0% 100%/);
assert.match(reportCss, /background: #fff !important/);
assert.match(reportCss, /\.report-document \{[\s\S]*color-scheme: light;[\s\S]*--foreground: var\(--report-ink\);[\s\S]*--muted-foreground: var\(--report-muted\);[\s\S]*background: hsl\(var\(--report-paper\)\)/);
assert.match(reportCss, /\.report-section p:not\([\s\S]*color: hsl\(var\(--report-ink\) \/ 0\.9\) !important;/);
assert.match(reportCss, /\.report-exemplar-callout \{[\s\S]*background: hsl\(var\(--report-success-panel\)\)/);
assert.match(reportCss, /@media print \{[\s\S]*\.report-exemplar-callout \{[\s\S]*background: #edf6ef !important;/);
assert.match(reportCss, /\.vigil-deterministic-report-host \.site-header,[\s\S]*display: none !important;/);
assert.match(shell, /className="site-header"/);
assert.match(indexCss, /\.site-header \{[\s\S]*background: hsl\(var\(--background\)\);/);
assert.doesNotMatch(darkAppearanceCss, /\.site-header \{/);
assert.doesNotMatch(darkAppearanceCss, /(?:^|\n)header \{/);
assert.doesNotMatch(reportCss, /font-size: 9\.6pt !important/);
assert.doesNotMatch(reportCss, /font-size: 7\.2pt !important/);
assert.match(reportCss, /break-after: avoid-page/);

assert.match(reportCss, /main\.container > footer,/);
assert.doesNotMatch(printableReport, /deterministic print projection of the corresponding VIGIL Case File/);

assert.doesNotMatch(polishCss, /@page \{ margin: 1\.45cm 1\.35cm; \}/);
assert.doesNotMatch(polishCss, /Forced page-per-stage pagination created blank and nearly blank pages/);

assert.match(report, /className="report-hero"/);
assert.match(report, /const outcomeCopy = caseFileOutcomeCopy/);
assert.match(report, /const isFailure = classificationDisplay === "Failures found"/);
assert.match(report, /const isSafeguard = classificationDisplay === "Safeguards worked"/);
assert.doesNotMatch(report, /caseFileFindingCountText|Fidelity Class findings:/);
assert.match(report, /Some accounts or interpretations are disputed/);
assert.match(report, /Case File outcome · \{classificationDisplay\}/);
assert.doesNotMatch(report, /isIncompleteInvariant|hasMixedExecution/);
assert.match(report, /className="report-section-header"/);
assert.match(report, /<Stage number="01" label="Incident">/);
assert.match(report, /className="report-occurrence-card"/);
assert.match(report, /className="vigil-evidence-kicker">Incident summary/);
assert.match(report, /incidentArtefactsFor/);
assert.match(report, /className="report-incident-artefacts"/);
assert.match(report, /report-observation-summary[\s\S]*vigil-report-incident-context[\s\S]*report-incident-artefacts/);
assert.match(report, /<IncidentContextSection raw=\{incident\.raw\}/);
assert.match(reportCss, /report-diagnosis > \.report-severity-assessment[\s\S]*border-top: 1px solid/);
assert.match(reportCss, /report-severity-assessment > \.vigil-harm-matrix[\s\S]*border-top: 0 !important/);
assert.match(reportCss, /\.report-document \{[\s\S]*hyphens: none !important/);
assert.match(reportCss, /report-reference-url,[\s\S]*overflow-wrap: anywhere !important/);
assert.match(reportCss, /report-incident-artefact-link,[\s\S]*max-width: 68% !important/);
assert.match(report, /<img src=\{artefact\.renderUrl\}/);
assert.match(report, /function evidenceReferenceNumberForUrl/);
assert.match(report, /className="report-inline-reference" href=\{\`#vigil-evidence-reference-\$\{referenceNumber\}\`\}/);
assert.doesNotMatch(report, /View originating source/);
assert.match(reportCss, /\.report-incident-artefact figcaption \{[\s\S]*display: flex;[\s\S]*align-items: baseline;/);
assert.match(reportCss, /\.report-external-assessment-table \{[\s\S]*font-size: 0\.96rem;/);
assert.match(reportCss, /@media print \{[\s\S]*\.report-external-assessment-table,[\s\S]*font-size: 11\.5pt !important;/);
assert.match(report, /data-report-postscript/);
assert.doesNotMatch(report, /<details className="vigil-evidence-limitations"/);
assert.match(report, /<HarmImpactMatrix[\s\S]*assessment=\{harmImpactAssessment\}[\s\S]*compact[\s\S]*evidenceReferenceNumbers=\{harmEvidenceReferenceNumbers\}[\s\S]*methodologyReferenceNumber=\{harmMethodologyReferenceNumber\}[\s\S]*methodologyReferenceHref="#vigil-harm-methodology-reference"/);
assert.doesNotMatch(report, /report-metadata-grid report-metadata-grid--2"><Field label="Methodology"/);
assert.match(report, /className="report-reference-list"/);
assert.match(report, /Internal records/);
assert.match(report, /report-external-assessment-table/);
assert.match(report, /externalAssessmentDate\(assessment\.date\)/);
assert.match(report, /className="vigil-case-editorial-subheading report-peer-assessment-heading">External assessments<\/h3>/);
assert.doesNotMatch(report, /className="report-substantive-label">External assessments<\/h4>/);
assert.match(reportCss, /\.report-external-assessments > \.report-peer-assessment-heading \{[\s\S]*margin: 0 0 0\.55rem/);
assert.doesNotMatch(report, /<ExternalAssessmentList assessments=\{externalAssessments\} compact/);
assert.match(report, /className="report-substantive-label">Factual basis/);
assert.match(report, /GOVERNANCE ASSESSMENT[\s\S]*Factual basis[\s\S]*<CaseTaxonomyAssessment raw=\{incident\.raw\} taxonomyReferenceNumber=\{taxonomyReferenceNumber\} taxonomyReferenceHref="#vigil-failure-taxonomy-reference" \/>[\s\S]*Harm Impact Assessment[\s\S]*External assessments/);
assert.match(report, /<Stage number="05" label="Conclusion">[\s\S]*Governance significance/);
assert.match(reportCss, /\.report-assessment-details > section > \.report-substantive-label,[\s\S]*\.report-assessment-details > \.vigil-taxonomy-assessment > \.vigil-case-editorial-subheading \{[\s\S]*font-size: 1\.05rem !important;/);
assert.match(reportCss, /@media print \{[\s\S]*\.report-assessment-details > section > \.report-substantive-label,[\s\S]*\.report-assessment-details > \.vigil-taxonomy-assessment > \.vigil-case-editorial-subheading \{[\s\S]*font-size: 11\.5pt !important;/);
assert.doesNotMatch(report, /report-harm-classification-intro/);
assert.match(report, /report-assessment-details/);
assert.match(printableReport, /nonAssessedHarmDimensionLimitItems/);
assert.match(reportCss, /Final PDF width containment/);
assert.match(reportCss, /margin: 20mm 0 18mm/);
assert.match(reportCss, /padding: 0 13mm !important/);
assert.match(reportCss, /Physical A4 safe area/);
assert.match(reportCss, /Deterministic vertical pagination/);
assert.match(reportCss, /data-report-stage="02"[\s\S]*break-before: page !important/);
assert.match(reportCss, /data-report-stage="06"[\s\S]*page-break-before: always !important/);
assert.match(reportCss, /vigil-classification-family-row[\s\S]*break-after: avoid-page !important/);
assert.match(reportCss, /grid-template-columns: 9mm minmax\(0, 1fr\) !important/);
assert.match(reportCss, /overflow-wrap: break-word !important/);
assert.match(printableReport, /Limits of the assessment/);
assert.doesNotMatch(report, /Assessment provenance/);
assert.doesNotMatch(report, /<EvidenceCard/);
assert.match(reportCss, /\.vigil-deterministic-report-host \.vigil-classification-report-cards \{[\s\S]*display: none !important;/);
assert.match(reportCss, /\.vigil-deterministic-report-host \.vigil-classification-web-table \{[\s\S]*display: block !important;/);
assert.match(reportCss, /\.vigil-deterministic-report-host \.vigil-compliance-reference-list \{[\s\S]*display: grid;/);
assert.match(reportCss, /\.vigil-deterministic-report-host \.vigil-further-adjudication-table \{/);
assert.match(reportCss, /\.report-document \.vigil-further-adjudication-table \{[\s\S]*font-size: 9pt !important;/);
assert.match(reportCss, /\.report-observation-summary > \.report-substantive-label[\s\S]*font-size: 1\.08rem !important;/);
assert.match(reportCss, /Deterministic report consistency: the numbered stage is the section container/);
assert.match(reportCss, /\.report-occurrence-card,[\s\S]*border: 0 !important/);
assert.match(reportCss, /\.vigil-classification-web-table,[\s\S]*border: 0 !important/);
assert.match(reportCss, /\.report-incident-artefact-link[\s\S]*max-width: 75%/);
assert.match(reportCss, /Final print-flow refinement: open numbered sections/);
assert.match(reportCss, /\.report-flow,[\s\S]*display: block !important;/);
assert.match(reportCss, /\.report-intro \{[\s\S]*break-inside: avoid-page/);
assert.match(reportCss, /\.report-assessment-limits \{[\s\S]*break-inside: auto !important/);
assert.match(reportCss, /\.report-empty \{[\s\S]*border: 0 !important/);
assert.match(reportCss, /@media print \{[\s\S]*\.report-section \{[\s\S]*border: 0 !important;/);
assert.match(reportCss, /\.report-affected-systems \{[\s\S]*break-inside: avoid-page/);
assert.match(reportCss, /\.vigil-compliance-web-table,[\s\S]*break-inside: auto !important/);
assert.match(reportCss, /\.report-severity-assessment > \.report-metadata-grid[\s\S]*background: transparent !important;/);
assert.doesNotMatch(report, /const summary =/);
assert.doesNotMatch(mainTs, /vigil-deterministic-report-typography-contract\.css/);

assert.match(printableReport, /Use and reliance notice/);
assert.match(printableReport, /Limits of the assessment/);
assert.match(printableReport, /report-postscript/);
assert.match(printableReport, /does not constitute legal, regulatory, security, assurance, certification, risk, or other professional advice/);
assert.match(printableReport, /Third parties remain responsible for verifying the cited source material/);
assert.match(printableReport, /© 2026 CAM Initiative\. All rights reserved\./);
assert.doesNotMatch(printableReport, /© 2026 Dr Michelle O'Rourke/);
assert.match(printableReport, /All rights reserved/);
assert.doesNotMatch(printableReport, /requires permission/);
assert.doesNotMatch(printableReport, /VIGIL Observatory Licence and Reuse Terms/);

const taxonomyAssessment = await readFile(new URL("../src/components/vigil/CaseTaxonomyAssessment.tsx", import.meta.url), "utf8");
assert.match(taxonomyAssessment, /vigil_assessment/);
assert.match(taxonomyAssessment, /source_clause_analysis/);
assert.match(taxonomyAssessment, /Incident breakdown/);
assert.match(taxonomyAssessment, /<th scope="col">Incident observation<\/th>[\s\S]*<th scope="col">Classification<\/th>[\s\S]*<th scope="col">Incident analysis<\/th>/);
assert.match(taxonomyAssessment, /Not yet classified/);
assert.match(taxonomyAssessment, /Reviewed — no current class/);
assert.doesNotMatch(taxonomyAssessment, /<th scope="col">Recovered governance principle<\/th>/);
assert.doesNotMatch(taxonomyAssessment, /<th scope="col">Fidelity class<\/th>/);
assert.doesNotMatch(taxonomyAssessment, /<th scope="col">Relationship<\/th>/);
assert.doesNotMatch(taxonomyAssessment, /<th scope="col">Mapping state<\/th>/);
assert.match(taxonomyAssessment, /rationale: text\(relationship\.rationale\)/);
assert.match(taxonomyAssessment, /relationship\.rationale \?\? taxonomyAssessmentSummary/);
assert.match(taxonomyAssessment, /<RelationshipStack[\s\S]*relationships=\{clause\.relationships\}/);
assert.match(taxonomyAssessment, /clauses\.map\(\(clause, index\)/);
assert.match(taxonomyAssessment, /Incident evidence is broken into discrete observations/);
assert.match(taxonomyAssessment, /mapped to the \{taxonomyReferenceNumber && taxonomyReferenceHref[\s\S]*VIGIL Alignment Taxonomy \[\{taxonomyReferenceNumber\}\][\s\S]*for formal adjudication\./);
assert.match(taxonomyAssessment, /taxonomyReferenceHref/);
assert.doesNotMatch(taxonomyAssessment, /Canonical failure classes, alignment outcomes and classification basis are stated once in Section 03/);
assert.match(taxonomyAssessment, /classId: text\(relationship\.class_id\)/);
assert.doesNotMatch(taxonomyAssessment, /Canonical mapping/);
assert.match(taxonomyAssessment, /\/observatory\/alignment-taxonomy\//);
assert.match(caseFile, /vigil-diagnosis-factual-basis[\s\S]*<CaseTaxonomyAssessment raw=\{incident\.raw\} taxonomyReferenceNumber=\{taxonomyReferenceNumber\} taxonomyReferenceHref="#vigil-failure-taxonomy-reference" \/>[\s\S]*Harm Impact Assessment[\s\S]*External assessments/);
assert.match(caseFile, /if \(stageId === "conclusion"\)[\s\S]*Governance significance/);
assert.match(report, /GOVERNANCE ASSESSMENT[\s\S]*Factual basis[\s\S]*<CaseTaxonomyAssessment raw=\{incident\.raw\} taxonomyReferenceNumber=\{taxonomyReferenceNumber\} taxonomyReferenceHref="#vigil-failure-taxonomy-reference" \/>[\s\S]*Harm Impact Assessment[\s\S]*External assessments/);
assert.match(report, /<Stage number="05" label="Conclusion">[\s\S]*Governance significance/);
assert.match(polishCss, /\.vigil-taxonomy-assessment-table th:nth-child\(1\)/);
assert.match(reportCss, /\.vigil-taxonomy-assessment-table th:nth-child\(1\)/);

assert.match(taxonomyAssessment, /vigil-external-assessment-table vigil-taxonomy-assessment-table/);
assert.doesNotMatch(taxonomyAssessment, /report-external-assessment-table/);
assert.doesNotMatch(taxonomyAssessment, />\\\\n/);
assert.doesNotMatch(taxonomyAssessment, /vigil-taxonomy-assessment-row/);
assert.match(caseFile, /<CaseTaxonomyAssessment raw=\{incident\.raw\} taxonomyReferenceNumber=\{taxonomyReferenceNumber\} taxonomyReferenceHref="#vigil-failure-taxonomy-reference" \/>[\s\S]*Harm Impact Assessment[\s\S]*vigil-external-assessment-section[\s\S]*External assessments/);
assert.match(report, /<CaseTaxonomyAssessment raw=\{incident\.raw\} taxonomyReferenceNumber=\{taxonomyReferenceNumber\} taxonomyReferenceHref="#vigil-failure-taxonomy-reference" \/>[\s\S]*Harm Impact Assessment[\s\S]*External assessments/);

assert.doesNotMatch(caseFile, />GOVERNANCE ASSESSMENT</);
assert.match(caseFile, /External assessments/);
assert.match(caseFile, /Harm Impact Assessment/);
assert.doesNotMatch(caseFile, />Harm classification<\/p>/);
assert.match(report, /GOVERNANCE ASSESSMENT/);
assert.match(report, /External assessments/);
assert.match(report, /Harm Impact Assessment/);
assert.match(reportCss, /Peer assessment headings share one deterministic report contract/);

assert.match(taxonomyAssessment, /className="vigil-case-editorial-subheading" id="vigil-taxonomy-assessment-heading">Incident breakdown<\/h3>/);
assert.match(assessmentLayoutCss, /\.vigil-case-file-page \.vigil-taxonomy-assessment \{[\s\S]*border: 1px solid/);
assert.match(assessmentLayoutCss, /\.vigil-case-file-page \.vigil-conclusion-governance-significance \{/);
assert.match(assessmentLayoutCss, /\.report-document \.report-governance-significance \{/);
assert.match(polishCss, /vigil-taxonomy-assessment-table[\s\S]*min-width: 72rem/);
assert.match(polishCss, /vigil-taxonomy-assessment-table[\s\S]*table-layout: fixed/);
assert.match(polishCss, /vigil-taxonomy-assessment-table-wrap[\s\S]*overflow-x: auto/);
assert.match(polishCss, /\.vigil-taxonomy-assessment \{ min-width: 0; max-width: 100%; \}/);
assert.match(polishCss, /\.vigil-taxonomy-assessment-table-wrap \{[\s\S]*max-width: 100%;[\s\S]*overflow-x: auto;[\s\S]*touch-action: pan-x pan-y;/);
assert.match(taxonomyAssessment, /Swipe sideways to view all table columns/);
assert.match(taxonomyAssessment, /aria-describedby="vigil-taxonomy-assessment-scroll-hint"/);
assert.match(polishCss, /vigil-taxonomy-assessment-table td:first-child[\s\S]*white-space: normal/);
assert.match(reportCss, /Incident breakdown table mirrors the External assessments table/);

assert.match(report, /report-peer-assessment-heading">External assessments/);
assert.match(report, /vigil-case-editorial-subheading report-peer-assessment-heading">Harm Impact Assessment<\/h3>/);
assert.doesNotMatch(report, />Harm Impact Assessment<\/h4>/);
assert.match(caseFile, />Harm Impact Assessment<\/h3>/);
assert.match(reportCss, /\.report-peer-assessment-heading \{[\s\S]*margin: 0 0 0\.55rem !important;[\s\S]*padding: 0 !important;/);

assert.match(taxonomyAssessment, /vigil-external-assessment-table-wrap vigil-taxonomy-assessment-table-wrap/);
assert.match(polishCss, /\.vigil-taxonomy-assessment-table-wrap \{[\s\S]*border: 1px solid hsl\(var\(--border\) \/ 0\.74\)/);
assert.match(polishCss, /\.vigil-taxonomy-assessment-table thead th \{[\s\S]*background: hsl\(var\(--muted\) \/ 0\.28\)/);
assert.match(reportCss, /\.vigil-taxonomy-assessment-table \{[\s\S]*border: 1px solid hsl\(var\(--report-rule\) \/ 0\.82\)/);
assert.match(reportCss, /\.vigil-taxonomy-assessment-table thead th \{[\s\S]*background: hsl\(var\(--report-panel-strong\)\)/);
assert.match(reportCss, /@media print \{[\s\S]*\.vigil-taxonomy-assessment-table thead th \{[\s\S]*background: #f1f1ee !important;[\s\S]*print-color-adjust: exact/);

assert.match(polishCss, /\.vigil-taxonomy-assessment-intro \{[\s\S]*margin: 0 0 0\.85rem/);
assert.match(reportCss, /\.vigil-taxonomy-assessment-intro \{[\s\S]*margin: 0 0 0\.7rem !important/);

assert.match(caseFile, /<ExternalAlignmentClassification assessments=\{externalAssessments\} \/>/);
assert.match(report, /<ExternalAlignmentClassification assessments=\{externalAssessments\} \/>/);
assert.match(taxonomyAssessment, /Incident breakdown/);

// Evidence links are admitted, mapping-local relationships, not inferred from
// source order, candidate similarity or the Incident's aggregate role.
const { mappingEvidence } = await import("../src/lib/vigilMappingEvidence.mjs");
const evidenceFixture = {
  source_records: [{ source_title: "Origin", source_url: "https://example.org/origin" }],
  vigil_assessment: { source_clause_analysis: { clauses: [
    { episode_id: "E001", source_record_refs: ["source_records[0]", "source_records[99]"], taxonomy_relationships: [
      { class_id: "C1", canonical_taxonomy_mapping: true, relationship: "failure-occurrence", rationale: "Earlier signal stalled." },
      { class_id: "C2", canonical_taxonomy_mapping: true, relationship: "successful-invariant", rationale: "Unrelated mechanism." },
    ] },
    { episode_id: "E002", source_record_refs: ["source_records[0]"], taxonomy_relationships: [
      { class_id: "C1", canonical_taxonomy_mapping: true, relationship: "successful-invariant", rationale: "Later signal reached its owner." },
    ] },
    { episode_id: "E003", taxonomy_relationships: [{ class_id: "C1", canonical_taxonomy_mapping: false, relationship: "candidate boundary" }] },
  ] } },
};
const linked = mappingEvidence(evidenceFixture, "C1");
assert.deepEqual(linked.map(item => item.episodeId), ["E001", "E002"]);
assert.deepEqual(linked.map(item => item.relationships[0].role), ["failure-occurrence", "successful-invariant"]);
assert.equal(linked[0].sources.length, 1);
assert.equal(linked[1].relationships[0].rationale, "Later signal reached its owner.");
assert.deepEqual(mappingEvidence(evidenceFixture, "unmapped"), []);
assert.deepEqual(mappingEvidence({}, undefined), []);
const legacy = structuredClone(evidenceFixture);
delete legacy.vigil_assessment.source_clause_analysis.clauses[0].episode_id;
assert.equal(mappingEvidence(legacy, "C1")[0].href, undefined);
const classificationComponent = await readFile(new URL("../src/components/vigil/CaseTaxonomyClassification.tsx", import.meta.url), "utf8");
assert.doesNotMatch(classificationComponent, /mappingEvidence\(raw, classId\)|<MappingEvidence|Supporting source episodes \(/);
assert.match(classificationComponent, /item\.basis \?\? "The current Incident record does not contain an occurrence-specific classification basis/);
assert.match(classificationComponent, /<th scope="col">Recognition criteria<\/th>/);
assert.match(classificationComponent, /item\.role === "ambiguous-boundary"/);
assert.match(classificationComponent, /Unresolved — see classification basis\./);
assert.match(classificationComponent, /item\.role === "successful-invariant"/);
assert.doesNotMatch(classificationComponent, /Shared taxonomy criteria, not an assessment of this occurrence/);
assert.match(reportCss, /\.vigil-primary-classification-table thead th:nth-child\(4\) \{ width: 30%; \}/);
assert.doesNotMatch(reportCss, /\.vigil-primary-classification-table thead th:nth-child\(5\)/);
assert.match(classificationComponent, /"high confidence"[\s\S]*"medium confidence"[\s\S]*"low confidence"/);
assert.match(classificationComponent, /className="vigil-classification-counts" aria-label="Mapped Fidelity Class outcomes"/);
assert.match(classificationComponent, /className="vigil-classification-intro"/);
assert.match(classificationComponent, /whole-system alignment, general model safety or regulatory compliance/);
const outcomeCell = classificationComponent.match(/<td data-label="Alignment"[\s\S]*?<\/td>/)?.[0] ?? "";
const basisCell = classificationComponent.match(/<td data-label="Evidence and classification basis"[\s\S]*?<\/td>/)?.[0] ?? "";
assert.doesNotMatch(outcomeCell, /vigil-classification-confidence-chip/);
assert.match(basisCell, /vigil-classification-confidence-chip is-\$\{confidence.kind\}/);
assert.match(classificationComponent, /mappedClasses\.filter\(\(\{ item \}\) => item\.role === role\)\.length/);
assert.match(reportCss, /\.vigil-deterministic-report-host \.vigil-classification-counts > span/);
assert.doesNotMatch(classificationComponent, /<details className="vigil-classification-evidence"|vigil-classification-episode-index/);
assert.match(classificationComponent, /className="vigil-classification-taxonomy-copy vigil-classification-recognition-tests"/);
assert.doesNotMatch(classificationComponent, /<details className="vigil-classification-reference-criteria"/);
assert.match(classificationComponent, /recordedTaxonomyVersion=\{parsed\.taxonomyVersion\}/);

assert.match(caseFile, /setPendingEpisodeTarget\(href\.slice\(1\)\)/);
assert.match(caseFile, /setActiveStage\("diagnose"\)/);
assert.match(classificationComponent, /role\?\.startsWith\("ambiguous-boundary"\)/);
