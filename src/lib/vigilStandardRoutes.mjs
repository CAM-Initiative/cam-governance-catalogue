// Preserve the versioned source identity, while keeping the URL segment and
// generated directory safe on both Windows and GitHub Pages.
export function standardSourceSegment(source) {
  const id = source?.vigil_source_id;
  const version = source?.source_version;
  if (typeof id !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(id) ||
      typeof version !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._+-]*$/.test(version) || version.endsWith(".")) {
    throw new Error("Cannot publish a standard with an unsafe or missing source identity");
  }
  return `${id}~${version}`;
}

export function standardSourceHref(source) {
  return `/observatory/ai-governance-standards/${standardSourceSegment(source)}/`;
}

// The former pipe-delimited link continues to resolve in the application.
export function standardSourceKeyFromSegment(segment) {
  return segment.replace("~", "|");
}
