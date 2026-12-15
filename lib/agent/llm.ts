// Thin, swappable model layer. DeepSeek speaks the OpenAI chat-completions format, so any
// compatible provider works by changing LLM_BASE_URL / LLM_MODEL. Server-side only.
export type ChatMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };
export type ToolCall = { id: string; type: "function"; function: { name: string; arguments: string } };
export type ToolSpec = { type: "function"; function: { name: string; description: string; parameters: Record<string, unknown> } };

export const MODEL = process.env.LLM_MODEL || "deepseek-flash";

export async function chat(messages: ChatMessage[], tools: ToolSpec[]) {
  const key = process.env.DEEPSEEK_API_KEY;
  if (!key) throw new Error("DEEPSEEK_API_KEY is not set");
  const base = process.env.LLM_BASE_URL || "https://api.deepseek.com";
  let lastErr = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: MODEL, messages, tools, tool_choice: "auto", temperature: 0.2 }),
      signal: AbortSignal.timeout(90_000),
      cache: "no-store",
    });
    if (res.status === 429 || res.status >= 500) { lastErr = `HTTP ${res.status}`; await new Promise((r) => setTimeout(r, 1500 * (attempt + 1))); continue; }
    const j = await res.json();
    if (!res.ok) throw new Error(`LLM error: ${j.error?.message ?? res.status}`);
    return { message: j.choices[0].message as { content: string | null; tool_calls?: ToolCall[] }, usage: j.usage as { prompt_tokens: number; completion_tokens: number } };
  }
  throw new Error(`LLM unavailable (${lastErr})`);
}
