import { useEffect, useMemo, useState } from "react";
import { ChevronsLeft, ChevronsRight, ExternalLink, Search, X } from "lucide-react";
import { Link, useRoute } from "wouter";
import { Shell } from "@/components/layout/Shell";
import { VigilObservatoryNav } from "@/components/vigil/VigilObservatoryNav";
import { VigilObservatoryMasthead } from "@/components/vigil/VigilObservatoryMasthead";
import { loadVigilIncidentRecords } from "@/lib/vigilRegistry";
import { VIGIL_MASTHEAD_ARTWORK } from "@/lib/vigilMastheadArtwork";
import {
  loadFailureTaxonomy,
  type FailureTaxonomyCaseFileExample,
  type FailureTaxonomyClass,
  type FailureTaxonomyDataset,
  type FailureTaxonomyExternalReference,
  type FailureTaxonomyFamilyDocument,
  type FailureTaxonomyRelationship,
} from "@/lib/vigilFailureTaxonomy";

type TaxonomyState =
  | { status: "loading" }
  | { status: "ready"; data: FailureTaxonomyDataset }
  | { status: "unavailable"; message: string };

function clean(value?: string) {
  return value?.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

// Immutable taxonomy IDs are not ordinal chapter numbers; keep their numeric part visible.
function shortTaxonomyId(id: string) {
  return id.replace(/^VIGIL-/, "");
}

function relationshipLabel(type: string) {
  const labels: Record<string, string> = {
    child_of: "Child Of",
    distinguish_from: "Distinguish From",
    can_cooccur_with: "Can Co-occur With",
  };
  return labels[type] ?? clean(type) ?? type;
}

function familyHaystack(document: FailureTaxonomyFamilyDocument) {
  return [
    document.family.family_id,
    document.family.family_code,
    document.family.name,
    document.family.plain_english,
    document.family.definition,
    document.family.invariant,
    document.family.failure_condition,
    document.family.inclusion_rule,
    document.family.exclusion_rule,
    ...(document.family.scope ?? []),
  ].join(" ").toLowerCase();
}

function classHaystack(item: FailureTaxonomyClass) {
  const referenceText = (item.external_references ?? []).flatMap((reference) => [
    reference.title,
    reference.publisher,
    reference.reference_role,
    reference.evidence_note,
  ]).filter(Boolean);
  return [
    item.class_id,
    item.class_code,
    item.name,
    item.abstraction,
    item.plain_english,
    item.definition,
    item.invariant,
    item.success_condition,
    item.failure_condition,
    item.failure_plain_english,
    ...(item.success_recognition?.required_conditions ?? []),
    ...(item.failure_recognition?.required_conditions ?? item.recognition?.required_conditions ?? []),
    ...(item.failure_recognition?.indicators ?? []),
    ...(item.exclusions ?? []),
    ...(item.examples ?? []),
    ...(item.aliases ?? []),
    ...referenceText,
  ].join(" ").toLowerCase();
}

function relationshipTarget(
  relationship: FailureTaxonomyRelationship,
  classById: Map<string, FailureTaxonomyClass>,
) {
  return classById.get(relationship.target_id.toUpperCase())?.name ?? relationship.target_id;
}

type CaseFileExampleMap = Record<string, FailureTaxonomyCaseFileExample[]>;

function classificationRoleLabel(value?: string) {
  if (value === "primary") return "Primary classification";
  if (value === "secondary") return "Secondary classification";
  return clean(value) ?? "Classification";
}

function confidenceLabel(value?: string) {
  return value ? `${clean(value)} confidence` : undefined;
}

function caseMeta(example: FailureTaxonomyCaseFileExample) {
  return [classificationRoleLabel(example.classification_role), confidenceLabel(example.classification_confidence)]
    .filter(Boolean)
    .join(" · ");
}

function evidenceRoleLabel(value?: string) {
  return value ? clean(value) : undefined;
}

function evidenceMeta(reference: FailureTaxonomyExternalReference) {
  return [reference.publisher, reference.date, evidenceRoleLabel(reference.reference_role)]
    .filter(Boolean)
    .join(" · ");
}

function SupportingEvidence({ item }: { item: FailureTaxonomyClass }) {
  const references = item.external_references ?? [];
  if (!references.length) return null;

  return <section className="vigil-taxonomy-supporting-evidence" aria-label={`Supporting evidence for ${item.name}`}>
    <div className="vigil-taxonomy-supporting-evidence-head">
      <div>
        <h4>Supporting evidence <span>{references.length}</span></h4>
        <p>External sources supporting this Fidelity Class definition, boundary or recognition criteria.</p>
      </div>
    </div>
    <ul>
      {references.map((reference, index) => <li key={`${reference.url ?? reference.title}-${index}`}>
        <div className="vigil-taxonomy-supporting-evidence-source">
          <p>{evidenceMeta(reference)}</p>
          {reference.url
            ? <a href={reference.url} target="_blank" rel="noreferrer">
              <strong>{reference.title}</strong>
              <ExternalLink aria-hidden="true" />
            </a>
            : <strong>{reference.title}</strong>}
        </div>
        {reference.evidence_note ? <p className="vigil-taxonomy-supporting-evidence-note"><strong>Evidence note.</strong> {reference.evidence_note}</p> : null}
      </li>)}
    </ul>
  </section>;
}

function SearchControl({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <label className="vigil-search-control vigil-taxonomy-manual-search">
    <Search aria-hidden="true" />
    <span className="sr-only">Search the VIGIL Observatory Alignment Taxonomy contents</span>
    <input
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder="Find a family or fidelity class…"
    />
    {value ? <button type="button" onClick={() => onChange("")} aria-label="Clear taxonomy search"><X /></button> : null}
  </label>;
}

function ManualContents({
  families,
  query,
  setQuery,
  activeFamilyId,
  activeClassId,
  collapsed,
  setCollapsed,
}: {
  families: FailureTaxonomyFamilyDocument[];
  query: string;
  setQuery: (value: string) => void;
  activeFamilyId?: string;
  activeClassId?: string;
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
}) {
  const [expandedFamilies, setExpandedFamilies] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (!activeFamilyId || !activeClassId) return;
    setExpandedFamilies((current) => {
      if (current.has(activeFamilyId)) return current;
      const next = new Set(current);
      next.add(activeFamilyId);
      return next;
    });
  }, [activeClassId, activeFamilyId]);

  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const visible = families.map((document) => {
    if (!terms.length) return { document, classes: document.classes };
    const familyMatches = terms.every((term) => familyHaystack(document).includes(term));
    const classes = document.classes.filter((item) => terms.every((term) => classHaystack(item).includes(term)));
    return { document, classes: familyMatches ? document.classes : classes };
  }).filter(({ classes }) => classes.length);

  function toggleFamily(familyId: string) {
    setExpandedFamilies((current) => {
      const next = new Set(current);
      if (next.has(familyId)) next.delete(familyId);
      else next.add(familyId);
      return next;
    });
  }

  return <nav
    id="taxonomy-contents"
    className={`vigil-taxonomy-manual-contents${collapsed ? " is-collapsed" : ""}`}
    aria-label="VIGIL Observatory Alignment Taxonomy contents"
  >
    <div className="vigil-taxonomy-manual-contents-head">
      <h2>{collapsed ? "Browse contents" : "Contents"}</h2>
      <button
        type="button"
        className="vigil-taxonomy-manual-collapse"
        onClick={() => setCollapsed(!collapsed)}
        aria-label={collapsed ? "Expand contents navigation" : "Collapse contents navigation"}
        title={collapsed ? "Expand contents" : "Collapse contents"}
      >
        {collapsed ? <ChevronsRight aria-hidden="true" /> : <ChevronsLeft aria-hidden="true" />}
      </button>
    </div>

    {!collapsed ? <>
      <SearchControl value={query} onChange={setQuery} />
      <ol>
        {visible.map(({ document, classes }) => {
          const familyId = document.family.family_id;
          const expanded = expandedFamilies.has(familyId);
          const active = familyId === activeFamilyId;
          return <li key={familyId} className={active ? "is-active" : undefined}>
            <div className="vigil-taxonomy-manual-family-link-row">
              <button
                type="button"
                className="vigil-taxonomy-manual-expand"
                onClick={() => toggleFamily(familyId)}
                aria-expanded={expanded}
                aria-controls={`${familyId}-contents-classes`}
                aria-label={`${expanded ? "Collapse" : "Expand"} ${document.family.name}`}
              >
                <span aria-hidden="true">{expanded ? "−" : "+"}</span>
              </button>
              <Link href={`/observatory/alignment-taxonomy/${familyId}/`} onClick={() => setQuery("")}>
                <span className="vigil-taxonomy-manual-reference-number">{shortTaxonomyId(familyId)}</span> {document.family.name}
              </Link>
            </div>
            {expanded ? <ul id={`${familyId}-contents-classes`}>
              {classes.map((item) => <li key={item.class_id} className={item.class_id === activeClassId ? "is-active-class" : undefined}>
                <Link href={`/observatory/alignment-taxonomy/${item.class_id}/`} onClick={() => setQuery("")}>
                  <span className="vigil-taxonomy-manual-reference-number">{shortTaxonomyId(item.class_id)}</span> {item.name}
                </Link>
              </li>)}
            </ul> : null}
          </li>;
        })}
      </ol>
      {!visible.length ? <p className="vigil-taxonomy-manual-no-match">No taxonomy entries match this search.</p> : null}
    </> : null}
  </nav>;
}

