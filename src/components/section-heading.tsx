type SectionHeadingProps = {
  eyebrow: string;
  title: string;
  description?: string;
  titleId?: string;
  dark?: boolean;
  align?: "left" | "center";
};

export function SectionHeading({
  eyebrow,
  title,
  description,
  titleId,
  dark = false,
  align = "left",
}: SectionHeadingProps) {
  return (
    <div
      className={`section-heading${dark ? " section-heading--dark" : ""}${align === "center" ? " section-heading--center" : ""}`}
    >
      <span className="eyebrow">{eyebrow}</span>
      <h2 id={titleId}>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  );
}
