const { GoogleGenAI } = require("@google/genai");

const keyCooldowns = new Map();
const COOLDOWN_MS = 60 * 1000;

function markKeyExhausted(key) {
  keyCooldowns.set(key, Date.now() + COOLDOWN_MS);
}

function isKeyCoolingDown(key) {
  const until = keyCooldowns.get(key);
  if (!until) return false;
  if (Date.now() > until) {
    keyCooldowns.delete(key);
    return false;
  }
  return true;
}

function getAllKeys() {
  const raw = process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY || "";
  return raw
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
}

function getPrioritizedKeys() {
  const allKeys = getAllKeys();
  if (!allKeys.length) {
    throw new Error("GEMINI_API_KEY / GEMINI_API_KEYS is not set in environment variables");
  }

  const activeKeys = allKeys.filter((k) => !isKeyCoolingDown(k));
  const coolingKeys = allKeys.filter((k) => isKeyCoolingDown(k));
  const shuffledActive = [...activeKeys].sort(() => Math.random() - 0.5);

  if (shuffledActive.length > 0) {
    return [...shuffledActive, ...coolingKeys];
  }
  return [...allKeys].sort(() => Math.random() - 0.5);
}

function maskKey(key) {
  if (!key || key.length < 8) return "****";
  return `${key.slice(0, 4)}...${key.slice(-4)}`;
}

const PRIMARY_MODEL = process.env.GEMINI_MODEL || "gemini-3-flash-preview";
const CANDIDATE_MODELS = [
  ...new Set([PRIMARY_MODEL, "gemini-2.5-flash", "gemini-3-flash-preview", "gemini-2.0-flash"]),
];

function isQuotaOrRateLimitError(err) {
  if (!err) return false;
  const msg = `${err.message || ""} ${err.status || ""} ${err.code || ""}`;
  return /429|RESOURCE_EXHAUSTED|quota|rate\s*limit|exhausted|too many requests/i.test(msg);
}

async function tryGenerateWithClient(ai, prompt) {
  let lastError = null;

  for (const model of CANDIDATE_MODELS) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: prompt,
      });
      if (res && res.text && res.text.trim()) {
        return res.text.trim();
      }
    } catch (err) {
      lastError = err;
      if (isQuotaOrRateLimitError(err)) {
        throw err;
      }
    }
  }

  throw lastError || new Error("No output returned from Gemini models");
}

async function generateText(prompt) {
  const keys = getPrioritizedKeys();
  const errors = [];

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const masked = maskKey(key);

    try {
      const ai = new GoogleGenAI({ apiKey: key });
      const text = await tryGenerateWithClient(ai, prompt);
      if (text) {
        keyCooldowns.delete(key);
        return text;
      }
    } catch (err) {
      const isQuota = isQuotaOrRateLimitError(err);
      if (isQuota) markKeyExhausted(key);
      console.warn(
        `[Gemini] Key [${masked}] failed: ${err.message}${isQuota ? " (Quota/Rate Limit)" : ""}`
      );
      errors.push(`[${masked}]: ${err.message}`);
    }
  }

  throw new Error(`All ${keys.length} Gemini API key(s) failed. ${errors.join(" | ")}`);
}

/**
 * Generate a short, punchy teaser hook (1-2 sentences) for the Telegram caption and Telegraph subtitle.
 */
async function generateHook(topic) {
  const prompt = `Create a short, punchy, curiosity-triggering subtitle (1-2 sentences max) for a detailed technical learning post about "${topic}".
Make it feel like an irresistible teaser that makes someone want to click and read the full breakdown.
Be clear, sharp, and focused on why this concept matters in real systems.
Do NOT use hashtags, emojis, or quotation marks.
Return ONLY the hook text — no preamble, no labels.`;

  const text = await generateText(prompt);
  return text.replace(/^["']|["']$/g, "").trim();
}

/**
 * Generate a comprehensive, in-depth Markdown explanation suitable for publishing on Telegra.ph.
 */
async function generateDetailedExplanation(topic) {
  const prompt = `You are a senior Telecom, Cloud, and Distributed Systems architect and technical trainer.
Write a comprehensive, crystal-clear, in-depth guide on the topic: "${topic}".

This article will be published as a full Telegraph (telegra.ph) post, so explain EVERYTHING thoroughly in detail — do NOT cut corners or keep it brief.

Structure the article in clean Markdown using these sections (adapt titles naturally to fit the topic):

## What Is ${topic}?
- Give a clear, beginner-friendly definition without losing technical precision.
- Explain the core idea and where it sits in the overall architecture or system stack.

## Why It Exists (The Problem It Solves)
- Explain what happens without this concept/component and what concrete problems (scale, latency, security, billing accuracy, reliability, coupling, etc.) it solves.

## How It Works Under the Hood
- Walk through the internal mechanics step by step using numbered stages.
- Explain every transition, message, decision point, or state change clearly so a reader can trace the exact execution flow from start to finish.

## Key Components, Concepts & Terminology
- Break down every important sub-component, protocol, identifier, interface, or parameter involved in "${topic}" and explain what each one does.

## Concrete End-to-End Flow / Scenario
- Walk through a realistic technical scenario step by step showing what actually happens in the system (e.g., request/response steps, signaling flow, state transitions, or data flow).
- Include a clean ASCII flow diagram or illustrative example payload/config inside a fenced code block (\`\`\`) when helpful.

## Comparisons, Edge Cases & Production Considerations
- Clarify how it compares to closely related or older/newer alternatives if applicable.
- Cover common failure modes, bottlenecks, edge cases, and what engineers watch for in production.

## Key Takeaways
- Bullet-point summary capturing the essential mental model.

Formatting & Tone Rules:
- Use clean Markdown ONLY: \`##\` and \`###\` headings, bullet lists (\`-\`), numbered lists (\`1.\`), \`**bold**\` for important terms, inline code backticks for protocols/APIs/fields/commands, and fenced \`\`\` code blocks for flows or examples.
- Do NOT output raw HTML tags (no \`<b>\`, \`<i>\`, \`<br>\`, etc.).
- Do NOT include AI meta-commentary ("In this article...", "Let's dive in", "In conclusion", etc.).
- Do NOT spam emojis. Keep it looking like crisp, authoritative, human-written engineering notes.
- Explain every concept thoroughly and clearly — no artificial character limit.`;

  return generateText(prompt);
}

module.exports = {
  generateHook,
  generateDetailedExplanation,
  generateText,
};
