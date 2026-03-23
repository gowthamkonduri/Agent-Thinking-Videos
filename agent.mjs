#!/usr/bin/env node
/**
 * Video Agent — uses Claude API to interpret a creative brief and generate
 * a VideoConfig, then renders it with Remotion.
 *
 * Usage:
 *   node agent.mjs                          # render all inputs/*.json
 *   node agent.mjs inputs/01_product_launch.json
 */

import Anthropic from "@anthropic-ai/sdk";
import fs from "fs";
import path from "path";
import { execSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env if present
const envPath = path.join(__dirname, ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf-8").split("\n")) {
    const [key, ...rest] = line.trim().split("=");
    if (key && !key.startsWith("#") && rest.length) {
      process.env[key] = rest.join("=");
    }
  }
}

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from env

const SYSTEM_PROMPT = `You are a video production agent. Given a creative brief JSON,
you decide exactly what content to display on screen in a short animated video and how to style it.

Return ONLY a raw JSON object (no markdown, no code fences) with these fields:

{
  "title": string,            // required — hero text, concise (the product/company name or headline)
  "subtitle": string,         // optional — one punchy line below the title
  "quote": string,            // optional — testimonial/pull quote (verbatim from brief if present)
  "speaker": string,          // optional — quote attribution
  "features": string[],       // optional — max 3 bullet points, each under 8 words
  "metrics": [                // optional — key numbers to highlight
    { "label": string, "value": string }
  ],
  "cta": string,              // optional — call to action (URL or short phrase)
  "footer": string,           // optional — narrative tagline, ONLY if nothing else fills bottom
  "theme": "dark"|"navy"|"black"|"light",  // choose based on style_notes
  "accentColor": string       // hex color based on style_notes (e.g. "#6366F1")
}

Rules:
- This is a 5-second video — keep all text SHORT and punchy
- Use the brief's "description" and "style_notes" to make informed decisions — do NOT copy them verbatim
- "style_notes" tells you the visual tone — use it to pick theme and accentColor
- Choose only the most impactful content — less is more
- NEVER generate both "features" and "metrics" — pick one or the other, not both
- "subtitle" must be one short punchy line (max 8 words) — never raw body copy
- For data/metrics briefs: use "metrics" with the most impressive numbers, skip features
- For testimonial/case study briefs: use "quote" + "speaker" + "metrics", skip features
- For social/announcement briefs: bold "title" + short "subtitle" + "cta" only, skip metrics
- For product launch briefs: "title" + "subtitle" + max 3 "features", skip metrics`;

async function generateVideoConfig(brief, attempt) {
  console.log(`  → Calling Claude API (attempt ${attempt})...`);

  const response = await client.messages.create({
    model: "claude-opus-4-6",
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: `Here is the creative brief:\n\n${JSON.stringify(brief, null, 2)}`,
      },
    ],
  });

  const text = response.content[0].text.trim();

  // Strip markdown code fences if Claude wrapped the JSON anyway
  const cleaned = text.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
  const config = JSON.parse(cleaned);

  // Always carry duration through so Remotion can set durationInFrames
  config.duration_seconds = brief.duration_seconds ?? 5;
  return config;
}

async function renderBrief(briefPath, outputPath, maxRetries = 3) {
  const brief = JSON.parse(fs.readFileSync(briefPath, "utf-8"));
  const name = path.basename(briefPath, ".json");

  let lastError = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    console.log(`\n▶ [${name}] attempt ${attempt}/${maxRetries}`);

    try {
      const config = await generateVideoConfig(brief, attempt);
      console.log("  Claude generated VideoConfig:");
      console.log(JSON.stringify(config, null, 4).replace(/^/gm, "    "));

      // Write config to temp file for Remotion
      const tempPath = path.join(__dirname, `.tmp_config_${Date.now()}.json`);
      fs.writeFileSync(tempPath, JSON.stringify(config));

      try {
        console.log("  → Rendering with Remotion...");
        execSync(
          `npx remotion render MyComp "${outputPath}" --props="${tempPath}"`,
          { cwd: path.join(__dirname, "my-video"), stdio: "inherit" }
        );
        console.log(`✓ [${name}] → ${outputPath}`);
        return { success: true, attempts: attempt };
      } finally {
        fs.unlinkSync(tempPath);
      }
    } catch (err) {
      lastError = err;
      console.error(`✗ [${name}] attempt ${attempt} failed: ${err.message}`);
      if (attempt < maxRetries) {
        console.log(`  Retrying in 2s...`);
        await new Promise((r) => setTimeout(r, 2000));
      }
    }
  }

  console.error(`✗ [${name}] FAILED after ${maxRetries} attempts`);
  return { success: false, attempts: maxRetries, error: lastError?.message };
}

async function main() {
  const args = process.argv.slice(2);
  const outDir = path.join(__dirname, "out");
  fs.mkdirSync(outDir, { recursive: true });

  const results = [];

  if (args.length > 0) {
    // Single brief
    const briefPath = path.resolve(args[0]);
    const name = path.basename(briefPath, ".json");
    const outputPath = path.join(outDir, `${name}.mp4`);
    const result = await renderBrief(briefPath, outputPath);
    results.push({ name, ...result });
  } else {
    // All briefs in inputs/
    const inputsDir = path.join(__dirname, "inputs");
    const briefs = fs
      .readdirSync(inputsDir)
      .filter((f) => f.endsWith(".json"))
      .sort();

    for (const brief of briefs) {
      const name = brief.replace(".json", "");
      const result = await renderBrief(
        path.join(inputsDir, brief),
        path.join(outDir, `${name}.mp4`)
      );
      results.push({ name, ...result });
    }
  }

  console.log("\n── Summary ────────────────────────────────");
  for (const r of results) {
    const status = r.success ? "✓" : "✗";
    console.log(`${status} ${r.name} (${r.attempts} attempt${r.attempts > 1 ? "s" : ""})`);
  }

  const allOk = results.every((r) => r.success);
  process.exit(allOk ? 0 : 1);
}

main();
