# Decisions

## How my agent works

When `agent.mjs` runs, it loops over every JSON in `inputs/`, sends each brief to the Claude API (`claude-opus-4-6`), and receives back a `VideoConfig` — a structured JSON object with fields like `title`, `subtitle`, `metrics`, `theme`, and `accentColor`. Claude decides which fields to populate based on the brief's `description` and `style_notes`.

That `VideoConfig` is passed to Remotion via `--props`, which renders `Composition.tsx` — a single generic template built around 7 visual slots (hero title, subtitle, quote block, feature list, metric cards, CTA badge, footer). Each slot only appears if Claude populated the corresponding field. The 7 slots were designed by analysing the 4 brief types; if a new brief type introduces a new content pattern, one new slot can be added to the template without touching anything else.

<!-- Describe your agent's pipeline. -->

## Choices I made and why

1. **Claude API as a translation layer, not a code generator.** The alternative was having Claude write raw Remotion JSX per brief. I chose a fixed `VideoConfig` schema instead because it gives reliable, parseable output every time. Generated JSX can have syntax errors or layout bugs that are hard to catch automatically. A structured JSON schema keeps the renderer deterministic while Claude handles all creative reasoning.

2. **One generic composition, not per-brief components.** I started with four separate hardcoded components (one per brief type) but refactored to a single slot-based renderer. This is what makes the agent work on any brief — not just the four provided. The renderer doesn't know what kind of brief it's rendering; it just fills whichever slots Claude populated.

3. **System prompt as the design contract.** Rather than letting Claude choose freely, the system prompt enforces explicit rules: never generate both features and metrics, subtitle must be short and punchy, social clips get title + CTA only. This predictability is more important than flexibility. The tradeoff is that adding a new content pattern requires updating both the prompt and the renderer.

4. **Remotion's built-in skill rules (`.agents/` directory).** The project template ships with 40+ Remotion best-practice rule files for 30+ AI coding tools (Cursor, Windsurf, Cline, Claude Code, etc.). These were automatically available during development, guiding correct usage of `useCurrentFrame()`, `<Sequence>`, `spring()` without needing to look up docs manually.

5. **Remotion MCP server for in-editor documentation.** `.mcp.json` configures the Remotion MCP server (runs from `my-video/`). This exposed Remotion's documentation directly inside Claude Code, making it easy to verify correct usage of `useCurrentFrame()`, `spring()`, `<Sequence>`, and `calculateMetadata` without context-switching to a browser.

## Success rate

<!-- For each brief: how many attempts did it take to get a successful render?
What were the most common failures? -->

| Brief | Attempts to succeed | Most common failure |
|---|---|---|
| 01_product_launch | 1 | — |
| 02_data_story | 1 | — |
| 03_social_clip | 1 (+ 1 prompt fix) | Claude generating both features and metrics; raw body copy in subtitle |
| 04_case_study | 1 | — |

The only real failure was a system prompt ambiguity on brief 03: Claude treated "more fields = better" and generated both `features` and `metrics`, while the renderer silently drops features when metrics are present. Fixed by adding explicit mutual-exclusion rules to the system prompt.

An earlier bug (before the Claude API stage) caused all 4 briefs to render identically — Remotion's `defaultProps` shallow-merges with `inputProps`, so the product launch default props polluted every render. Fixed by switching to the Claude API architecture where `defaultProps` is now a neutral stub.

## If this were going to production

**How would you know if the output quality is good without watching every video?**
- Have Claude score its own output: after generating the `VideoConfig`, ask it to rate the result against the brief on relevance, brevity, and style match. Flag anything below threshold for human review.
- Validate the `VideoConfig` schema with Zod before rendering — catch missing required fields, subtitle over word limit, invalid hex colours before wasting a render.
- Track render file size — a video that's unexpectedly small (near-blank) or identical to the default props render is a signal something went wrong.
- Run a frame snapshot at mid-video and compare pixel hash against a known-good baseline. A significant diff triggers a re-render or alert.

**What happens when the LLM provider ships a new model and your outputs change?**
- Pin the model ID explicitly (`claude-opus-4-6`) — never use a `latest` alias so upgrades are intentional, not silent.
- Keep a golden set of reference `VideoConfig` outputs for all 4 briefs. On any model change, re-run and diff the configs — flag any field that changed value or disappeared.
- Treat the system prompt as a versioned artefact alongside the model ID. When switching models, re-validate the prompt produces expected outputs before rolling out.

**What would you monitor?**
- Claude API latency and error rate per brief (p50, p95)
- Render success rate and retry count
- `VideoConfig` schema validation pass/fail rate
- Output file size distribution (catch blank renders)
- Cost per render (Claude tokens + Remotion compute)

## What I'd improve with more time

The biggest limitation is the fixed visual template — Claude decides the content but the layout is predetermined. With more time I'd give Claude the ability to influence layout hints (e.g. "centre-heavy", "data-forward", "split-screen") and build a small library of layout variants the renderer can select from. I'd also add a voiceover layer using a TTS API so each video has AI-generated narration from the brief's context, making the output genuinely ready to publish. Finally, I'd add a quality-scoring step where Claude evaluates its own `VideoConfig` against the original brief before rendering, catching cases where important context was lost in translation.
