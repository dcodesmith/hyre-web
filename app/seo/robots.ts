export const CONTENT_SIGNAL_VALUE = "ai-train=no, search=yes, ai-input=yes";

export const ALLOWED_AI_AND_SEARCH_BOTS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Perplexity-User",
  "Claude-SearchBot",
  "Googlebot",
  "Bingbot",
] as const;

export function buildRobotsTxt({
  origin,
  allowIndexing,
  privatePaths = [],
}: {
  readonly origin: string;
  readonly allowIndexing: boolean;
  readonly privatePaths?: readonly string[];
}) {
  if (!allowIndexing) {
    return "User-agent: *\nDisallow: /\n";
  }

  const disallows = privatePaths
    .flatMap((path) => [`Disallow: ${path}`, `Disallow: ${path}/`])
    .join("\n");

  const botBlocks = ALLOWED_AI_AND_SEARCH_BOTS.map(
    (bot) => `User-agent: ${bot}\nAllow: /\n${disallows}`,
  ).join("\n\n");

  return `${botBlocks}

User-agent: *
Content-Signal: ${CONTENT_SIGNAL_VALUE}
Allow: /
${disallows}

Sitemap: ${origin}/sitemap.xml
`;
}
