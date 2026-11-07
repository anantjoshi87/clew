# Phase 13 - The landing page

## Goal
A page a stranger can land on that shows what Clew is, and is recognisably the same piece of software as the tool behind it. It must look like an architectural technical manual or precision engineering blueprint (Swiss grid geometry, exposed structural hairlines, monospace metadata, and complex schematic diagrams), NOT a generic SaaS template.

## Aesthetic & Visual Architecture (Strict)

To avoid a flat, empty "wireframe" look, apply an **Exposed Architectural Grid** aesthetic across the entire page:

- **The Structural Spine:** The central `1140px` container must have visible `1px solid` left and right vertical border lines (using the existing subtle border token) running continuously from the sticky header down to the footer. Every full-width horizontal hairline (`1px solid`) intersects these vertical rails, creating crisp `90-degree` architectural cells.
- **Section Index Markers:** Every section after the hero must open with a monospace tabular index badge (`01 // CAPABILITIES`, `02 // PIPELINE`, `03 // ECOSYSTEM`, `04 // NON-GOALS`) using the app's muted text token, `12px` font size, uppercase, and `0.08em` letter-spacing, sitting `1.5rem` above the section heading.
- **Figure Framing (No Floating SVGs):** Never drop an inline SVG onto a bare background. Every SVG illustration must sit inside a dedicated **Schematic Frame**: a `1px solid` bordered container using the secondary surface token, a subtle inner top bar or corner crosshairs (`+` marks at the four intersections), and `24px` to `32px` of internal padding.
- **Typography Hierarchy:**
  - Hero `h1`: `clamp(2.5rem, 5vw, 4rem)`, font-weight `600`, line-height `1.06`, letter-spacing `-0.035em`.
  - Section `h2`: `clamp(1.75rem, 3vw, 2.5rem)`, font-weight `600`, line-height `1.12`, letter-spacing `-0.025em`.
  - Technical labels & metadata: Monospace font stack (from existing tokens), `0.75rem` (`12px`).

## Build & Section Choreography

- **Sticky Header:** Full-width bottom hairline (`1px solid`), `56px` height, backdrop blur if supported by existing tokens (otherwise solid surface token). Inside the `1140px` rail: left side carries the **Clew** wordmark + a subtle monospace status tag (`v1.0` or `AST / SCIP`); right side carries the GitHub link, LinkedIn link, existing theme toggle, and the primary entry action ("Sign in" or "Open workspace").
- **Hero (Asymmetric Split or Architectural Command Center):**
  - Takes `min-height: 78vh`, vertically balanced inside the `1140px` bordered rails.
  - Top: Monospace coordinate/capability pill (`STATIC ANALYSIS // KNOWLEDGE GRAPH // AGENT TRACE`).
  - Middle: Tight `h1` (max 14 words) and muted lead paragraph (`48ch` max) stating plainly how Clew parses repositories via Tree-sitter AST and SCIP indices into navigable Neo4j graphs and traced explanations.
  - **The Hero Input Console:** This must look like a tactile developer command bar, not a plain HTML `<input>`. Wrap the input and submit button inside a unified `1px solid` dock container with a subtle surface background contrast:
    - Left prefix inside input: a monospace prompt symbol (`git://` or `>`) in muted token colour.
    - Input field: accepts `https://github.com/owner/repo` or `owner/repo`, monospace font, large hit area (`48px` height).
    - Right side: High-contrast submit button (`Inspect repository →`) flush inside or adjacent to the bar.
    - Below the bar: 2 or 3 clickable monospace quick-fill pills using real public repos (or format examples) so a visitor can test with one click without hunting for a URL.
  - **Hero Schematic (Below or right of the console):** A wide, architectural inline SVG diagram (`100%` width of the cell, `260px–320px` height) showing a multi-layer dependency topology: a structured grid of source nodes on the left feeding through orthogonal bezier/stepped connectors into a central AST/SCIP resolution matrix, outputting a clean subgraph on the right.

- **Section 01 — What Clew Does (`01 // CAPABILITIES`):**
  -Separated by a full-width hairline. `8rem` vertical padding.
  - **Layout:** Asymmetric 2-column layout (`5fr` left text column, `5rem` gap, `7fr` right schematic frame).
  - Left column: `h2` + concise prose (`46ch` max measure) + a vertical stack of 3 bordered specification rows (each separated by a `1px` hairline) covering Structural Graph Exploration, Cross-File Symbol Resolution, and Traced Agentic Explanations.
  - Right column: Detailed inline SVG schematic showing a 3-layer isometric or orthogonal call-graph projection (file clusters, symbol nodes of varying stroke weights, and a highlighted traversal path in the primary accent token).

