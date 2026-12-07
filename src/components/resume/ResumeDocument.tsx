import type { Editor } from "@tiptap/react";
import { blockItemId, blockKey, sectionLabel } from "@/lib/resume/document";
import { fmtDate, visibleSections } from "@/lib/resume/format";
import type { Resume, SectionKey } from "@/lib/resume/types";
import { templateFor } from "@/lib/resume/templates";
import { cn } from "@/lib/utils";
import { RichTextBlock } from "./RichTextBlock";

type TextChange = (key: string, value: string, content: Parameters<NonNullable<React.ComponentProps<typeof RichTextBlock>["onChange"]>>[1]) => void;

export function ResumeDocument({
  resume,
  className,
  editable = true,
  onTextChange,
  onActivate,
}: {
  resume: Resume;
  className?: string;
  editable?: boolean;
  onTextChange?: TextChange;
  onActivate?: (editor: Editor) => void;
}) {
  const template = templateFor(resume.template);
  const pageSize = resume.document?.pageSize ?? "letter";
  const p = resume.personal;

  const rich = (
    key: string,
    label: string,
    value: string,
    fieldClass = "",
    nodeType: "paragraph" | "heading" = "paragraph",
    headingLevel: 1 | 2 | 3 = 2,
  ) => (
    <RichTextBlock
      key={key}
      label={label}
      value={value}
      content={resume.document?.blocks[key]}
      editable={editable}
      nodeType={nodeType}
      headingLevel={headingLevel}
      className={cn("resume-editable min-h-[1em] min-w-[0.3em] outline-none", editable && "cursor-text")}
      onChange={(nextValue, content) => onTextChange?.(key, nextValue, content)}
      onActivate={(editor) => onActivate?.(editor)}
    />
  );

  const heading = (key: SectionKey, label = sectionLabel(resume, key)) => (
    <div className={template.heading}>
      {rich(blockKey("heading", key), `${label} section heading`, label, "w-full", "heading", 2)}
    </div>
  );

  const renderSection = (key: SectionKey) => {
    switch (key) {
      case "summary":
        return resume.summary || editable ? (
          <section key={key}>
            {heading(key)}
            {rich(blockKey("summary"), "Professional summary", resume.summary, "w-full")}
          </section>
        ) : null;
      case "experience":
        return resume.experience.length || editable ? (
          <section key={key}>
            {heading(key)}
            <div className={template.sectionGap}>
              {resume.experience.map((entry) => {
                const start = fmtDate(entry.start);
                const end = entry.current ? "Present" : fmtDate(entry.end);
                return (
                  <div className="resume-entry" key={entry.id}>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                      <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-1">
                        <div className="font-bold">{rich(blockKey("experience", entry.id, "role"), "Job title", entry.role)}</div>
                        {entry.company && <span aria-hidden=\"true\">,</span>}
                        {rich(blockKey("experience", entry.id, "company"), "Employer", entry.company)}
                        {entry.location && <span className="text-paper-muted">· {entry.location}</span>}
                        {entry.location && rich(blockKey("experience", entry.id, "location"), "Work location", entry.location, "sr-only")}
                      </div>
                      <div className="flex shrink-0 items-baseline gap-1 text-right text-paper-muted">
                        {(start || editable) && rich(blockKey("experience", entry.id, "start"), "Job start date", start)}
                        {(start || end) && <span aria-hidden=\"true\">–</span>}
                        {(end || editable) && rich(blockKey("experience", entry.id, "end"), "Job end date", end)}
                      </div>
                    </div>
                    {entry.bullets.length > 0 && (
                      <ul className="mt-0.5 list-disc space-y-0.5 pl-5">
                        {entry.bullets.map((bullet, index) => {
                          const itemId = blockItemId(resume, `experience/${entry.id}/bullets`, index);
                          return <li key={itemId}>{rich(blockKey("experience", entry.id, "bullets", itemId), `Experience achievement ${index + 1}`, bullet, "w-full")}</li>;
                        })}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ) : null;
      case "education":
        return resume.education.length || editable ? (
          <section key={key}>
            {heading(key)}
            <div className={template.sectionGap}>
              {resume.education.map((entry) => (
                <div className="resume-entry" key={entry.id}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                    <div className="flex min-w-0 flex-wrap items-baseline gap-x-1">
                      <div className="font-bold">{rich(blockKey("education", entry.id, "degree"), "Degree or program", entry.degree)}</div>
                      {entry.school && <span aria-hidden="true">,</span>}
                      {rich(blockKey("education", entry.id, "school"), "School", entry.school)}
                      {entry.location && <span className="text-paper-muted">· {entry.location}</span>}
                      {entry.location && rich(blockKey("education", entry.id, "location"), "School location", entry.location, "sr-only")}
                    </div>
                    <div className="flex shrink-0 items-baseline gap-1 text-right text-paper-muted">
                      {rich(blockKey("education", entry.id, "start"), "Education start date", fmtDate(entry.start))}
                      {(entry.start || entry.end) && <span aria-hidden="true">–</span>}
                      {rich(blockKey("education", entry.id, "end"), "Education end date", fmtDate(entry.end))}
                    </div>
                  </div>
                  {entry.details && rich(blockKey("education", entry.id, "details"), "Education details", entry.details, "mt-0.5 w-full")}
                </div>
              ))}
            </div>
          </section>
        ) : null;
      case "skills":
        return resume.skills.length || editable ? (
          <section key={key}>
            {heading(key)}
            <p className="flex flex-wrap items-baseline gap-x-1">
              {resume.skills.map((skill, index) => {
                const itemId = blockItemId(resume, "skills", index);
                return (
                  <span className="inline-flex items-baseline" key={itemId}>
                    {index > 0 && <span aria-hidden="true">, </span>}
                    {rich(blockKey("skills", itemId), `Skill ${index + 1}`, skill, "resume-inline-editor")}
                  </span>
                );
              })}
            </p>
          </section>
        ) : null;
      case "projects":
        return resume.projects.length || editable ? (
          <section key={key}>
            {heading(key)}
            <div className={template.sectionGap}>
              {resume.projects.map((project) => (
                <div className="resume-entry" key={project.id}>
                  <div className="flex flex-wrap items-baseline gap-x-1">
                    <div className="font-bold">{rich(blockKey("projects", project.id, "name"), "Project name", project.name)}</div>
                    {project.link && <span aria-hidden="true">·</span>}
                    {rich(blockKey("projects", project.id, "link"), "Project link", project.link)}
                  </div>
                  {project.bullets.length > 0 && (
                    <ul className="list-disc pl-5">
                      {project.bullets.map((bullet, index) => {
                        const itemId = blockItemId(resume, `projects/${project.id}/bullets`, index);
                        return <li key={itemId}>{rich(blockKey("projects", project.id, "bullets", itemId), `Project detail ${index + 1}`, bullet, "w-full")}</li>;
                      })}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </section>
        ) : null;
      case "certifications":
        return resume.certifications.length || editable ? (
          <section key={key}>
            {heading(key)}
            <ul className="list-disc pl-5">
              {resume.certifications.map((certification) => (
                <li className="resume-entry" key={certification.id}>
                  <span className="inline-flex flex-wrap items-baseline gap-x-1">
                    <div className="font-bold">{rich(blockKey("certifications", certification.id, "name"), "Certification name", certification.name)}</div>
                    {certification.issuer && <span aria-hidden="true">,</span>}
                    {rich(blockKey("certifications", certification.id, "issuer"), "Certification issuer", certification.issuer)}
                    {certification.date && <span aria-hidden="true">·</span>}
                    {rich(blockKey("certifications", certification.id, "date"), "Certification date", fmtDate(certification.date))}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null;
      case "achievements":
        return resume.achievements.filter(Boolean).length || editable ? (
          <section key={key}>
            {heading(key)}
            <ul className="list-disc pl-5">
              {resume.achievements.map((achievement, index) => {
                if (!achievement) return null;
                const itemId = blockItemId(resume, "achievements", index);
                return <li key={itemId}>{rich(blockKey("achievements", itemId), `Achievement ${index + 1}`, achievement, "w-full")}</li>;
              })}
            </ul>
          </section>
        ) : null;
      case "custom":
        return resume.custom.map((custom) => (
          <section key={custom.id}>
            <div className={template.heading}>
              {rich(blockKey("custom", custom.id, "title"), "Custom section heading", custom.title, "w-full", "heading", 2)}
            </div>
            <ul className="list-disc pl-5">
              {custom.items.map((item, index) => {
                const itemId = blockItemId(resume, `custom/${custom.id}/items`, index);
                return <li key={itemId}>{rich(blockKey("custom", custom.id, "items", itemId), `Custom section item ${index + 1}`, item, "w-full")}</li>;
              })}
            </ul>
          </section>
        ));
    }
  };

  return (
    <article
      aria-label="Resume document"
      className={cn("resume-page bg-paper text-paper-foreground", template.page, pageSize === "a4" ? "resume-page-a4" : "resume-page-letter", className)}
      data-page-size={pageSize}
    >
      <header className={cn("mb-4", template.header)}>
        {rich(blockKey("personal", "fullName"), "Full name", p.fullName || "Your Name", cn("w-full font-bold leading-tight", template.name), "heading", 1)}
        {(p.title || editable) && rich(blockKey("personal", "title"), "Professional title", p.title, "mt-0.5 w-full text-[11pt]")}
        <div className="mt-1 flex flex-wrap items-baseline justify-center gap-x-2 gap-y-0">
          {([
            ["email", p.email],
            ["phone", p.phone],
            ["location", p.location],
            ["linkedin", p.linkedin],
            ["website", p.website],
          ] as const).filter(([, value]) => value).map(([field, value], index) => (
            <span className="inline-flex items-baseline gap-2" key={field}>
              {index > 0 && <span aria-hidden="true">|</span>}
              {rich(blockKey("personal", field), `Contact ${field}`, value, "resume-inline-editor")}
            </span>
          ))}
        </div>
      </header>
      {visibleSections(resume).map(renderSection)}
    </article>
  );
}