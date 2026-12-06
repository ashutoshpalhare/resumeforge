import type { TemplateId } from "./types";

export const TEMPLATE_CATEGORIES = ["ATS-Friendly", "Modern", "Corporate", "Creative", "Executive", "Developer", "Academic"] as const;
export type TemplateCategory = typeof TEMPLATE_CATEGORIES[number];

export interface ResumeTemplate {
  id: TemplateId;
  name: string;
  category: TemplateCategory;
  description: string;
  accent: string;
}

export const RESUME_TEMPLATES = [
  { id: "classic", name: "Classic", category: "ATS-Friendly", description: "An understated serif layout with a single reading order.", accent: "#48398b" },
  { id: "modern", name: "Modern", category: "Modern", description: "A crisp, contemporary hierarchy with a cobalt accent.", accent: "#2259a5" },
  { id: "executive", name: "Executive", category: "Executive", description: "A formal centered masthead and refined double rules.", accent: "#5e5034" },
  { id: "compact", name: "Compact", category: "ATS-Friendly", description: "A clean, space-efficient page for a longer work history.", accent: "#394453" },
  { id: "creative", name: "Creative", category: "Creative", description: "An editorial coral rail and a bold visual hierarchy.", accent: "#a13540" },
  { id: "developer", name: "Developer", category: "Developer", description: "Monospaced headlines and a teal accent for technical work.", accent: "#08726a" },
  { id: "corporate", name: "Corporate", category: "Corporate", description: "A confident navy masthead with structured content below.", accent: "#223c62" },
  { id: "minimal", name: "Minimal", category: "Modern", description: "Generous white space, quiet typography and fine rules.", accent: "#465360" },
  { id: "editorial", name: "Editorial", category: "Creative", description: "A magazine-inspired serif masthead and contrasting section labels.", accent: "#8d344c" },
  { id: "academic", name: "Academic", category: "Academic", description: "Traditional scholarly typesetting and clear section breaks.", accent: "#3a3531" },
  { id: "federal", name: "Federal", category: "ATS-Friendly", description: "A practical, unembellished layout with high information density.", accent: "#374151" },
  { id: "scholar", name: "Scholar", category: "Academic", description: "A centered academic header with ruled experience entries.", accent: "#2c4a79" },
  { id: "meridian", name: "Meridian", category: "Executive", description: "A warm two-part masthead with refined, restrained typography.", accent: "#745034" },
  { id: "studio", name: "Studio", category: "Creative", description: "A soft violet masthead and compact, tinted section headers.", accent: "#613bab" },
] as const satisfies readonly ResumeTemplate[];

export function isTemplateId(value: unknown): value is TemplateId {
  return RESUME_TEMPLATES.some((template) => template.id === value);
}

export function getTemplate(id: TemplateId): ResumeTemplate {
  return RESUME_TEMPLATES.find((template) => template.id === id) ?? RESUME_TEMPLATES[0];
}