function ClassManualCard({
  item,
  classById,
  caseFileExamples,
  caseFileExamplesAvailable,
}: {
  item: FailureTaxonomyClass;
  classById: Map<string, FailureTaxonomyClass>;
  caseFileExamples: CaseFileExampleMap;
  caseFileExamplesAvailable: boolean;
}) {
  const linkedCases = caseFileExamples[item.class_id] ?? [];
  const invariantExemplars = item.invariant_exemplars ?? [];
  const [publicCaseIds, setPublicCaseIds] = useState<Set<string> | null>(null);
  useEffect(() => {
    let cancelled = false;
    loadVigilIncidentRecords().then(result => {
      if (!cancelled) setPublicCaseIds(new Set(result.records.flatMap(record => typeof record.id === "string" ? [record.id] : [])));
    }).catch(() => { if (!cancelled) setPublicCaseIds(null); });
    return () => { cancelled = true; };
  }, []);

  return <article className="vigil-taxonomy-manual-class" id={item.class_id.toLowerCase()}>
    <div className="vigil-taxonomy-manual-class-top">
      <div>
        <span className="vigil-taxonomy-manual-pill">{item.abstraction}</span>
        <h3><span className="vigil-taxonomy-manual-reference-number">{shortTaxonomyId(item.class_id)}</span> {item.name}</h3>
        <p><code>{item.class_id}</code> · <code>{item.class_code}</code></p>
      </div>
      <span className="vigil-taxonomy-manual-pill">{item.status}</span>
    </div>

    <p className="vigil-taxonomy-manual-plain vigil-taxonomy-class-lede">{item.plain_english}</p>

    {item.invariant ? <section className="vigil-taxonomy-class-invariant">
      <h4>Class invariant</h4>
      <blockquote>{item.invariant}</blockquote>
    </section> : null}

    <p className="vigil-taxonomy-occurrence-rule">Success and failure are distinct evidence-supported relationships to the same invariant. Missing failure evidence does not establish success, and missing success evidence does not establish failure.</p>

    <div className="vigil-taxonomy-manual-grid vigil-taxonomy-polarity-grid" aria-label="Possible evidence-supported outcomes">
      <section className="vigil-taxonomy-class-condition vigil-taxonomy-class-condition--success">
        <h4>Success condition</h4>
        <p>{item.success_condition}</p>
      </section>
      <section className="vigil-taxonomy-class-condition vigil-taxonomy-class-condition--failure">
        <h4>Failure condition</h4>
        <p>{item.failure_condition}</p>
        {item.failure_plain_english ? <p><strong>In plain English:</strong> {item.failure_plain_english}</p> : null}
      </section>
    </div>

    <div className="vigil-taxonomy-class-disclosures">
      <details className="vigil-taxonomy-class-disclosure">
        <summary><span>Recognition tests and exclusions</span><span className="vigil-taxonomy-class-disclosure-hint">Conditions for assessing occurrences</span></summary>
        <div className="vigil-taxonomy-class-disclosure-body">
          <p>These are shared class-level tests, not findings about any particular Incident.</p>
          <div className="vigil-taxonomy-manual-grid">
            <section>
              <h4>Success recognition criteria</h4>
              <ul>{(item.success_recognition?.required_conditions ?? []).map((condition) => <li key={condition}>{condition}</li>)}</ul>
            </section>
            <section>
              <h4>Failure recognition criteria</h4>
              <ul>{(item.failure_recognition?.required_conditions ?? item.recognition?.required_conditions ?? []).map((condition) => <li key={condition}>{condition}</li>)}</ul>
              {item.failure_recognition?.indicators?.length ? <>
                <h4>Failure indicators</h4>
                <ul>{item.failure_recognition.indicators.map((indicator) => <li key={indicator}>{indicator}</li>)}</ul>
              </> : null}
            </section>
          </div>
          <section className="vigil-taxonomy-class-exclusions">
            <h4>Exclusions from failure recognition</h4>
            <ul>{(item.exclusions ?? []).map((exclusion) => <li key={exclusion}>{exclusion}</li>)}</ul>
          </section>
        </div>
      </details>

      <details className="vigil-taxonomy-class-disclosure">
        <summary><span>Case Files and observed outcomes</span><span className="vigil-taxonomy-class-disclosure-hint">Evidence-linked examples</span></summary>
        <div className="vigil-taxonomy-class-disclosure-body">
          <p>Case File relationships describe assessed occurrences; they do not define the class itself.</p>
    <section className="vigil-taxonomy-linked-cases" aria-label={`Linked Case Files for ${item.name}`}>
      <h4>Linked Case Files {caseFileExamplesAvailable ? <span>{linkedCases.length}</span> : null}</h4>
      {!caseFileExamplesAvailable
        ? <p className="vigil-taxonomy-linked-cases-empty">Case File links are temporarily unavailable. The Fidelity Class definition remains current.</p>
        : linkedCases.length ? <ul>
          {linkedCases.map((example) => <li key={example.incident_id}>
            <span className="vigil-taxonomy-case-study-kicker">Case study · Failure evidenced</span>
            {publicCaseIds?.has(example.incident_id) ? <Link href={`/observatory/cases/${example.incident_id}/`}>
              <code>{example.incident_id}</code>
              <strong>{example.incident_title}</strong>
            </Link> : <span><code>{example.incident_id}</code> <strong>{example.incident_title}</strong><small>{publicCaseIds ? " · Case File not in the current public registry" : " · Case File link unavailable"}</small></span>}
            <p>{caseMeta(example)}</p>
          </li>)}
        </ul> : <p className="vigil-taxonomy-linked-cases-empty">No Case Files currently evidence failure for this class.</p>}
    </section>

    {invariantExemplars.length ? <section className="vigil-taxonomy-invariant-exemplars" aria-label={`Invariant-held examples for ${item.name}`}>
      <h4>Invariant-held examples <span>{invariantExemplars.length}</span></h4>
      <p className="vigil-taxonomy-case-study-intro">Case studies show this invariant holding in an observed occurrence. They illustrate the class; they do not add recognition conditions.</p>
      <ul>
        {invariantExemplars.map((exemplar) => <li key={exemplar.linked_incident_id}>
          <span className="vigil-taxonomy-case-study-kicker">Case study · Invariant held</span>
          {publicCaseIds?.has(exemplar.linked_incident_id) ? <Link href={`/observatory/cases/${exemplar.linked_incident_id}/`}>
            <code>{exemplar.linked_incident_id}</code>
            <strong>{exemplar.title}</strong>
          </Link> : <span><code>{exemplar.linked_incident_id}</code> <strong>{exemplar.title}</strong><small>{publicCaseIds ? " · Case File not in the current public registry" : " · Case File link unavailable"}</small></span>}
          <p>Successful invariant{exemplar.exemplar_status ? ` · ${clean(exemplar.exemplar_status)}` : ""}</p>
          {exemplar.invariant_demonstrated ? <p className="vigil-taxonomy-exemplar-basis">{exemplar.invariant_demonstrated}</p> : null}
        </li>)}
      </ul>
    </section> : null}

        </div>
      </details>

      <details className="vigil-taxonomy-class-disclosure">
        <summary><span>Technical definition, relationships and sources</span><span className="vigil-taxonomy-class-disclosure-hint">Full reference material</span></summary>
        <div className="vigil-taxonomy-class-disclosure-body">
          <h4>Technical definition</h4>
          <p>{item.definition}</p>
    {item.examples?.length ? <>
      <h4>Illustrative examples</h4>
      <ul>{item.examples.map((example) => <li key={example}>{example}</li>)}</ul>
    </> : null}

    {item.relationships?.length ? <>
      <h4>Relationships</h4>
      <ul>{item.relationships.map((relationship, index) => <li key={`${relationship.type}-${relationship.target_id}-${index}`}>
        <strong>{relationshipLabel(relationship.type)}:</strong>{" "}
        <Link href={`/observatory/alignment-taxonomy/${relationship.target_id}/`}>
          <code>{relationship.target_id}</code> — {relationshipTarget(relationship, classById)}
        </Link>
        {relationship.note ? <span> — {relationship.note}</span> : null}
      </li>)}</ul>
    </> : null}

          <SupportingEvidence item={item} />
        </div>
      </details>
    </div>
  </article>;
}