- **Section 02 — How It Works (`02 // PIPELINE`):**
  - Separated by a full-width hairline. `8rem` vertical padding.
  - **Layout:** Header at top (`64ch` max measure), followed by a **4-Cell Architectural Matrix** (`grid-template-columns: repeat(4, 1fr)` on desktop, stacked on mobile, joined by shared `1px solid` hairline borders with zero gap between cells so borders collapse cleanly).
  - Each cell contains:
    1. Top-left monospace step number (`STEP 01` to `STEP 04`).
    2. A bespoke `120px` tall inline SVG schematic unique to that stage:
       - *Stage 1 (Tree-sitter AST):* Abstract syntax tree branching from a root token into hierarchical leaf nodes.
       - *Stage 2 (SCIP Index Resolution):* Cross-file reference bridges linking isolated document blocks via precise anchor points.
       - *Stage 3 (Neo4j Graph Construction):* High-density property graph cluster with directed edges and centrality rings.
       - *Stage 4 (LLM Summarization & Trace):* A deterministic path highlighted across the graph feeding into a structured document block.
    3. Stage title (`h3`, `1.125rem`) and tight body copy (`42ch` max) explaining the exact mechanism from the codebase.

- **Section 03 — Which Frameworks & Languages It Understands (`03 // ECOSYSTEM`):**
  - Separated by a full-width hairline. `8rem` vertical padding.
  - **Layout:** 2-column split (`5fr` text + `7fr` technical specification grid).
  - Instead of floating logos, render a **Technical Compatibility Matrix** on the right: a bordered table/grid where each supported language/framework read from the codebase has a row showing its geometric SVG emblem, parser type (e.g., `Tree-sitter grammar`), index resolution depth (`SCIP / Symbol`), and graph edge support.

