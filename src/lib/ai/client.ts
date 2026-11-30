// ============================================================================
// Anthropic client + model selection.
//
// Per the brief (section 5.1 / cost ceiling section 8):
//   • Sonnet for scoring + preference extraction (judgement quality matters)
//   • Haiku for document extraction (speed > nuance, cheaper)
// Models are overridable via env so the operator can tune cost/quality.
// ============================================================================

import Anthropic from "@anthropic-ai/sdk";

export const SCORING_MODEL =
  process.env.ANTHROPIC_SCORING_MODEL ?? "claude-sonnet-4-6";
export const EXTRACTION_MODEL =
  process.env.ANTHROPIC_EXTRACTION_MODEL ?? "claude-haiku-4-5";

export function hasAnthropic(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

let cached: Anthropic | null = null;

/** Returns a singleton Anthropic client, or null if no API key is configured. */
export function getAnthropic(): Anthropic | null {
  if (!hasAnthropic()) return null;
  if (!cached) cached = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  return cached;
}

/**
 * Run a single tool-forced call and return the validated tool input.
 *
 * We use forced tool use (rather than the newer output_config.format) for
 * structured output because it is stable across SDK versions and gives us a
 * guaranteed JSON object shape. Per the brief's FloScale note, content/length
 * rules are NOT enforced by the schema — they must also be stated in the prompt.
 */
export async function structuredCall<T>(opts: {
  model: string;
  system?: string;
  messages: Anthropic.MessageParam[];
  toolName: string;
  toolDescription: string;
  schema: Record<string, unknown>;
  maxTokens?: number;
}): Promise<T> {
  const client = getAnthropic();
  if (!client) throw new Error("ANTHROPIC_API_KEY not configured");

  const res = await client.messages.create({
    model: opts.model,
    max_tokens: opts.maxTokens ?? 1500,
    system: opts.system,
    messages: opts.messages,
    tools: [
      {
        name: opts.toolName,
        description: opts.toolDescription,
        input_schema: opts.schema as Anthropic.Tool.InputSchema,
      },
    ],
    tool_choice: { type: "tool", name: opts.toolName },
  });

  const block = res.content.find((b) => b.type === "tool_use");
  if (!block || block.type !== "tool_use") {
    throw new Error("Model did not return structured output");
  }
  return block.input as T;
}

/**
 * Run a call with Anthropic's server-side web search tool enabled and return the
 * model's final text. Used by the property due-diligence report, which must
 * source real council/title/flood/ASIC links rather than inventing them. The
 * model performs up to `maxSearches` searches server-side, then writes its
 * answer; we concatenate the resulting text blocks (markdown).
 */
export async function webResearchCall(opts: {
  model: string;
  system?: string;
  prompt: string;
  maxTokens?: number;
  maxSearches?: number;
}): Promise<string> {
  const client = getAnthropic();
  if (!client) throw new Error("ANTHROPIC_API_KEY not configured");

  const res = await client.messages.create({
    model: opts.model,
    max_tokens: opts.maxTokens ?? 8000,
    system: opts.system,
    messages: [{ role: "user", content: opts.prompt }],
    tools: [
      {
        type: "web_search_20250305",
        name: "web_search",
        max_uses: opts.maxSearches ?? 8,
      } as unknown as Anthropic.Tool,
    ],
  });

  return res.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}
