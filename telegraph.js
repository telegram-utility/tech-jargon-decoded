const { Counter } = require("./Counter.js");

// Primary Telegraph API endpoint with graph.org fallback
const API_ENDPOINTS = [
  "https://api.telegra.ph",
  "https://api.graph.org",
];

/**
 * Execute an API call against Telegraph with automatic failover to mirror.
 */
async function callTelegraphApi(endpointPath, data) {
  let lastError = null;
  for (const baseUrl of API_ENDPOINTS) {
    try {
      const res = await fetch(`${baseUrl}${endpointPath}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(12000),
      });
      const json = await res.json();
      if (json && json.ok) {
        return json.result;
      }
      if (json && !json.ok) {
        throw new Error(json.error || "Telegraph API returned ok: false");
      }
    } catch (err) {
      lastError = err;
      console.warn(
        `[Telegraph] Failed on ${baseUrl}${endpointPath}: ${err.message}. Trying next mirror...`
      );
    }
  }
  throw new Error(
    `Telegraph API call failed on all mirrors: ${
      lastError ? lastError.message : "Unknown error"
    }`
  );
}

// ─── Markdown -> Telegraph Nodes ──────────────────────────────────────────────

/**
 * Parse inline markdown: **bold**, *italic*, `code`, ***bold-italic***, ~~strike~~, [links](url)
 */
function parseInline(text) {
  if (!text) return [""];
  const nodes = [];
  let rem = String(text);

  while (rem.length > 0) {
    let m;

    // Bold + Italic ***text*** or ___text___
    m = rem.match(/^(\*\*\*|___)(.+?)\1/);
    if (m) {
      nodes.push({
        tag: "b",
        children: [{ tag: "i", children: parseInline(m[2]) }],
      });
      rem = rem.slice(m[0].length);
      continue;
    }

    // Bold **text** or __text__
    m = rem.match(/^(\*\*|__)(.+?)\1/);
    if (m) {
      nodes.push({ tag: "b", children: parseInline(m[2]) });
      rem = rem.slice(m[0].length);
      continue;
    }

    // Italic *text* or _text_
    m = rem.match(/^(\*|_)(.+?)\1/);
    if (m) {
      nodes.push({ tag: "i", children: parseInline(m[2]) });
      rem = rem.slice(m[0].length);
      continue;
    }

    // Inline code `code` (or ``code``)
    m = rem.match(/^(`+)(.+?)\1/);
    if (m) {
      nodes.push({ tag: "code", children: [m[2]] });
      rem = rem.slice(m[0].length);
      continue;
    }

    // Strikethrough ~~text~~
    m = rem.match(/^~~(.+?)~~/);
    if (m) {
      nodes.push({ tag: "s", children: parseInline(m[1]) });
      rem = rem.slice(m[0].length);
      continue;
    }

    // Link [text](url)
    m = rem.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/);
    if (m) {
      nodes.push({
        tag: "a",
        attrs: { href: m[2] },
        children: parseInline(m[1]),
      });
      rem = rem.slice(m[0].length);
      continue;
    }

    // Advance to next special sequence
    const next = rem.search(/\*\*\*|___|\*\*|__|\*|_|`|~~|\[/);
    if (next === -1) {
      nodes.push(rem);
      rem = "";
    } else if (next > 0) {
      nodes.push(rem.slice(0, next));
      rem = rem.slice(next);
    } else {
      nodes.push(rem[0]);
      rem = rem.slice(1);
    }
  }

  return nodes.length ? nodes : [text];
}

/**
 * Convert full markdown string to clean text-only Telegraph content nodes array
 * for fast native Telegram Instant View opening without external browser jumps.
 */
function mdToNodes(md) {
  if (!md) return [];
  const nodes = [];
  const lines = md.split(/\r?\n/);
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // 1. Fenced Code Block (``` or ~~~)
    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      const codeLines = [];
      i++;
      while (i < lines.length) {
        const currTrim = lines[i].trim();
        if (currTrim.startsWith("```") || currTrim.startsWith("~~~")) {
          i++;
          break;
        }
        codeLines.push(lines[i]);
        i++;
      }
      nodes.push({ tag: "pre", children: [codeLines.join("\n")] });
      continue;
    }

    // 2. Headings
    const h12 = line.match(/^#{1,2}\s+(.+)/);
    if (h12) {
      nodes.push({ tag: "h3", children: parseInline(h12[1].trim()) });
      i++;
      continue;
    }

    const h34 = line.match(/^#{3,6}\s+(.+)/);
    if (h34) {
      nodes.push({ tag: "h4", children: parseInline(h34[1].trim()) });
      i++;
      continue;
    }

    // 3. Blockquotes
    if (trimmed.startsWith(">")) {
      const quoteText = trimmed.replace(/^>\s?/, "");
      nodes.push({ tag: "blockquote", children: parseInline(quoteText) });
      i++;
      continue;
    }

    // 4. Horizontal Rules
    if (trimmed.match(/^[-*_]{3,}$/)) {
      nodes.push({ tag: "hr" });
      i++;
      continue;
    }

    // 5. Unordered List
    if (line.match(/^(\s*)[*-]\s+(.+)/)) {
      const items = [];
      while (i < lines.length && lines[i].match(/^(\s*)[*-]\s+(.+)/)) {
        const m = lines[i].match(/^(\s*)[*-]\s+(.+)/);
        items.push({ tag: "li", children: parseInline(m[2].trim()) });
        i++;
      }
      nodes.push({ tag: "ul", children: items });
      continue;
    }

    // 6. Ordered List
    if (line.match(/^(\s*)\d+\.\s+(.+)/)) {
      const items = [];
      while (i < lines.length && lines[i].match(/^(\s*)\d+\.\s+(.+)/)) {
        const m = lines[i].match(/^(\s*)\d+\.\s+(.+)/);
        items.push({ tag: "li", children: parseInline(m[2].trim()) });
        i++;
      }
      nodes.push({ tag: "ol", children: items });
      continue;
    }

    // 7. Empty line
    if (!trimmed) {
      i++;
      continue;
    }

    // 8. Regular paragraph
    nodes.push({ tag: "p", children: parseInline(line) });
    i++;
  }

  return nodes;
}