- **Section 04 — What It Deliberately Doesn't Do (`04 // NON-GOALS`):**
  - Separated by a full-width hairline. `8rem` vertical padding.
  - This is the intellectual anchor of the page. Design it like an engineering RFC "Out of Scope" specification.
  - **Layout:** Left column holds the section header and philosophical premise (`46ch` max), plus a subtle architectural SVG showing a bounded system box rejecting external noise vectors. Right column holds a **2x2 or vertical ledger of Non-Goals**, where each item has a monospace `[ ! ]` or `✕` prefix token, a crisp bold statement of what Clew refuses to do (sourced directly from the repo's real architectural boundaries—e.g., no arbitrary code execution, no ungrounded chat hallucinations without graph edges, no full-repo mutation), and a 2-sentence explanation of why that boundary keeps the tool fast and deterministic.

## The Illustrations (Strict SVG Engineering Rules)

AI agents typically draw lazy SVGs (three circles and two lines). Every SVG on this page must follow these geometric rules:
- **High Technical Density:** Each major section SVG must contain at least `25–40` geometric primitives (`<rect>`, `<circle>`, `<path>`, `<line>`, `<g>`) arranged on an underlying `8px` or `16px` coordinate grid.
- **Background Grid Layer:** Every SVG canvas should include a subtle background layer of either a dotted matrix (`<pattern>`) or faint orthogonal grid lines using the most muted border/surface token at low opacity (`0.3` to `0.5` via `opacity` attribute, never hardcoded rgba).
- **Line Weights & Hierarchy:** Combine `1px` structural grid lines, `1.5px` standard graph edges, and `2px` primary highlighted traversal paths using the accent/primary token. Use `stroke-dasharray="4 4"` for inferred or secondary edges.
- **Unlabelled:** Zero text labels inside the graph nodes (`no "features/arena"`). Represent code labels or metadata inside SVGs purely as geometric pill bars (`<rect height="4" rx="2" />` of varying widths) so it remains a timeless architectural drawing.
- **Token-Driven:** Every `fill` and `stroke` must reference CSS variables from the existing theme (`var(--...)`) or `currentColor`.

## Theme (dark / light)

The project already has dark/light mode. The landing page must use it, not reimplement it.

- Reuse the existing theme mechanism: the same colour tokens, the same toggle component, the same persistence, and the same default (system preference unless the user has chosen).
- The header's theme control is the existing toggle, not a new one.
- No flash of the wrong theme on first paint.
- Every surface, rule, text colour and SVG fill on this page comes from the existing tokens, so switching theme restyles the whole page, illustrations included, with no per-theme overrides written for this page.
- Check every section in both themes, not just the hero.

## Links (single source of truth)

Define these once, in one shared constants file, and have every link on the page read from it. Nothing is hardcoded in components.

    GITHUB_URL   = "https://github.com/anantjoshi87/clew"
    LINKEDIN_URL = "https://www.linkedin.com/in/anant-joshi-575861440/"
    AUTHOR_NAME  = "Anant Joshi"

All external links open in a new tab with rel="noopener noreferrer".

## Header & Footer Links

This is a portfolio project, so the repository and creator are part of the page.

- **Header:**
  - A GitHub link (inline-SVG mark plus the word "GitHub") reading from `GITHUB_URL`.
  - A LinkedIn link (inline-SVG mark plus the word "LinkedIn") reading from `LINKEDIN_URL`, placed next to the GitHub link and theme control.
- **Footer:**
  - Full-width hairline rule above, quiet layout inside the `1140px` rails, `3rem` vertical padding.
  - Left side: Primary signature line `"Built by Anant Joshi"`, where `"Anant Joshi"` is a subtle underlined link to `LINKEDIN_URL` using `AUTHOR_NAME`.
  - Right side: Monospace secondary link to `GITHUB_URL` (`Source on GitHub ↗`).

## Proportions

This is a marketing page for a developer tool, not a product template, and the spacing does most of the work.

- One content column, capped at `1140px`, centred, `24px` gutter, framed by `1px solid` vertical border rails on desktop.
- The hero takes most of the first screen (`min-height: 78vh`). Every section after it carries generous and consistent vertical padding (`7rem` to `8rem` on desktop, `4rem` on mobile).
- Headings scale with the viewport and sit tight: leading near `1.08–1.12`, negative letter-spacing (`-0.03em`).
- Every paragraph is capped by measure: `46ch` beside a figure and `64ch` across a full-width header. Text running the full column width is forbidden.
- Column gaps in 2-column sections are `5rem` on desktop.

## Constraints

- **Colour:** No hex, rgb or hsl literals in the landing page's styles or SVGs. Tokens only (including `currentColor` and token-backed fills and strokes).
- **Dependencies:** No new packages, no CSS framework, no icon library, no external fonts or images. Use the fonts the app already loads. The GitHub and LinkedIn marks are inline SVGs.
- **Motion:** None, including hover transitions on illustrations. Interactive elements may have an instant state change only.
- **Copy:** Plain, technical, and specific, written from what the tool actually does. Read the codebase and README before writing the sections. The "what it deliberately doesn't do" section must list real non-goals from the project, not invented ones. No testimonials, logo walls, fake stats, pricing, newsletter capture or emoji.
- **Hero input:** A labelled field (visible or accessible label), inline validation for an empty or non-repository URL, and a visible focus state. Enter submits. Submitting while signed out must carry the URL through sign-in and resume the flow with it, so the visitor never has to paste it twice.
- **Signed-in state:** Signed-in visitors still see this page at the root. The header's way-in control changes from "Sign in" to opening the tool.
- **Accessibility:** One `h1`, a logical heading order, `header`/`main`/`footer` landmarks, a skip link, sufficient contrast in both themes, decorative SVGs marked `aria-hidden="true"`, and a sensible tab order (product name, GitHub, LinkedIn, theme, way in, then the hero input).
- **Responsive:** Holds from `360px` to `1440px+`. Two-column sections and the 4-cell pipeline matrix stack cleanly on mobile/tablet with figures after the text. The sticky header never wraps.
- **Performance:** The page ships no more JavaScript than the hero form and the existing theme toggle need.
- **Component Reuse:** Reuse existing components (buttons, inputs, header pieces) where they exist rather than restyling new ones, so the page reads as the same software as the tool.

## Done when

- Both themes verified at `360px`, `768px` and `1440px`.
- Paragraph measure (`max-width: 46ch` / `64ch`) checked in every section.
- Every SVG illustration sits inside a bordered schematic frame and uses at least 25 geometric elements with a background coordinate pattern.
- Hero submit works signed out and resumes after sign-in.
- `GITHUB_URL`, `LINKEDIN_URL` and `AUTHOR_NAME` are each defined once and used everywhere; a grep for `"github.com/"` and `"linkedin.com/"` in the page's components finds only the constants file.
- The footer shows `"Built by Anant Joshi"` linking to the LinkedIn profile.
- A grep of the page's files finds no colour literals.
- A keyboard-only pass reaches everything in a sensible order.
