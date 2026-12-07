import type { TemplateCategory, TemplateId } from "./types";

export interface ResumeTemplate {
  id: TemplateId;
  name: string;
  category: TemplateCategory;
  description: string;
  page: string;
  header: string;
  name: string;
  heading: string;
  sectionGap: string;
}

export const TEMPLATE_CATEGORIES: TemplateCategory[] = [
  "ATS-friendly",
  "Modern",
  "Corporate",
  "Creative",
  "Executive",
  "Developer",
  "Academic",
];

export const RESUME_TEMPLATES: ResumeTemplate[] = [
  { id: "classic", name: "Classic", category: "ATS-friendly", description: "Traditional, clean, and easy for ATS systems to read.", page: "font-resume-serif text-[10.5pt] leading-[1.4]", header: "text-center", name: "text-center text-[22pt]", heading: "mt-4 mb-1.5 border-b border-paper-rule pb-0.5 text-[10pt] font-bold uppercase", sectionGap: "space-y-2.5" },
  { id: "compact", name: "Compact", category: "ATS-friendly", description: "Tight spacing for a focused, information-dense page.", page: "font-resume-sans text-[9.5pt] leading-[1.35]", header: "", name: "text-[18pt]", heading: "mt-3 mb-1 border-b border-paper-rule text-[9pt] font-bold uppercase", sectionGap: "space-y-1.5" },
  { id: "modern", name: "Modern", category: "Modern", description: "Contemporary typography with clear, quiet hierarchy.", page: "font-resume-sans text-[10pt] leading-[1.45]", header: "", name: "text-[24pt] font-semibold", heading: "mt-4 mb-1.5 text-[11pt] font-bold text-paper-accent", sectionGap: "space-y-3" },
  { id: "minimal", name: "Minimal", category: "Modern", description: "Open spacing and restrained section dividers.", page: "font-resume-sans text-[10pt] leading-[1.55]", header: "", name: "text-[25pt] font-light", heading: "mt-5 mb-2 border-b border-paper-rule pb-1 text-[9pt] font-semibold uppercase", sectionGap: "space-y-3.5" },
  { id: "corporate", name: "Corporate", category: "Corporate", description: "Structured headings and a composed business tone.", page: "font-resume-sans text-[10pt] leading-[1.42]", header: "", name: "text-[23pt] font-bold", heading: "mt-4 mb-1 border-b-2 border-paper-rule pb-1 text-[10pt] font-bold uppercase", sectionGap: "space-y-2.5" },
  { id: "executive", name: "Executive", category: "Executive", description: "Confident, formal typography for senior leadership.", page: "font-resume-serif text-[10.5pt] leading-[1.45]", header: "text-center", name: "text-center text-[25pt] font-semibold", heading: "mt-5 mb-2 border-b border-paper-rule pb-1 text-[10pt] font-bold uppercase", sectionGap: "space-y-3" },
  { id: "creative", name: "Creative", category: "Creative", description: "Expressive type accents while keeping a readable single column.", page: "font-resume-sans text-[10pt] leading-[1.5]", header: "", name: "text-[27pt] font-bold text-paper-accent", heading: "mt-4 mb-1.5 border-l-2 border-paper-accent pl-2 text-[10pt] font-bold uppercase", sectionGap: "space-y-3" },
  { id: "developer", name: "Developer", category: "Developer", description: "Code-friendly typography with a strong technical hierarchy.", page: "font-resume-sans text-[10pt] leading-[1.42]", header: "", name: "font-resume-mono text-[21pt] font-semibold", heading: "mt-4 mb-1 border-b border-paper-rule pb-0.5 font-resume-mono text-[9pt] font-bold uppercase", sectionGap: "space-y-2.5" },
  { id: "academic", name: "Academic", category: "Academic", description: "Scholarly serif styling for research and education roles.", page: "font-resume-serif text-[10.5pt] leading-[1.48]", header: "text-center", name: "text-center text-[22pt] font-bold", heading: "mt-4 mb-1.5 border-b border-paper-rule pb-1 text-[10pt] font-bold", sectionGap: "space-y-3" },
  { id: "editorial", name: "Editorial", category: "Academic", description: "An editorial serif treatment with a crisp, single-column flow.", page: "font-resume-serif text-[10pt] leading-[1.5]", header: "", name: "text-[24pt] font-semibold", heading: "mt-4 mb-1.5 border-b border-paper-rule pb-1 text-[10pt] font-semibold uppercase", sectionGap: "space-y-3" },
  { id: "federal", name: "Federal", category: "Academic", description: "Formal and straightforward for public-service applications.", page: "font-resume-sans text-[10pt] leading-[1.4]", header: "", name: "text-[22pt] font-bold", heading: "mt-4 mb-1 border-b-2 border-paper-rule pb-1 text-[10pt] font-bold uppercase", sectionGap: "space-y-2.5" },
  { id: "scholar", name: "Scholar", category: "Academic", description: "A refined academic layout for publications and teaching.", page: "font-resume-serif text-[10.5pt] leading-[1.5]", header: "text-center", name: "text-center text-[23pt] font-semibold", heading: "mt-5 mb-1.5 border-b border-paper-rule pb-1 text-[10pt] font-bold uppercase", sectionGap: "space-y-3.5" },
];

export const TEMPLATE_IDS = RESUME_TEMPLATES.map((template) => template.id);

export function isTemplateId(value: unknown): value is TemplateId {
  return typeof value === "string" && TEMPLATE_IDS.includes(value as TemplateId);
}

export function templateFor(id: TemplateId): ResumeTemplate {
  const found = RESUME_TEMPLATES.find((template) => template.id === id);
  if (found) return found;
  const fallback = RESUME_TEMPLATES.find((template) => template.id === "classic");
  if (!fallback) throw new Error("The Classic resume template is missing.");
  return fallback;
}