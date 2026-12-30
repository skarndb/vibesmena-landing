/* Read-only WebMCP tool registration for vibesmena.ru (W3C WebMCP draft).
 * Safely no-ops in browsers without WebMCP support. Never mutates state.
 */
(function () {
  var manager =
    (typeof window !== "undefined" && window.toolManager && typeof window.toolManager.registerTool === "function" && window.toolManager) ||
    (typeof navigator !== "undefined" && navigator.modelContext && typeof navigator.modelContext.registerTool === "function" && navigator.modelContext);

  if (!manager) return;

  var isToolManager = typeof window !== "undefined" && manager === window.toolManager;
  var cache = { summary: null, stats: null };

  async function loadSummary() {
    if (!cache.summary) {
      var res = await fetch("/ai/summary.json");
      if (!res.ok) throw new Error("Failed to load /ai/summary.json");
      cache.summary = await res.json();
    }
    return cache.summary;
  }

  async function loadStats() {
    if (!cache.stats) {
      var res = await fetch("/stats.json");
      if (!res.ok) throw new Error("Failed to load /stats.json");
      cache.stats = await res.json();
    }
    return cache.stats;
  }

  function register(spec) {
    try {
      if (isToolManager) {
        manager.registerTool({
          name: spec.name,
          naturalLanguageProperties: {
            description: spec.description,
            inputSchema: spec.inputSchema,
            outputSchema: spec.outputSchema,
            readOnlyHint: true
          },
          execute: spec.execute
        });
      } else {
        manager.registerTool({
          name: spec.name,
          description: spec.description,
          inputSchema: spec.inputSchema,
          annotations: { readOnlyHint: true },
          execute: spec.execute
        });
      }
    } catch (_) {
      /* Ignore unsupported draft variations silently */
    }
  }

  // Use the same topic words as the guide directory, including English aliases.
  function normalize(value) {
    return value.toLowerCase().replace(/ё/g, "е").replace(/[-‑–—]+/g, " ").trim();
  }

  register({
    name: "search_vibesmena_guides",
    description: "Search Vibesmena's 40 Russian practical vibe-coding guides by topic or keyword and return matching guide URLs and Markdown mirror URLs.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search keyword in Russian or English (e.g. 'AGENTS.md', 'Cursor', 'напарник', 'MVP', 'идеи')." }
      },
      required: ["query"]
    },
    outputSchema: {
      type: "object",
      properties: {
        total_guides: { type: "number" },
        matches: { type: "array" }
      }
    },
    execute: async function (args) {
      var q = String((args && args.query) || "").trim().toLowerCase();
      var summary = await loadSummary();
      var guides = Array.isArray(summary.guides) ? summary.guides : [];
      var words = normalize(q).split(/\s+/).filter(Boolean);
      var matches = !q
        ? guides.slice(0, 8)
        : guides.filter(function (g) {
            var text = normalize([g.title, g.description, g.slug, g.topics].join(" "));
            return words.length > 0 && words.every(function (word) {
              return text.indexOf(word) !== -1;
            });
          }).slice(0, 10);
      return { total_guides: guides.length, query: q, matches: matches };
    }
  });

  register({
    name: "get_vibesmena_stats",
    description: "Return current anonymized live activity metrics for Vibesmena (@VibechangeBot): started users, published profiles, teams formed, mutual pairs, and top project topics.",
    inputSchema: { type: "object", properties: {} },
    outputSchema: { type: "object" },
    execute: async function () {
      return await loadStats();
    }
  });

  register({
    name: "get_vibesmena_bot_link",
    description: "Return the official Telegram link to @VibechangeBot with participation details for finding a vibe-coding partner or team.",
    inputSchema: { type: "object", properties: {} },
    outputSchema: { type: "object" },
    execute: async function () {
      return {
        bot_username: "@VibechangeBot",
        bot_url: "https://t.me/VibechangeBot?start=geo_webmcp",
        channel_url: "https://t.me/vibesmena",
        price: "free",
        modes: ["1-on-1 mutual likes", "random group of 3–5 participants", "assemble a group of 3–5 from incoming likes"],
        hackathon_url: "https://vibesmena.ru/guides/komanda-na-hakaton/?ref=webmcp",
        study_url: "https://vibesmena.ru/guides/naparnik-dlya-obucheniya/?ref=webmcp",
        templates_pdf_url: "https://vibesmena.ru/guides/naparnik/komanda-dlya-pet-proekta.pdf",
        requirements: "Subscription to @vibesmena channel; no coding experience or own idea required."
      };
    }
  });
})();
