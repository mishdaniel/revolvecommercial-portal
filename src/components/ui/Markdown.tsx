// Minimal markdown renderer — enough for the AI reports (headings, bullets,
// numbered lists, bold, links, GFM pipe tables, blockquotes, paragraphs).
// Avoids pulling in a markdown dependency. Not a full CommonMark implementation.
import React from "react";
import { ink, cream, gold, goldLight, muted, rule, cream2, fontDisplay, fontBody } from "@/lib/design/tokens";

function inline(
  text: string,
  keyBase: string,
  strong: string,
  linkColor: string,
): React.ReactNode[] {
  // Split on **bold** spans and [label](url) links, keeping the delimiters.
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, i) => {
    const k = `${keyBase}-${i}`;
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={k} style={{ color: strong, fontWeight: 600 }}>
          {part.slice(2, -2)}
        </strong>
      );
    }
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (link) {
      return (
        <a
          key={k}
          href={link[2]}
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: linkColor, textDecoration: "underline", textUnderlineOffset: 2 }}
        >
          {link[1]}
        </a>
      );
    }
    return <React.Fragment key={k}>{part}</React.Fragment>;
  });
}

const isTableRow = (l: string) => /^\s*\|.*\|\s*$/.test(l);
const isTableSep = (l: string) => /^\s*\|(\s*:?-+:?\s*\|)+\s*$/.test(l);
const splitRow = (l: string) =>
  l.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());

export function Markdown({ source, tone = "dark" }: { source: string; tone?: "dark" | "light" }) {
  // "dark" = dark text on light card (default); "light" = light text on dark card.
  const text = tone === "light" ? cream : ink;
  const heading = tone === "light" ? cream : ink;
  const strong = tone === "light" ? goldLight : ink;
  const linkColor = tone === "light" ? goldLight : gold;
  const quoteColor = tone === "light" ? "rgba(245,241,234,0.75)" : muted;
  const headBg = tone === "light" ? "rgba(255,255,255,0.06)" : cream2;
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  const flushList = (key: string) => {
    if (!list) return;
    const Tag = list.ordered ? "ol" : "ul";
    blocks.push(
      <Tag
        key={key}
        style={{
          fontFamily: fontBody,
          fontSize: "0.9rem",
          color: text,
          lineHeight: 1.6,
          paddingLeft: 22,
          margin: "8px 0",
          listStyle: list.ordered ? "decimal" : "disc",
        }}
      >
        {list.items.map((it, i) => (
          <li key={i} style={{ marginBottom: 4 }}>
            {inline(it, `${key}-${i}`, strong, linkColor)}
          </li>
        ))}
      </Tag>,
    );
    list = null;
  };

  for (let idx = 0; idx < lines.length; idx++) {
    const raw = lines[idx];
    const line = raw.trimEnd();
    const key = `b-${idx}`;

    // --- Tables: a run of `| … |` rows, optional `|---|` separator on row 2 ---
    if (isTableRow(line) && idx + 1 < lines.length && isTableSep(lines[idx + 1])) {
      flushList(`${key}-l`);
      const header = splitRow(line);
      const bodyRows: string[][] = [];
      let j = idx + 2;
      while (j < lines.length && isTableRow(lines[j]) && !isTableSep(lines[j])) {
        bodyRows.push(splitRow(lines[j]));
        j++;
      }
      // A "key/value" spec table has a blank/generic header — hide it then.
      const showHeader = header.some((c) => c && !/^(field|detail|item|value|—|-)?$/i.test(c));
      blocks.push(
        <div key={key} style={{ overflowX: "auto", margin: "12px 0" }}>
          <table style={{ borderCollapse: "collapse", width: "100%", fontFamily: fontBody, fontSize: "0.86rem" }}>
            {showHeader && (
              <thead>
                <tr>
                  {header.map((c, i) => (
                    <th
                      key={i}
                      style={{
                        textAlign: "left",
                        color: text,
                        fontWeight: 600,
                        background: headBg,
                        border: `1px solid ${rule}`,
                        padding: "7px 12px",
                      }}
                    >
                      {inline(c, `${key}-h-${i}`, strong, linkColor)}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {bodyRows.map((cells, r) => (
                <tr key={r}>
                  {cells.map((c, i) => (
                    <td
                      key={i}
                      style={{
                        color: i === 0 && cells.length > 1 ? (tone === "light" ? goldLight : muted) : text,
                        fontWeight: i === 0 && cells.length > 1 ? 500 : 400,
                        border: `1px solid ${rule}`,
                        padding: "7px 12px",
                        verticalAlign: "top",
                        whiteSpace: i === 0 && cells.length > 1 ? "nowrap" : "normal",
                        lineHeight: 1.5,
                      }}
                    >
                      {inline(c, `${key}-r${r}-${i}`, strong, linkColor)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      idx = j - 1;
      continue;
    }

    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    const bullet = /^[-*]\s+(.*)$/.exec(line);
    const ordered = /^\d+\.\s+(.*)$/.exec(line);
    const quote = /^>\s?(.*)$/.exec(line);
    const hr = /^(-{3,}|_{3,}|\*{3,})$/.test(line.trim());

    if (h) {
      flushList(`${key}-l`);
      const level = h[1].length;
      const size = level <= 1 ? "1.25rem" : level === 2 ? "1.05rem" : "0.95rem";
      blocks.push(
        <div
          key={key}
          style={{
            fontFamily: fontDisplay,
            fontSize: size,
            fontWeight: 500,
            color: heading,
            marginTop: level <= 2 ? 18 : 12,
            marginBottom: 4,
            borderBottom: level <= 2 ? `1px solid ${rule}` : "none",
            paddingBottom: level <= 2 ? 4 : 0,
          }}
        >
          {inline(h[2], key, strong, linkColor)}
        </div>,
      );
    } else if (hr) {
      flushList(`${key}-l`);
      blocks.push(<div key={key} style={{ borderTop: `1px solid ${rule}`, margin: "16px 0" }} />);
    } else if (bullet) {
      if (!list || list.ordered) flushList(`${key}-l`);
      list = list ?? { ordered: false, items: [] };
      list.items.push(bullet[1]);
    } else if (ordered) {
      if (!list || !list.ordered) flushList(`${key}-l`);
      list = list ?? { ordered: true, items: [] };
      list.items.push(ordered[1]);
    } else if (quote) {
      flushList(`${key}-l`);
      blocks.push(
        <div
          key={key}
          style={{
            fontFamily: fontBody,
            fontSize: "0.82rem",
            fontStyle: "italic",
            color: quoteColor,
            borderLeft: `2px solid ${gold}`,
            paddingLeft: 12,
            margin: "10px 0",
          }}
        >
          {inline(quote[1], key, strong, linkColor)}
        </div>,
      );
    } else if (line.trim() === "") {
      flushList(`${key}-l`);
    } else {
      flushList(`${key}-l`);
      blocks.push(
        <p
          key={key}
          style={{
            fontFamily: fontBody,
            fontSize: "0.9rem",
            color: text,
            lineHeight: 1.65,
            margin: "6px 0",
          }}
        >
          {inline(line, key, strong, linkColor)}
        </p>,
      );
    }
  }
  flushList("b-final");

  return <div>{blocks}</div>;
}
