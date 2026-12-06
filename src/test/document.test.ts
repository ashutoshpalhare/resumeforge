import { getSchema } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import { resumeExtensions } from "@/components/resume/extensions";
import { buildReport, yearsOfExperience } from "@/lib/resume/ats";
import { blockKey, ensureDocument, normalizeResume, sanitizeRichContent } from "@/lib/resume/document";
import { fmtDate, toPlainText } from "@/lib/resume/format";
import { applyProposal, proposals } from "@/lib/resume/rewrite";
import { createBlankResume, createSampleResume } from "@/lib/resume/sample";
import { importCandidates, readWorkspace } from "@/lib/resume/store";
import { buildStudioDocument, createSection, outlineKeys, projectStudioDocument, withOutline } from "@/lib/resume/studio-document";
import { RESUME_TEMPLATES, TEMPLATE_CATEGORIES } from "@/lib/resume/templates";
import type { Resume, RichDocumentNode } from "@/lib/resume/types";

const schema = getSchema(resumeExtensions);
const view = (resume: Resume) => schema.nodeFromJSON(buildStudioDocument(resume));
const project = (resume: Resume) => projectStudioDocument(resume, view(resume).toJSON());
const text = (node: RichDocumentNode | undefined, value: string): RichDocumentNode | undefined => node?.type === "text" && node.text?.includes(value) ? node : node?.content?.flatMap((child) => text(child, value) ?? [])[0];

