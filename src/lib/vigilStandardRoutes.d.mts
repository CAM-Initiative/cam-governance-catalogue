type StandardSourceIdentity = { vigil_source_id: string; source_version: string };
export function standardSourceSegment(source: StandardSourceIdentity): string;
export function standardSourceHref(source: StandardSourceIdentity): string;
export function standardSourceKeyFromSegment(segment: string): string;