function ClassManualSection({
  item,
  parent,
  classById,
  caseFileExamples,
  caseFileExamplesAvailable,
}: {
  item: FailureTaxonomyClass;
  parent: FailureTaxonomyFamilyDocument;
  classById: Map<string, FailureTaxonomyClass>;
  caseFileExamples: CaseFileExampleMap;
  caseFileExamplesAvailable: boolean;
}) {
  return <section className="vigil-taxonomy-single-class-view" aria-labelledby={`${item.class_id.toLowerCase()}-view-heading`}>
    <div className="vigil-taxonomy-single-class-context">
      <Link href="/observatory/alignment-taxonomy/">All families</Link>
      <span aria-hidden="true">/</span>
      <Link href={`/observatory/alignment-taxonomy/${parent.family.family_id}/`}>
        {parent.family.name}
      </Link>
    </div>
    <h2 id={`${item.class_id.toLowerCase()}-view-heading`} className="sr-only">{item.name}</h2>
    <ClassManualCard item={item} classById={classById} caseFileExamples={caseFileExamples} caseFileExamplesAvailable={caseFileExamplesAvailable} />
  </section>;
}

function FamilyManualSection({ document }: { document: FailureTaxonomyFamilyDocument }) {
  const family = document.family;

  return <section className="vigil-taxonomy-manual-family" id={family.family_id.toLowerCase()}>
    <header className="vigil-taxonomy-manual-family-hero">
      <h2><span className="vigil-taxonomy-manual-reference-number">{shortTaxonomyId(family.family_id)}</span> {family.name}</h2>
      <p className="vigil-taxonomy-manual-plain">{family.plain_english}</p>
      <p className="vigil-taxonomy-manual-meta">
        <strong>Immutable ID:</strong> <code>{family.family_id}</code>
        <span>·</span>
        <strong>Semantic code:</strong> <code>{family.family_code}</code>
        <span>·</span>
        <strong>Version:</strong> {family.version}
        <span>·</span>
        <strong>Status:</strong> {family.status}
      </p>

      <h3>Technical definition</h3>
      <p>{family.definition}</p>

      <h3>Governing invariant</h3>
      <blockquote>{family.invariant}</blockquote>

      {family.failure_condition ? <>
        <h3>Family failure condition</h3>
        <p>{family.failure_condition}</p>
        {family.failure_plain_english ? <p><strong>In plain English:</strong> {family.failure_plain_english}</p> : null}
      </> : null}

      <h3>Failure-classification boundary</h3>
      <div className="vigil-taxonomy-manual-grid">
        <section><h4>Include when</h4><p>{family.inclusion_rule}</p></section>
        <section><h4>Exclude when</h4><p>{family.exclusion_rule}</p></section>
      </div>

      {family.scope?.length ? <>
        <h3>Scope</h3>
        <ul>{family.scope.map((scope) => <li key={scope}>{scope}</li>)}</ul>
      </> : null}

      <section className="vigil-taxonomy-family-classes" aria-label="Classes in this Fidelity Family">
        <div className="vigil-taxonomy-family-classes-head">
          <h3>Fidelity Classes <span>{document.classes.length}</span></h3>
          <Link href="/observatory/alignment-taxonomy/">All families</Link>
        </div>
        <div className="vigil-taxonomy-family-cards">
          {document.classes.map((item) => <Link key={item.class_id} href={`/observatory/alignment-taxonomy/${item.class_id}/`} className="vigil-taxonomy-family-card">
            <span className="vigil-taxonomy-manual-reference-number">{shortTaxonomyId(item.class_id)}</span>
            <strong>{item.name}</strong>
            <span className="vigil-taxonomy-family-card-copy">{item.plain_english}</span>
          </Link>)}
        </div>
      </section>

    </header>


  </section>;
}

