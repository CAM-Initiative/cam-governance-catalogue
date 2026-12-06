#!/usr/bin/env python3
"""Validate that website source edits update the published /docs output.

This repository publishes GitHub Pages from docs/. The guard is intentionally
repo-level and diff-based: when website source files change in a branch or local
working tree, the same diff must include the corresponding generated output.
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from urllib.parse import unquote, urljoin, urlsplit
from pathlib import Path
from typing import Iterable

DOCS_OUTPUT_PREFIX = "docs/"
GENERATED_ASSET_PREFIX = "docs/assets/"
GENERATED_ENTRYPOINTS = {
    "docs/index.html",
    "docs/404.html",
}
PUBLIC_SOURCE_PREFIX = "src/public/"
SOURCE_ENTRYPOINT = "src/index.html"
VIGIL_FALLBACK = Path("docs/data/vigil-registry-fallback.json")
VIGIL_SITEMAP = Path("docs/sitemap.xml")
VIGIL_CASE_ROOT = Path("docs/observatory/cases")
VIGIL_CASE_URL_PREFIX = "https://www.cam-initiative.org/observatory/cases/"

HOMEPAGE = Path("docs/index.html")
HOMEPAGE_PRIMARY_ROUTES = (
    "/about/",
    "/observatory/",
    "/observatory/cases/",
    "/observatory/alignment-taxonomy/",
    "/observatory/ai-governance-standards/",
    "/observatory/harm-impact-assessment/",
    "/knowledge-base/",
    "/datasets/",
    "/policy/",
    "/licensing/",
)

# The website is a Vite app rooted at src/ (see vite.config.ts). Keep this list
# intentionally focused on files that feed the published site, and avoid VIGIL
# record data, schemas, validators, and repository documentation.
WEBSITE_SOURCE_PREFIXES = (
    "src/",
)

# Build/export metadata that can change the generated /docs entrypoints/assets.
WEBSITE_SOURCE_FILES = (
    "vite.config.ts",
    "scripts/prepare-github-pages.js",
)

IGNORED_SOURCE_PREFIXES = (
    "docs/",
    ".github/",
)


def run_git(args: list[str], *, check: bool = True) -> str:
    result = subprocess.run(
        ["git", *args],
        check=False,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    if check and result.returncode != 0:
        message = result.stderr.strip() or result.stdout.strip()
        raise RuntimeError(f"git {' '.join(args)} failed: {message}")
    return result.stdout.strip()


def repo_root() -> Path:
    return Path(run_git(["rev-parse", "--show-toplevel"])).resolve()


def ref_exists(ref: str) -> bool:
    if not ref:
        return False
    result = subprocess.run(
        ["git", "rev-parse", "--verify", "--quiet", f"{ref}^{{commit}}"],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        text=True,
    )
    return result.returncode == 0


def event_base_sha() -> str | None:
    event_path = os.environ.get("GITHUB_EVENT_PATH")
    if not event_path:
        return None
    try:
        event = json.loads(Path(event_path).read_text())
    except (OSError, json.JSONDecodeError):
        return None

    pull_request = event.get("pull_request") or {}
    base_sha = ((pull_request.get("base") or {}).get("sha") or "").strip()
    if base_sha:
        return base_sha

    before = (event.get("before") or "").strip()
    if before and set(before) != {"0"}:
        return before

    return None


def resolve_base_ref(explicit_base: str | None) -> str:
    candidates = [
        explicit_base,
        os.environ.get("DOCS_VALIDATION_BASE_SHA"),
        os.environ.get("GITHUB_BASE_SHA"),
        event_base_sha(),
        os.environ.get("GITHUB_BASE_REF") and f"origin/{os.environ['GITHUB_BASE_REF']}",
        "origin/main",
        "main",
        "origin/master",
        "master",
        "HEAD~1",
    ]

    for candidate in candidates:
        if candidate and ref_exists(candidate):
            return candidate

    raise RuntimeError(
        "Could not determine a git base ref for docs publication validation. "
        "Pass --base <ref>, set DOCS_VALIDATION_BASE_SHA, or fetch origin/main."
    )


def committed_changed_paths(base_ref: str) -> set[str]:
    # Compare against the merge base so local branches and PR branches both work.
    merge_base = run_git(["merge-base", base_ref, "HEAD"])
    diff_output = run_git(["diff", "--name-only", "--diff-filter=ACMRTUXB", merge_base, "HEAD"])
    return {line.strip() for line in diff_output.splitlines() if line.strip()}


def local_changed_paths() -> set[str]:
    # Include staged and unstaged local edits so contributors can run the guard
    # before committing. CI checkouts are clean, so this is a no-op there.
    paths: set[str] = set()
    for args in (
        ["diff", "--name-only", "--diff-filter=ACMRTUXB"],
        ["diff", "--cached", "--name-only", "--diff-filter=ACMRTUXB"],
        ["ls-files", "--others", "--exclude-standard"],
    ):
        output = run_git(args)
        paths.update(line.strip() for line in output.splitlines() if line.strip())
    return paths


def normalize(path: str) -> str:
    return path.replace(os.sep, "/").lstrip("./")


def is_docs_output(path: str) -> bool:
    return normalize(path).startswith(DOCS_OUTPUT_PREFIX)


def is_website_source(path: str) -> bool:
    normalized = normalize(path)
    if any(normalized.startswith(prefix) for prefix in IGNORED_SOURCE_PREFIXES):
        return False
    if normalized in WEBSITE_SOURCE_FILES:
        return True
    return any(normalized.startswith(prefix) for prefix in WEBSITE_SOURCE_PREFIXES)


def is_bundle_source(path: str) -> bool:
    normalized = normalize(path)
    # vite.config.ts can alter the generated bundle. The Pages post-processor
    # changes route entrypoints/sitemap without necessarily changing hashed assets.
    if normalized == "vite.config.ts":
        return True
    return (
        normalized.startswith("src/")
        and not normalized.startswith(PUBLIC_SOURCE_PREFIX)
        and normalized != SOURCE_ENTRYPOINT
    )


def expected_public_output(path: str) -> str | None:
    normalized = normalize(path)
    if not normalized.startswith(PUBLIC_SOURCE_PREFIX):
        return None
    relative_path = normalized.removeprefix(PUBLIC_SOURCE_PREFIX)
    return f"docs/{relative_path}"


def format_paths(paths: Iterable[str]) -> str:
    sorted_paths = sorted(paths)
    if not sorted_paths:
        return "  (none)"
    return "\n".join(f"  - {path}" for path in sorted_paths[:40]) + (
        f"\n  ... and {len(sorted_paths) - 40} more" if len(sorted_paths) > 40 else ""
    )



def validate_homepage_crawl_navigation() -> list[str]:
    """Ensure the published homepage exposes key site links before JS execution."""
    import re

    errors: list[str] = []
    if not HOMEPAGE.is_file():
        return [f"Required homepage is missing: {HOMEPAGE}"]

    html = HOMEPAGE.read_text()
    if html.count('data-static-crawl-fallback="home"') != 1:
        errors.append("docs/index.html must contain exactly one static homepage crawl fallback.")

    if '<link rel="canonical" href="https://www.cam-initiative.org/" />' not in html:
        errors.append("docs/index.html must retain the canonical HTTPS www homepage URL.")

    nav = re.search(
        r'<nav\b[^>]*aria-label="CAM Initiative primary navigation"[^>]*>(.*?)</nav>',
        html,
        flags=re.DOTALL,
    )
    if not nav:
        errors.append("docs/index.html must expose a primary navigation element before JavaScript runs.")
        return errors

    hrefs = set(re.findall(r'<a\b[^>]*href="([^"]+)"', nav.group(1)))
    for route in HOMEPAGE_PRIMARY_ROUTES:
        if route not in hrefs:
            errors.append(f"Homepage HTML is missing required crawlable link: {route}")
        page = Path("docs") / route.lstrip("/") / "index.html"
        if not page.is_file():
            errors.append(f"Homepage crawlable link has no published static entrypoint: {page}")

    if not VIGIL_SITEMAP.is_file():
        errors.append(f"Cannot check homepage links against missing {VIGIL_SITEMAP}.")
    else:
        sitemap = VIGIL_SITEMAP.read_text()
        for route in HOMEPAGE_PRIMARY_ROUTES:
            if f"<loc>https://www.cam-initiative.org{route}</loc>" not in sitemap:
                errors.append(f"Homepage primary route is missing from the canonical sitemap: {route}")

    return errors


def validate_vigil_publication_integrity() -> list[str]:
    """Verify that published VIGIL cases, fallback data, and sitemap stay in lockstep."""
    errors: list[str] = []

    for required_path in (VIGIL_FALLBACK, VIGIL_SITEMAP, VIGIL_CASE_ROOT):
        if not required_path.exists():
            errors.append(f"Required VIGIL publication artifact is missing: {required_path}")
    if errors:
        return errors

    try:
        fallback = json.loads(VIGIL_FALLBACK.read_text())
    except (OSError, json.JSONDecodeError) as exc:
        return [f"Could not parse {VIGIL_FALLBACK}: {exc}"]

    records = fallback.get("records")
    if not isinstance(records, list):
        return [f"{VIGIL_FALLBACK} must contain a records array."]

    record_ids = [
        record.get("id")
        for record in records
        if isinstance(record, dict)
        and record.get("record_type") == "incident"
        and isinstance(record.get("id"), str)
    ]
    record_lastmods = {
        record["id"]: record.get("record_last_updated")
        for record in records
        if isinstance(record, dict)
        and record.get("record_type") == "incident"
        and isinstance(record.get("id"), str)
        and isinstance(record.get("record_last_updated"), str)
        and record.get("record_last_updated")
    }
    if len(record_ids) != len(records):
        errors.append(
            f"{VIGIL_FALLBACK} contains non-Incident records or records without string ids."
        )

    declared_count = fallback.get("record_count")
    if declared_count != len(record_ids):
        errors.append(
            f"{VIGIL_FALLBACK} declares record_count={declared_count!r}, "
            f"but contains {len(record_ids)} Incident records."
        )

    duplicates = sorted({record_id for record_id in record_ids if record_ids.count(record_id) > 1})
    if duplicates:
        errors.append(
            "Duplicate Incident ids in VIGIL fallback: " + ", ".join(duplicates)
        )

    try:
        sitemap_root = ET.parse(VIGIL_SITEMAP).getroot()
    except (OSError, ET.ParseError) as exc:
        return errors + [f"Could not parse {VIGIL_SITEMAP}: {exc}"]

    namespace = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    sitemap_urls = [
        loc.text.strip()
        for loc in sitemap_root.findall("sm:url/sm:loc", namespace)
        if loc.text and loc.text.strip()
    ]
    # Only overview pages are search landing pages; individual reference
    # pages stay linkable, but must not be submitted in this sitemap.
    detail_roots = (
        "https://www.cam-initiative.org/observatory/alignment-taxonomy/",
        "https://www.cam-initiative.org/observatory/ai-governance-standards/",
    )
    for root_url in detail_roots:
        if root_url not in sitemap_urls:
            errors.append(f"Reference overview missing from sitemap: {root_url}")
        detail_urls = [url for url in sitemap_urls if url.startswith(root_url) and url != root_url]
        if detail_urls:
            errors.append(f"Reference detail URLs must not be in sitemap: {detail_urls[:5]}")
        detail_dir = Path("docs") / root_url.removeprefix("https://www.cam-initiative.org/")
        if detail_dir.is_dir():
            for entry in detail_dir.iterdir():
                html_path = entry / "index.html"
                if entry.is_dir() and html_path.is_file() and '<meta name="robots" content="noindex, follow" />' not in html_path.read_text():
                    errors.append(f"Reference page missing noindex: {html_path}")

    sitemap_lastmods = {}
    for url_node in sitemap_root.findall("sm:url", namespace):
        loc_node = url_node.find("sm:loc", namespace)
        lastmod_node = url_node.find("sm:lastmod", namespace)
        if loc_node is None or not loc_node.text or lastmod_node is None or not lastmod_node.text:
            continue
        sitemap_lastmods[loc_node.text.strip()] = lastmod_node.text.strip()
    noncanonical_directory_urls = sorted(
        url for url in sitemap_urls
        if url != "https://www.cam-initiative.org/" and not url.endswith("/")
    )
    if noncanonical_directory_urls:
        errors.append(
            "Directory-backed sitemap URLs must use trailing slashes: "
            + ", ".join(noncanonical_directory_urls[:10])
            + (" ..." if len(noncanonical_directory_urls) > 10 else "")
        )

    sitemap_case_ids = [
        url.removeprefix(VIGIL_CASE_URL_PREFIX).rstrip("/")
        for url in sitemap_urls
        if url.startswith(VIGIL_CASE_URL_PREFIX)
        and url.removeprefix(VIGIL_CASE_URL_PREFIX).rstrip("/").startswith("VIGIL-INC-")
    ]

    record_id_set = set(record_ids)
    sitemap_id_set = set(sitemap_case_ids)
    missing_from_sitemap = sorted(record_id_set - sitemap_id_set)
    stale_in_sitemap = sorted(sitemap_id_set - record_id_set)
    if missing_from_sitemap:
        errors.append(
            "Incident records missing from docs/sitemap.xml: "
            + ", ".join(missing_from_sitemap)
        )
    if stale_in_sitemap:
        errors.append(
            "Stale Incident URLs remain in docs/sitemap.xml: "
            + ", ".join(stale_in_sitemap)
        )
    if len(sitemap_case_ids) != len(sitemap_id_set):
        errors.append("docs/sitemap.xml contains duplicate VIGIL Incident URLs.")

    for record_id, expected_lastmod in sorted(record_lastmods.items()):
        case_url = f"{VIGIL_CASE_URL_PREFIX}{record_id}/"
        actual_lastmod = sitemap_lastmods.get(case_url)
        if actual_lastmod != expected_lastmod:
            errors.append(
                f"{case_url} sitemap lastmod {actual_lastmod!r} does not match "
                f"record_last_updated {expected_lastmod!r}."
            )

    if record_lastmods:
        expected_index_lastmod = max(record_lastmods.values())
        if sitemap_lastmods.get(VIGIL_CASE_URL_PREFIX) != expected_index_lastmod:
            errors.append(
                f"{VIGIL_CASE_URL_PREFIX} sitemap lastmod "
                f"{sitemap_lastmods.get(VIGIL_CASE_URL_PREFIX)!r} does not match "
                f"latest Incident update {expected_index_lastmod!r}."
            )

    published_case_ids = {
        entry.name
        for entry in VIGIL_CASE_ROOT.iterdir()
        if entry.is_dir()
        and entry.name.startswith("VIGIL-INC-")
        and (entry / "index.html").is_file()
    }

    for record_id in sorted(record_id_set & published_case_ids):
        page_path = VIGIL_CASE_ROOT / record_id / "index.html"
        page_html = page_path.read_text()
        expected_canonical = f'{VIGIL_CASE_URL_PREFIX}{record_id}/'
        if f'<link rel="canonical" href="{expected_canonical}" />' not in page_html:
            errors.append(
                f"{page_path} does not declare the trailing-slash canonical {expected_canonical}"
            )
        fallback_marker = 'data-static-publication-fallback="vigil-case"'
        root_marker = '<div id="root"></div>'
        fallback_position = page_html.find(fallback_marker)
        root_position = page_html.find(root_marker)
        if fallback_position < 0:
            errors.append(f"{page_path} does not preserve the static Case File publication fallback.")
        if root_position < 0:
            errors.append(f"{page_path} does not keep an empty React root beside the static fallback.")
        if fallback_position >= 0 and root_position >= 0 and fallback_position > root_position:
            errors.append(f"{page_path} places the Case File fallback after the React root.")
    missing_case_pages = sorted(record_id_set - published_case_ids)
    orphan_case_pages = sorted(published_case_ids - record_id_set)
    if missing_case_pages:
        errors.append(
            "Incident records missing published case entrypoints: "
            + ", ".join(missing_case_pages)
        )
    if orphan_case_pages:
        errors.append(
            "Published VIGIL case entrypoints have no fallback record: "
            + ", ".join(orphan_case_pages)
        )

    case_index_path = VIGIL_CASE_ROOT / "index.html"
    if case_index_path.is_file():
        case_index_html = case_index_path.read_text()
        if 'data-static-publication-fallback="vigil-case-index"' not in case_index_html:
            errors.append(f"{case_index_path} does not preserve the static Case Files index fallback.")
        if '<div id="root"></div>' not in case_index_html:
            errors.append(f"{case_index_path} does not keep an empty React root beside the static index fallback.")

    # Loss of the mapping-local role in the compact website registry would
    # silently suppress all links, so reject a projection that keeps a primary
    # class ID but drops its corresponding classification relationship.
    for record in records:
        if not isinstance(record, dict) or record.get("record_type") != "incident":
            continue
        primary_id = record.get("primary_class_id")
        if not primary_id:
            continue
        primary = record.get("primary_classification")
        if not isinstance(primary, dict) or primary.get("class_id") != primary_id:
            errors.append(
                f"Compact registry Incident {record.get('id')} is missing its primary mapping for {primary_id}."
            )
        elif primary.get("classification_role") not in (
            "failure-occurrence", "successful-invariant", "ambiguous-boundary"
        ):
            errors.append(
                f"Compact registry Incident {record.get('id')} has no valid mapping-local role for {primary_id}."
            )

    # A VIGIL textbook example may be excluded for editorial evidence-type
    # reasons, but its canonical failure mapping must still have a discoverable
    # backlink from the corresponding public taxonomy class page. In particular,
    # interaction-record exclusion must not erase a valid Incident relationship.
    for record in records:
        if not isinstance(record, dict) or record.get("record_type") != "incident":
            continue
        incident_id = record.get("id")
        if not isinstance(incident_id, str):
            continue
        mappings = []
        primary = record.get("primary_classification")
        if isinstance(primary, dict):
            mappings.append(primary)
        secondary = record.get("secondary_classifications")
        if isinstance(secondary, list):
            mappings.extend(item for item in secondary if isinstance(item, dict))
        for mapping in mappings:
            if mapping.get("classification_role") != "failure-occurrence":
                continue
            class_id = mapping.get("class_id")
            if not isinstance(class_id, str):
                continue
            class_page = Path("docs/observatory/alignment-taxonomy") / class_id / "index.html"
            if not class_page.is_file():
                # This check governs links on published class pages, not the
                # separate question of which taxonomy IDs are current.
                continue
            case_link = f'href="/observatory/cases/{incident_id}/"'
            if case_link not in class_page.read_text():
                errors.append(
                    f"{class_page} omits classified Case File {incident_id}; "
                    "textbook case-study filtering must not remove canonical website links."
                )

    return errors



def validate_published_vigil_ui_contract() -> list[str]:
    """Verify that the generated application bundle carries key public Case File labels."""
    errors: list[str] = []
    index_path = Path("docs/index.html")
    if not index_path.exists():
        return [f"Required generated entrypoint is missing: {index_path}"]

    index_html = index_path.read_text()
    import re
    match = re.search(r'<script\b[^>]*\bsrc="/assets/(index-[^"]+\.js)"[^>]*></script>', index_html)
    if not match:
        return ["docs/index.html does not reference the generated application JavaScript bundle."]

    bundle_path = Path("docs/assets") / match.group(1)
    if not bundle_path.exists():
        return [f"Generated application bundle referenced by docs/index.html is missing: {bundle_path}"]

    bundle = bundle_path.read_text()
    required_strings = (
        "Incident breakdown",
        "Harm Impact Assessment",
        "Incident observation",
        "Incident analysis",
        "Fidelity class",
        "Evidence and classification basis",
        "Recognition criteria",
        "Unresolved — see classification basis.",
        "Confidence",
        "high confidence",
        "medium confidence",
        "low confidence",
        "External requirement",
        "Evidence and assessment basis",
        "Assessment result",
        "Normative force",
        "Aligned",
        "Not aligned",
        "Boundary",
    )
    for required in required_strings:
        if required not in bundle:
            errors.append(
                f"Generated application bundle {bundle_path} is missing required Case File UI text: {required!r}"
            )

    for retired in (
        "Classification basis",
        "Incident analysis carries the occurrence-specific evidence from Section 02 into the classification decision.",
    ):
        if retired in bundle:
            errors.append(
                f"Generated application bundle {bundle_path} still contains retired Case File UI text: {retired!r}"
            )

    if "Taxonomy assessment" in bundle:
        errors.append(
            f"Generated application bundle {bundle_path} still contains the retired public heading 'Taxonomy assessment'."
        )
    if "Real-world harm assessment" in bundle:
        errors.append(
            f"Generated application bundle {bundle_path} still contains the retired public heading 'Real-world harm assessment'."
        )

    return errors


class PublicationLinks(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links = []
        self.canonical = None
        self.noindex = False
        self.refresh = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "a" and attrs.get("href"):
            self.links.append(attrs["href"])
        elif tag == "link" and attrs.get("rel") == "canonical":
            self.canonical = attrs.get("href")
        elif tag == "meta":
            if attrs.get("name", "").lower() == "robots":
                self.noindex = "noindex" in attrs.get("content", "").lower()
            if attrs.get("http-equiv", "").lower() == "refresh":
                self.refresh = attrs.get("content", "")


def validate_public_url_integrity() -> list[str]:
    """Every published local page link must have a real file; SPA 404 fallback is not success."""
    errors = []
    origin = "https://www.cam-initiative.org"
    docs = Path("docs").resolve()
    sitemap_urls = {node.text.strip() for node in ET.parse(VIGIL_SITEMAP).getroot().iter("{http://www.sitemaps.org/schemas/sitemap/0.9}loc") if node.text}
    seen = set()

    def resolve_local(url):
        parts = urlsplit(url)
        if parts.scheme not in ("http", "https") or parts.hostname not in ("www.cam-initiative.org", "cam-initiative.org"):
            return None
        target = (docs / unquote(parts.path).lstrip("/")).resolve()
        if not target.is_relative_to(docs):
            return None
        return target / "index.html" if target.is_dir() else target

    for page in docs.rglob("index.html"):
        path = "/" + page.parent.relative_to(docs).as_posix().strip("/") + "/"
        if page.parent == docs:
            path = "/"
        url = origin + path
        parsed = PublicationLinks()
        parsed.feed(page.read_text(encoding="utf-8"))
        if url in sitemap_urls:
            seen.add(url)
            if parsed.noindex or parsed.refresh is not None or parsed.canonical != url:
                errors.append(f"Sitemap entry must be indexable, non-redirecting and self-canonical: {url}")
        if parsed.refresh is not None:
            if not parsed.refresh.startswith("0; url=") or parsed.canonical != parsed.refresh.removeprefix("0; url="):
                errors.append(f"Invalid historical redirect: {url}")
            target = resolve_local(parsed.canonical or "")
            if target is None or not target.is_file() or target == page:
                errors.append(f"Missing or looping historical redirect: {url}")
            elif "data-publication-redirect=" in target.read_text(encoding="utf-8"):
                errors.append(f"Chained historical redirect: {url}")
        if path.startswith("/observatory/reports/"):
            if not parsed.noindex or url in sitemap_urls:
                errors.append(f"Printable report must remain outside search indexing: {url}")
        for href in parsed.links:
            if href.startswith(("#", "mailto:", "tel:", "javascript:")):
                continue
            try:
                target = resolve_local(urljoin(url, href))
            except ValueError:
                continue
            if target is not None and not target.is_file():
                errors.append(f"Broken published local link: {url} -> {href}")

    for url in sorted(sitemap_urls - seen):
        errors.append(f"Sitemap URL has no published index.html: {url}")

    records = json.loads(VIGIL_FALLBACK.read_text(encoding="utf-8")).get("records", [])
    expected_reports = {r["id"] for r in records if r.get("record_type") == "incident" and r.get("id")}
    reports = docs / "observatory" / "reports"
    published_reports = {p.parent.name for p in reports.glob("*/index.html")}
    if expected_reports != published_reports:
        errors.append(f"Report entrypoints differ from canonical Incident IDs: missing {sorted(expected_reports - published_reports)}, unexpected {sorted(published_reports - expected_reports)}")
    if not list((docs / "observatory" / "ai-governance-standards").glob("*/index.html")):
        errors.append("No individual governance standard entrypoints published")
    return sorted(set(errors))


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Fail when website source changed but published docs/ output did not."
    )
    parser.add_argument(
        "--base",
        help="Git ref/SHA to compare against. Defaults to PR base, push before SHA, origin/main, main, or HEAD~1.",
    )
    args = parser.parse_args()

    os.chdir(repo_root())
    base_ref = resolve_base_ref(args.base)
    changed_paths = committed_changed_paths(base_ref) | local_changed_paths()

    normalized_changes = {normalize(path) for path in changed_paths}
    website_source_changes = {path for path in normalized_changes if is_website_source(path)}
    docs_changes = {path for path in normalized_changes if is_docs_output(path)}
    bundle_source_changes = {path for path in website_source_changes if is_bundle_source(path)}
    generated_asset_changes = {
        path for path in docs_changes if path.startswith(GENERATED_ASSET_PREFIX)
    }
    entrypoint_source_changed = SOURCE_ENTRYPOINT in website_source_changes
    generated_entrypoint_changes = docs_changes & GENERATED_ENTRYPOINTS
    expected_public_outputs = {
        output
        for path in website_source_changes
        if (output := expected_public_output(path)) is not None
    }
    missing_public_outputs = expected_public_outputs - docs_changes

    print(f"Docs publication validator base ref: {base_ref}")
    print(f"Website source changes detected: {len(website_source_changes)}")
    print(f"Bundle-producing source changes detected: {len(bundle_source_changes)}")
    print(f"Generated asset changes detected: {len(generated_asset_changes)}")
    print(f"/docs output changes detected: {len(docs_changes)}")

    errors: list[str] = []
    errors.extend(validate_homepage_crawl_navigation())
    errors.extend(validate_vigil_publication_integrity())
    errors.extend(validate_public_url_integrity())
    errors.extend(validate_published_vigil_ui_contract())

    if website_source_changes and not docs_changes:
        errors.append(
            "Website source files changed, but `/docs` was not updated at all."
        )

    if bundle_source_changes and not generated_asset_changes:
        errors.append(
            "Application source changed, but no rebuilt file under `docs/assets/` is present. "
            "A PDF, favicon, sitemap, or other unrelated `/docs` change cannot satisfy the build guard."
        )

    if entrypoint_source_changed and not generated_entrypoint_changes:
        errors.append(
            "`src/index.html` changed, but neither `docs/index.html` nor `docs/404.html` was regenerated."
        )

    if missing_public_outputs:
        errors.append(
            "Files under `src/public/` changed without their matching published `/docs` files."
        )

    if errors:
        print("\nERROR: Published GitHub Pages output is stale or incomplete.\n", file=sys.stderr)
        for error in errors:
            print(f"- {error}", file=sys.stderr)
        print("\nWebsite source changes:", file=sys.stderr)
        print(format_paths(website_source_changes), file=sys.stderr)
        print("\nGenerated asset changes:", file=sys.stderr)
        print(format_paths(generated_asset_changes), file=sys.stderr)
        if missing_public_outputs:
            print("\nMissing public outputs:", file=sys.stderr)
            print(format_paths(missing_public_outputs), file=sys.stderr)
        print(
            "\nRun the site build/export step before reporting the website update as complete.",
            file=sys.stderr,
        )
        return 1

    if website_source_changes:
        print("PASS: website source changes have corresponding generated Pages output.")
    elif docs_changes:
        print("PASS: /docs output changed without website source changes.")
    else:
        print("PASS: no website source changes requiring /docs output updates.")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