describe("ResumeForge document compatibility", () => {
  it("validates the entire sample and preserves legacy fields, dates, and backups", () => {
    const sample = createSampleResume();
    const workspace = readWorkspace({ resumes: [sample], activeId: "unknown", baselines: { [sample.id]: sample } })!;
    expect(workspace.activeId).toBe(sample.id);
    expect(workspace.baselines[sample.id].summary).toBe(sample.summary);
    const migrated = project(workspace.resumes[0]);
    expect(() => view(migrated).check()).not.toThrow();
    expect(migrated.personal).toEqual(sample.personal);
    expect(migrated.experience).toEqual(sample.experience);
    expect(migrated.education).toEqual(sample.education);
    expect(migrated.certifications).toEqual(sample.certifications);
    expect(migrated.skills).toEqual(sample.skills);
    expect(importCandidates({ resumes: [sample], activeId: sample.id })).toHaveLength(1);
    expect(importCandidates({ bogus: true })).toHaveLength(0);
  });

  it("promotes legacy item blocks into real lists without stripping marks", () => {
    const r = createSampleResume();
    const id = r.experience[0].id;
    const key = blockKey("experience", id, "bullets");
    const document = ensureDocument(r, "a4");
    document.blocks[`${key}/${document.itemIds[key][1]}`] = { type: "doc", content: [{ type: "paragraph", attrs: { textAlign: "right" }, content: [{ type: "text", text: r.experience[0].bullets[1], marks: [{ type: "underline" }, { type: "textStyle", attrs: { fontSize: "14pt", color: "#983747" } }] }] }] };
    const installed = project(normalizeResume({ ...r, document })!);
    expect(installed.document?.pageSize).toBe("a4");
    const bullet = installed.document?.blocks[key].content?.[0]?.content?.[1]?.content?.[0];
    expect(bullet?.attrs?.textAlign).toBe("right");
    expect(bullet?.content?.[0]?.marks?.map((m) => m.type)).toEqual(expect.arrayContaining(["underline", "textStyle"]));
    for (const { id: template } of RESUME_TEMPLATES) expect(view({ ...installed, template }).eq(view(installed))).toBe(true);
  });

  it("removes unsafe rich markup but accepts safe links and styles", () => {
    const node = sanitizeRichContent({ type: "doc", content: [{ type: "paragraph", attrs: { textAlign: "right", lineHeight: "junk" }, content: [{ type: "text", text: "Careers", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }, { type: "textStyle", attrs: { fontFamily: "bad;", color: "#983747" } }] }, { type: "text", text: "Contact", marks: [{ type: "link", attrs: { href: "https://example.com/contact", target: "other" } }] }, { type: "text", text: "" }] }] });
    expect(node?.content?.[0]?.attrs).toEqual({ textAlign: "right" });
    expect(node?.content?.[0]?.content).toEqual([{ type: "text", text: "Careers", marks: [{ type: "textStyle", attrs: { color: "#983747" } }] }, { type: "text", text: "Contact", marks: [{ type: "link", attrs: { href: "https://example.com/contact" } }] }]);
    expect(normalizeResume({ ...createBlankResume(), document: { outline: ["summary", "unknown"] } })?.document?.outline).toEqual(["summary"]);
  });

  it("moves, archives, and restores custom sections without losing content", () => {
    const { resume, key } = createSection(createSampleResume(), "new-custom", "Publications");
    resume.custom[0].items = ["First paper"];
    const previous = project(withOutline(resume, [key, ...outlineKeys(resume).filter((k) => k !== key)]));
    expect(outlineKeys(previous)[0]).toBe(key);
    expect(toPlainText(previous).indexOf("PUBLICATIONS")).toBeLessThan(toPlainText(previous).indexOf("SUMMARY"));
    const archived = project(withOutline(previous, outlineKeys(previous).filter((k) => k !== key)));
    expect(toPlainText(archived)).not.toContain("First paper");
    expect(archived.custom[0].items).toEqual(["First paper"]);
    expect(toPlainText(project(createSection(archived, key).resume))).toContain("First paper");
  });

  it("preserves genuine numbered lists and verbatim dates in text exports", () => {
    const resume = createSampleResume();
    const document = ensureDocument(resume);
    document.blocks.achievements = { type: "doc", content: [{ type: "orderedList", attrs: { start: 4 }, content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "An award" }] }] }] }] };
    const aligned = project({ ...resume, document });
    expect(toPlainText(aligned)).toContain("4. An award");
    expect(fmtDate("Spring 2020 — Winter 2022")).toBe("Spring 2020 — Winter 2022");
    expect(fmtDate("2020-07")).toBe("Jul 2020");
  });

  it("only analyzes visible resume content and does not double count overlapping dates", () => {
    const sample = createSampleResume();
    sample.experience = [
      { ...sample.experience[0], start: "2019-01", end: "2021-01", current: false },
      { ...sample.experience[1], start: "2020-01", end: "2022-01", current: false },
      { ...sample.experience[1], id: "odd", start: "autumn", end: "yesterday", current: false },
    ];
    const r = withOutline({ ...sample, jobDescription: "Engineer\nRequirements\n- React and TypeScript\n- 5 years of experience" }, ["experience"]);
    expect(yearsOfExperience(r)).toBe(3);
    expect(buildReport(r).analysis.keywords.find((x) => x.keyword === "react")?.status).toBe("found");
    expect(buildReport(withOutline(r, [])).analysis.keywords.find((x) => x.keyword === "react")?.status).toBe("missing");
  });

  it("applies conservative rewrites to the actual rich document", () => {
    const r = createSampleResume();
    const key = blockKey("experience", r.experience[0].id, "bullets");
    const document = ensureDocument(r);
    document.blocks[`${key}/${document.itemIds[key][1]}`] = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Worked on the component library adopted by " }, { type: "text", text: "4 product teams", marks: [{ type: "bold" }] }] }] };
    const current = project({ ...r, document });
    const proposal = proposals(current).find((p) => p.kind === "bullet")!;
    const next = project(applyProposal(current, proposal));
    expect(next.experience[0].bullets[1]).toBe("Contributed to the component library adopted by 4 product teams");
    expect(text(next.document?.blocks[key], "4 product teams")?.marks).toEqual([{ type: "bold" }]);
    expect(proposals(createBlankResume())).toHaveLength(0);
  });

  it("includes every category and fourteen unique templates", () => {
    expect(new Set(RESUME_TEMPLATES.map((t) => t.id)).size).toBe(14);
    expect(new Set(RESUME_TEMPLATES.map((t) => t.category))).toEqual(new Set(TEMPLATE_CATEGORIES));
  });
});