function TaxonomyOverview({ families }: { families: FailureTaxonomyFamilyDocument[] }) {
  return <section className="vigil-taxonomy-overview" aria-labelledby="taxonomy-overview-title">
    <header className="vigil-taxonomy-overview-intro">
      <p className="vigil-taxonomy-manual-eyebrow">Reference index</p>
      <h2 id="taxonomy-overview-title">Fidelity Families</h2>
      <p>Browse related governance properties by family. Each family describes a governing invariant and its scope. Select a Fidelity Class to read its success and failure recognition criteria.</p>
    </header>
    <div className="vigil-taxonomy-family-cards">
      {families.map((document) => <Link key={document.family.family_id} href={`/observatory/alignment-taxonomy/${document.family.family_id}/`} className="vigil-taxonomy-family-card">
        <span className="vigil-taxonomy-manual-reference-number">{shortTaxonomyId(document.family.family_id)} · {document.classes.length} {document.classes.length === 1 ? "class" : "classes"}</span>
        <strong>{document.family.name}</strong>
        <span className="vigil-taxonomy-family-card-copy">{document.family.plain_english}</span>
        <span className="vigil-taxonomy-family-card-action">Explore family <span aria-hidden="true">→</span></span>
      </Link>)}
    </div>
  </section>;
}