// ─── Account Management ───────────────────────────────────────────────────────

async function createAccount(shortName = "TechJargonDecoded") {
  const cleanName =
    shortName.slice(0, 32).replace(/[^a-zA-Z0-9 _-]/g, "") || "TechJargonDecoded";
  const result = await callTelegraphApi("/createAccount", {
    short_name: cleanName,
    author_name: "Tech Jargon Decoded",
  });
  return result.access_token;
}

/**
 * Retrieve cached Telegraph token from env or MongoDB, or create and persist a new one.
 */
async function ensureTelegraphToken(shortName = "TechJargonDecoded") {
  if (process.env.TELEGRAPH_ACCESS_TOKEN) {
    return process.env.TELEGRAPH_ACCESS_TOKEN;
  }

  const record = await Counter.findOne({ name: "telegraphToken" });
  if (record && record.value) {
    return record.value;
  }

  const token = await createAccount(shortName);
  await Counter.findOneAndUpdate(
    { name: "telegraphToken" },
    { $set: { value: token } },
    { upsert: true, returnDocument: "after" }
  );
  return token;
}

// ─── Publish Page ─────────────────────────────────────────────────────────────

/**
 * Publish a clean text-only article page to Telegraph (no images on page)
 * so Telegram opens it natively in Instant View inside the app.
 */
async function publishPage({ token, title, hook, explanation }) {
  const content = [];

  // 1. Hook subtitle
  if (hook) {
    content.push({
      tag: "blockquote",
      children: [{ tag: "i", children: parseInline(hook) }],
    });
  }

  // 2. Divider
  content.push({ tag: "hr" });

  // 3. Formatted Body Nodes
  const bodyNodes = mdToNodes(explanation);
  content.push(...bodyNodes);

  const result = await callTelegraphApi("/createPage", {
    access_token: token,
    title: String(title || "Tech Jargon Decoded").slice(0, 256),
    author_name: "Tech Jargon Decoded",
    content: JSON.stringify(content),
    return_content: false,
  });

  // Enforce canonical https://telegra.ph/ URL for native Telegram Instant View
  const canonicalUrl = (result.url || "").replace(
    /^https?:\/\/[^/]+/,
    "https://telegra.ph"
  );
  return canonicalUrl;
}

module.exports = {
  createAccount,
  ensureTelegraphToken,
  publishPage,
  mdToNodes,
  parseInline,
};
