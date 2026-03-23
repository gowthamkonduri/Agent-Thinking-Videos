# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Video Agent take-home assignment: build an AI agent that reads creative briefs from `inputs/` and generates animated videos using [Remotion](https://www.remotion.dev/) (a React-based video framework). All video code lives in `my-video/`.

## Commands

All commands run from `my-video/`:

```bash
npm run dev        # Start Remotion Studio (live preview at localhost:3000)
npm run build      # Bundle the project
npm run lint       # Run ESLint + TypeScript type checks
```

Render a video to file:
```bash
npx remotion render MyComposition out/output.mp4   # from my-video/
```

## Architecture

### Input → Output Flow
1. Read brief from `inputs/*.json` (product/data/social/case-study videos, all 5s at 30fps)
2. Implement/update `my-video/src/Composition.tsx` with the animated scene
3. Register in `my-video/src/Root.tsx` (currently hardcoded: 60 frames, 30fps, 1280×720)
4. Render via Remotion CLI to produce MP4

### Key Files
- `my-video/src/Root.tsx` — Remotion root; registers compositions with frame count, fps, dimensions
- `my-video/src/Composition.tsx` — Main composition component (currently returns `null`)
- `my-video/src/index.ts` — Entry point, calls `registerRoot`
- `my-video/remotion.config.ts` — Sets JPEG image format, enables overwrite, TailwindCSS v4

### Styling
TailwindCSS v4 is configured via `@remotion/tailwind-v4`. CSS entry point is `src/index.css` which just contains `@import "tailwindcss";`. Use Tailwind utility classes directly in JSX.

### Remotion Best Practices
The directory `my-video/.agents/skills/remotion-best-practices/rules/` contains 40+ rule files covering animations, timing, transitions, text effects, charts, audio, and more — with code examples. Read relevant rules before implementing features. Key topics:
- `animations.md`, `timing.md`, `transitions.md` — core animation patterns
- `text-animations.md`, `fonts.md` — text effects
- `charts.md` — data visualization
- `sequencing.md` — multi-scene sequencing
- `parameters.md` — passing props to compositions

### MCP Integration
`.mcp.json` configures the Remotion MCP server (runs from `my-video/`). This exposes Remotion tools to Claude. The `remotion` MCP server is enabled in `.claude/settings.local.json`.

## Deliverables (per README)
- Rendered videos for all 4 briefs (first render + final render per brief)
- Completed `DECISIONS.md`
- 5-minute screen recording
