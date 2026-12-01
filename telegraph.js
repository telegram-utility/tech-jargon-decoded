const { Counter } = require("./Counter.js");

// Primary and fallback Telegraph API endpoints
const API_ENDPOINTS = [
  "https://api.graph.org",
  "https://api.telegra.ph",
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
 * Create a Telegraph figure node for images, videos, or embeds.
 */
function createMediaFigure(url, caption = "") {
  const cleanUrl = (url || "").trim();
  const cleanCaption = (caption || "").trim();

  if (
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/))([a-zA-Z0-9_-]{11})/i.test(
      cleanUrl
    )
  ) {
    const children = [
      {
        tag: "iframe",
        attrs: { src: `/embed/youtube?url=${encodeURIComponent(cleanUrl)}` },
      },
    ];
    if (cleanCaption) {
      children.push({ tag: "figcaption", children: [cleanCaption] });
    }
    return { tag: "figure", children };
  }

  if (/vimeo\.com\/(?:video\/)?(\d+)/i.test(cleanUrl)) {
    const children = [
      {
        tag: "iframe",
        attrs: { src: `/embed/vimeo?url=${encodeURIComponent(cleanUrl)}` },
      },
    ];
    if (cleanCaption) {
      children.push({ tag: "figcaption", children: [cleanCaption] });
    }
    return { tag: "figure", children };
  }

  if (
    /\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i.test(cleanUrl) ||
    /^(video|clip):/i.test(cleanCaption)
  ) {
    const displayCaption = cleanCaption.replace(/^(video|clip):\s*/i, "");
    const children = [{ tag: "video", attrs: { src: cleanUrl } }];
    if (displayCaption) {
      children.push({ tag: "figcaption", children: [displayCaption] });
    }
    return { tag: "figure", children };
  }

  const children = [{ tag: "img", attrs: { src: cleanUrl } }];
  if (cleanCaption) {
    children.push({ tag: "figcaption", children: [cleanCaption] });
  }
  return { tag: "figure", children };
}

/**
 * Convert full markdown string to Telegraph content nodes array.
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

    // 2. Media on its own line: ![caption](url)
    const mediaMatch = trimmed.match(/^!\[(.*?)\]\((https?:\/\/[^\s)]+)\)$/);
    if (mediaMatch) {
      nodes.push(createMediaFigure(mediaMatch[2], mediaMatch[1]));
      i++;
      continue;
    }

    // 3. Headings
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

    // 4. Blockquotes
    if (trimmed.startsWith(">")) {
      const quoteText = trimmed.replace(/^>\s?/, "");
      nodes.push({ tag: "blockquote", children: parseInline(quoteText) });
      i++;
      continue;
    }

    // 5. Horizontal Rules
    if (trimmed.match(/^[-*_]{3,}$/)) {
      nodes.push({ tag: "hr" });
      i++;
      continue;
    }

    // 6. Unordered List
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

    // 7. Ordered List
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

    // 8. Empty line
    if (!trimmed) {
      i++;
      continue;
    }

    // 9. Regular paragraph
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

// ─── Image Upload ─────────────────────────────────────────────────────────────

async function uploadImageToTelegraph(imageBuffer) {
  if (!imageBuffer) return null;

  // Strategy 1: tmpfiles.org CDN
  try {
    const form = new FormData();
    form.append(
      "file",
      new Blob([imageBuffer], { type: "image/png" }),
      `topic-${Date.now()}.png`
    );

    const res = await fetch("https://tmpfiles.org/api/v1/upload", {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(10000),
    });
    const json = await res.json();
    if (json?.data?.url) {
      const directUrl = json.data.url.replace("tmpfiles.org/", "tmpfiles.org/dl/");
      console.log(`[ImageUpload] Uploaded to tmpfiles: ${directUrl}`);
      return directUrl;
    }
  } catch (err) {
    console.warn("[ImageUpload] tmpfiles.org upload failed:", err.message);
  }

  // Strategy 2: graph.org/upload
  try {
    const form = new FormData();
    form.append(
      "file",
      new Blob([imageBuffer], { type: "image/png" }),
      `topic-${Date.now()}.png`
    );

    const res = await fetch("https://graph.org/upload", {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(10000),
    });
    const json = await res.json();
    if (Array.isArray(json) && json[0]?.src) {
      return "https://graph.org" + json[0].src;
    }
  } catch (err) {
    console.warn("[ImageUpload] graph.org upload failed:", err.message);
  }

  return null;
}

// ─── Publish Page ─────────────────────────────────────────────────────────────

/**
 * Publish a rich article page to Telegraph / Graph.org and return canonical https://telegra.ph/ URL.
 */
async function publishPage({ token, title, hook, explanation, imageUrl }) {
  const content = [];

  // 1. Header Image (wrapped in <figure> for Telegraph and Instant View)
  if (imageUrl) {
    content.push({
      tag: "figure",
      children: [{ tag: "img", attrs: { src: imageUrl } }],
    });
  }

  // 2. Hook subtitle
  if (hook) {
    content.push({
      tag: "blockquote",
      children: [{ tag: "i", children: [hook] }],
    });
  }

  // 3. Divider
  content.push({ tag: "hr" });

  // 4. Formatted Body Nodes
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
  uploadImageToTelegraph,
  publishPage,
  mdToNodes,
  parseInline,
};