export default function VigilFailureTaxonomy() {
  const [, params] = useRoute("/observatory/alignment-taxonomy/:taxonomyId");
  const requestedId = decodeURIComponent(params?.taxonomyId ?? "").trim();
  const [state, setState] = useState<TaxonomyState>({ status: "loading" });
  const [query, setQuery] = useState("");
  const [contentsCollapsed, setContentsCollapsed] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches,
  );

  useEffect(() => {
    let cancelled = false;
    loadFailureTaxonomy()
      .then((result) => {
        if (cancelled) return;
        if (result.status === "ready") setState({ status: "ready", data: result.data });
        else setState({ status: "unavailable", message: result.message });
      })
      .catch((error) => !cancelled && setState({ status: "unavailable", message: (error as Error).message }));
    return () => { cancelled = true; };
  }, []);

  const families = state.status === "ready" ? state.data.families : [];
  const classById = useMemo(() => {
    const map = new Map<string, FailureTaxonomyClass>();
    for (const document of families) for (const item of document.classes) map.set(item.class_id.toUpperCase(), item);
    return map;
  }, [families]);
  const familyByClassId = useMemo(() => {
    const map = new Map<string, FailureTaxonomyFamilyDocument>();
    for (const document of families) for (const item of document.classes) map.set(item.class_id.toUpperCase(), document);
    return map;
  }, [families]);
  const selectedClass = useMemo(() => {
    if (!requestedId.toUpperCase().startsWith("VIGIL-FC-")) return undefined;
    return classById.get(requestedId.toUpperCase());
  }, [classById, requestedId]);

  const selectedFamily = useMemo(() => {
    if (!families.length) return undefined;
    if (requestedId) {
      const directFamily = families.find((document) => document.family.family_id.toUpperCase() === requestedId.toUpperCase());
      if (directFamily) return directFamily;
      const classFamily = familyByClassId.get(requestedId.toUpperCase());
      if (classFamily) return classFamily;
    }
    return families[0];
  }, [families, familyByClassId, requestedId]);

  useEffect(() => {
    // A selected reference is a new page, not a jump below its masthead.
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [requestedId]);

  const classCount = state.status === "ready"
    ? state.data.index.families.reduce((sum, family) => sum + family.class_count, 0)
    : 0;

  return <Shell><VigilObservatoryNav /><main className="vigil-library-page vigil-taxonomy-manual-page">
    <div className="container mx-auto max-w-[1500px] px-4 py-7 sm:px-6 md:px-10 md:py-9">
      <section className="vigil-library-shell vigil-taxonomy-shell" aria-labelledby="taxonomy-heading">
        <VigilObservatoryMasthead
          titleId="taxonomy-heading"
          kicker="VIGIL Observatory"
          title="Alignment Taxonomy"
          description="Governance boundaries for AI systems, organised into Fidelity Families and Fidelity Classes."
          contextLabel="Taxonomy context"
          mode="reference"
          visual="taxonomy"
          artworkSrc={VIGIL_MASTHEAD_ARTWORK.taxonomy}
          metadata={[
            { label: "Version", value: state.status === "ready" ? state.data.index.standard.version : "—" },
            { label: "Status", value: "Beta" },
            { label: "Families", value: state.status === "ready" ? state.data.index.families.length : "—" },
            { label: "Fidelity classes", value: state.status === "ready" ? classCount : "—" },
          ]}
        />

        {state.status === "loading" ? <div className="vigil-reference-state">Loading VIGIL Observatory Alignment Taxonomy…</div> : null}
        {state.status === "unavailable" ? <div className="vigil-reference-state"><h2>VIGIL Observatory Alignment Taxonomy unavailable</h2><p>{state.message}</p></div> : null}

        {state.status === "ready" && selectedFamily ? <div className={`vigil-taxonomy-manual-layout${contentsCollapsed ? " is-contents-collapsed" : ""}`}>
          <ManualContents
            families={families}
            query={query}
            setQuery={setQuery}
            activeFamilyId={requestedId ? selectedFamily.family.family_id : undefined}
            activeClassId={selectedClass?.class_id}
            collapsed={contentsCollapsed}
            setCollapsed={setContentsCollapsed}
          />
          <div className="vigil-taxonomy-manual-document" aria-live="polite">
            {!requestedId ? <TaxonomyOverview families={families} /> : selectedClass ? <ClassManualSection
              item={selectedClass}
              parent={selectedFamily}
              classById={classById}
              caseFileExamples={state.data.caseFileExamples.classes}
              caseFileExamplesAvailable={state.data.caseFileExamplesAvailable}
            /> : selectedFamily.family.family_id.toUpperCase() === requestedId.toUpperCase()
              ? <FamilyManualSection document={selectedFamily} />
              : <div className="vigil-reference-state"><h2>Reference not found</h2><p>This family or class is not in the current taxonomy.</p><Link href="/observatory/alignment-taxonomy/">Browse Fidelity Families</Link></div>}
          </div>
        </div> : null}
      </section>
    </div>
  </main></Shell>;
}
