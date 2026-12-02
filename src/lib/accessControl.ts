export type ContentKind = "film" | "research";

export const FREE_FILM_SLUGS = ["vacci-nation"] as const;

export const FREE_RESEARCH_SLUGS = [
  "sustainability-in-education",
  "corporate-social-responsibility-in-health-sector",
  "human-factors-edi",
  "the-ergonomist",
] as const;

export const FILM_CONTENT = {
  "vacci-nation": "Vacci-Nation",
  "young-sutton-voices": "Young Sutton Voices - Understanding the Autism Spectrum",
  "interview-vanessa-mccain": "Interview with Vanessa McCain",
  "interview-abdurahman-sayed": "Interview with Abdurahman Sayed",
} as const;

export const RESEARCH_CONTENT = {
  "sustainability-in-education": "Sustainability in Education",
  "corporate-social-responsibility-in-health-sector": "Corporate Social Responsibility in the Health Sector",
  "human-factors-edi": "How Human Factors Can Enhance the Delivery of Equality, Diversity, and Inclusion (EDI)",
  "the-ergonomist": "The Ergonomist",
} as const;

export function isFreeContent(kind: ContentKind, slug: string): boolean {
  if (kind === "film") return (FREE_FILM_SLUGS as readonly string[]).includes(slug);
  return (FREE_RESEARCH_SLUGS as readonly string[]).includes(slug);
}

export function canAccessContent(
  kind: ContentKind,
  slug: string,
  subscriptionStatus: string | null | undefined,
): boolean {
  return isFreeContent(kind, slug) || subscriptionStatus === "active";
}

export function memberSignUpUrl(nextPath: string): string {
  const safeNext = nextPath.startsWith("/") ? nextPath : "/";
  return `/members?next=${encodeURIComponent(safeNext)}`;
}

export function isFreeResearchTitle(title: string): boolean {
  const normalized = title.toLowerCase();
  return [
    "leveraging performative arts",
    "sustainability in education",
    "csr and coping",
    "corporate social responsibility in the health sector",
    "how human factors can enhance",
    "the ergonomist",
    "responding to a crisis",
  ].some((freeTitle) => normalized.includes(freeTitle));
}
