// ============================================================================
// Area news enrichment (brief 4.7). Primary: Tavily search API. Fallback:
// Anthropic web_search server tool. Returns the top 3-5 items ranked by
// relevance to commercial-property impact. Never fabricates — only returns
// what the search returns.
// ============================================================================

import { getAnthropic, SCORING_MODEL } from "./client";
import type { AreaNewsItem } from "@/lib/types";

const QUERY = (suburb: string, state: string) =>
  `commercial property, planning, development and infrastructure news affecting ${suburb} ${state} Australia in the last 12 months`;

/** Tavily search — returns [] when no key or on error. */
async function tavily(suburb: string, state: string): Promise<AreaNewsItem[]> {
  const key = process.env.TAVILY_API_KEY;
  if (!key) return [];
  try {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: key,
        query: QUERY(suburb, state),
        search_depth: "advanced",
        max_results: 5,
        topic: "news",
      }),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: { title: string; url: string; published_date?: string; score?: number; content?: string }[];
    };
    return (data.results ?? []).slice(0, 5).map((r) => ({
      title: r.title,
      source: hostOf(r.url),
      url: r.url,
      date: r.published_date ?? "",
      published_date: r.published_date ?? null,
      relevance_score: r.score ?? undefined,
    }));
  } catch {
    return [];
  }
}

/** Anthropic web_search fallback. Returns [] on any failure. */
async function anthropicSearch(suburb: string, state: string): Promise<AreaNewsItem[]> {
  const client = getAnthropic();
  if (!client) return [];
  try {
    const res = await client.messages.create({
      model: SCORING_MODEL,
      max_tokens: 1500,
      messages: [
        {
          role: "user",
          content: `Search the web for recent (last 12 months) news affecting commercial property in ${suburb}, ${state}, Australia — planning changes, infrastructure, major developments, value movements. Then call record_news with the 3-5 most relevant items. Only include real results you found; do not invent any.`,
        },
      ],
      tools: [
        // Anthropic server-side web search tool.
        { type: "web_search_20250305", name: "web_search", max_uses: 4 } as never,
        {
          name: "record_news",
          description: "Record the ranked area-news items found via web search.",
          input_schema: {
            type: "object",
            properties: {
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    source: { type: "string" },
                    url: { type: "string" },
                    date: { type: "string" },
                    relevance_score: { type: "number" },
                  },
                  required: ["title", "source", "url"],
                },
              },
            },
            required: ["items"],
          } as never,
        },
      ],
    });
    const block = res.content.find(
      (b) => b.type === "tool_use" && b.name === "record_news",
    );
    if (!block || block.type !== "tool_use") return [];
    const items = (block.input as { items?: AreaNewsItem[] }).items ?? [];
    return items.slice(0, 5);
  } catch {
    return [];
  }
}

export async function fetchAreaNews(
  suburb: string,
  state: string,
): Promise<AreaNewsItem[]> {
  const viaTavily = await tavily(suburb, state);
  if (viaTavily.length > 0) return viaTavily;
  return anthropicSearch(suburb, state);
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
