# Tools Page Plan

Add a `/tools` area containing a small collection of focused, privacy-conscious utilities and interactive developer toys. The page should feel like a coherent developer utility box, not a directory of unrelated widgets.

The primary goal is portfolio value: the tools should demonstrate good software engineering, algorithms, API design, accessibility, performance, security, and thoughtful UI. They should also be genuinely useful enough that they become a collection of tools worth returning to.

Where a tool has a meaningful server-side representation, expose that functionality through a stateless API as well as the website UI. The page and API route must both import and use the same shared tool logic; the page must not call its own API endpoint. This keeps the operation's implementation in one place while allowing it to be used directly in the browser and independently through the API. Some highly interactive/visual tools will not have a useful API representation; these can remain UI-only and should be explicitly documented as such.

There should be no database, persistent tool sessions, or stored user input. Requests contain everything needed to perform an operation, and responses contain the result.

## Goals

- Build useful tools that are worth returning to and using.
- Demonstrate accessible UI, robust validation, thoughtful error handling, algorithms, performance, security, and API design.
- Expose server-suitable functionality through stateless API endpoints.
- Have both the website UI and API route call shared tool logic, avoiding duplicated implementations and unnecessary HTTP requests from the page to its own API.
- Keep the entire system database-free and stateless.
- Reuse the site's existing layout, theme, typography, and MUI components.
- Make each tool independently linkable and easy to extend.
- Keep privacy and resource usage in mind without artificially forcing every operation to run in the browser.

## Tool Catalogue

### Developer Utilities

1. **Image Converter and Manipulator**
   - Convert between common image formats.
   - Support resizing, quality selection, preview, and download.
   - Support useful image manipulation operations where practical.
   - Add **seam carving** as an optional content-aware resizing/compression technique. This is intentionally more computationally interesting than ordinary scaling and should demonstrate the seam-carving algorithm visually where possible.
   - Explain when seam carving is preferable to ordinary resizing and when it may produce undesirable results.
   - Handle unsupported formats, oversized files, and conversion failures.
   - Provide a stateless API endpoint accepting the source image and operation options and returning the resulting image.
   - Keep image-processing logic in a shared module used by both the UI and API route.
   - Do not persist uploaded images after the request has completed.

2. **JSON Toolkit and Data Format Converter**
   - Make JSON formatting, validation, and conversion a single tool/page rather than separate JSON Formatter and JSON to TypeScript tools.
   - Accept JSON text and file input where practical.
   - Format, minify, and validate JSON.
   - Provide clear parse errors and useful line/column information where possible.
   - Support configurable indentation and optional object-key sorting.
   - Convert JSON into useful representations including:
     - JSON (pretty/minified)
     - TypeScript interfaces/types
     - XML
     - YAML
     - CSV
     - JSON Schema
   - Treat JSON as the canonical input format initially rather than attempting arbitrary conversions between every supported format.
   - Handle nested objects, arrays, primitive values, nulls, and other JSON structures appropriately for each output format.
   - For conversions where JSON does not map cleanly to the target format, explain or surface the relevant limitations rather than silently producing misleading output.
   - Provide copy and download actions for generated output.
   - Expose formatting, validation, and conversion operations through a single stateless API endpoint, with an operation/target-format field determining the requested transformation.
   - Keep formatting, validation, and conversion logic in a shared module used by both the UI and API route.
   - Keep trivial local UI state such as editor contents and selection state client-side.
   - Do not persist submitted JSON or generated output.

3. **Hash and Encoding Toolkit**
   - Support Base64, Base32, Ascii85, URL, hexadecimal, binary, octal, decimal, HTML entities, Unicode escapes, Morse, and ROT13 encoding/decoding.
   - Support a wide range of hashes (MD5, SHA-1, SHA-2, SHA-3, BLAKE2, RIPEMD-160, CRC32) and HMAC signatures.
   - Support encryption/decryption with classical ciphers (Atbash, Caesar, Vigenère, Beaufort, Affine, Rail fence, XOR) and AES-256-GCM.
   - Use established cryptographic APIs/libraries for supported operations.
   - Distinguish encoding, hashing, signing, and encryption in the UI.
   - Warn that the tools are not a substitute for a reviewed production security design.
   - Expose equivalent operations through a stateless API endpoint.
   - Keep the operation logic in a shared module used by both the UI and API route.
   - Accept text input or a loaded text file, within documented limits.
   - Never persist submitted input or generated output.

4. **Wordle Solver**
   - Provide the Tools-facing interface for the Wordle functionality defined by the Arcade/MiniGames plan.
   - Accept serialisable Wordle constraints and return structured candidate/analyser results.
   - Reuse the MiniGames dictionary and Wordle evaluation/candidate logic rather than implementing a second solver.
   - See `docs/ARCADE_PLAN.md` for the package architecture, shared dictionary strategy, and solver behaviour.

5. **Sudoku Solver**
   - Provide the Tools-facing interface for the Sudoku functionality defined by the Arcade/MiniGames plan.
   - Accept a serialisable 9x9 board and return structured validation, solution, uniqueness, or solver information as supported by the package.
   - Reuse the MiniGames Sudoku board, validator, and solver rather than implementing a second Sudoku engine.
   - See `docs/ARCADE_PLAN.md` for puzzle generation, difficulty, solving, hints, and package architecture.

6. **Website Screenshotter**
   - Accept a URL and capture a screenshot of the rendered page.
   - Return the resulting image in the UI and through a stateless API endpoint.
   - Support useful screenshot options such as viewport dimensions, full-page capture, and image format where practical.
   - Use a server-side browser automation tool such as Playwright because arbitrary websites cannot be reliably screenshotted from the browser due to cross-origin restrictions.
   - Keep screenshot orchestration in shared server-side logic used by the API route; the browser UI should call that shared operation through an appropriate server action or request flow, not duplicate it.
   - Do not persist screenshots, browser state, or submitted URLs after the request.
   - Enforce sensible navigation, execution-time, response-size, and screenshot-size limits.
   - Restrict or validate outbound requests to mitigate SSRF, including access to localhost, private network ranges, cloud metadata endpoints, and other non-public destinations.
   - Consider disabling downloads, excessive resource consumption, and other browser capabilities that are unnecessary for screenshot capture.
   - Return useful errors for invalid URLs, unreachable sites, navigation timeouts, blocked destinations, and pages that fail to render.
   - Make it clear that the screenshot represents the page as rendered by the service at the time of the request, and may differ from what a user's browser displays.

7. **Colour Palette and Contrast Tool**
   - Accept individual colours or palettes.
   - Calculate WCAG contrast ratios and indicate relevant accessibility thresholds.
   - Generate useful colour relationships such as tints, shades, complementary colours, and analogous palettes.
   - For a chosen background colour, recommend a readable text colour by comparing black and white against it. Show both contrast ratios, identify the higher-contrast option, and indicate whether either meets relevant WCAG contrast thresholds. Treat this as a contrast-based recommendation rather than relying on perceived colour brightness alone.
   - Provide copyable CSS values, CSS variables, or other useful output.
   - Expose meaningful colour calculations through a stateless API endpoint.
   - Keep calculation logic in a shared module imported by both the UI and API route.

8. **Regex Tester**
   - Accept a regular expression, flags, and test text.
   - Highlight matches and expose capture groups and match information.
   - Support replacement previews.
   - Explain syntax errors clearly.
   - Use JavaScript/TypeScript regular-expression semantics initially.
   - Expose stateless API operations for testing and replacement where practical.
   - Keep matching and replacement logic in a shared module imported by both the UI and API route.

9. **Cron Expression Explainer**
   - Accept cron expressions and explain each field in human-readable terms.
   - Show upcoming and previous execution times.
   - Provide field-by-field breakdowns and validation errors.
   - Support a clearly documented cron dialect rather than pretending all cron implementations are identical.
   - Expose parsing, validation, explanation, and next/previous occurrence calculations through a stateless API endpoint.
   - Keep parsing and occurrence-calculation logic in a shared module imported by both the UI and API route.

10. **URL Inspector**
    - Parse a URL into protocol, hostname, port, path, query parameters, fragment, and other relevant components.
    - Show encoded and decoded representations where useful.
    - Provide useful derived representations such as an equivalent `curl` command where appropriate.
    - Validate malformed or ambiguous URLs clearly.
    - Expose URL parsing and transformations through a stateless API endpoint.
    - Keep URL parsing and transformation logic in a shared module imported by both the UI and API route.

11. **HTTP Request Builder**
    - Provide a UI for constructing and inspecting HTTP requests without making the tool a general-purpose arbitrary server-side HTTP proxy.
    - Allow users to build methods, URLs, headers, query parameters, and request bodies.
    - Generate useful representations such as `curl` commands and fetch examples.
    - Focus on request construction/inspection rather than executing arbitrary requests from the website's server.
    - If request execution is added in future, it should be a separate, deliberately constrained feature with a clear security model rather than an open proxy.
    - Expose stateless API functionality for request construction and representation generation where useful.
    - The UI can use the API for generation while retaining interactive editing locally.

12. **Markdown Previewer**
    - Provide a Markdown editor with live preview.
    - Render useful GitHub-style Markdown including headings, lists, tables, links, code blocks, and other common syntax.
    - Provide syntax highlighting where appropriate.
    - Allow copying or downloading rendered HTML.
    - Sanitize rendered HTML and treat Markdown as untrusted input.
    - Expose Markdown-to-HTML conversion through a stateless API endpoint.
    - Keep Markdown rendering logic in a shared module imported by both the UI and API route.

13. **Image Metadata Inspector**
    - Accept an image and inspect available metadata such as dimensions, MIME type, file size, colour information, and EXIF data where supported.
    - Surface privacy-sensitive metadata such as GPS information clearly.
    - Provide a way to remove metadata and download a cleaned image.
    - Expose metadata inspection and metadata removal through stateless API endpoints.
    - Keep metadata inspection and removal logic in shared modules imported by both the UI and API routes.
    - Do not persist uploaded images or extracted metadata.

14. **File Hash and Duplicate Checker**
    - Accept multiple files and calculate hashes such as SHA-256.
    - Display useful file information alongside hashes.
    - Identify files with identical content.
    - Prefer streaming/incremental processing where practical to avoid unnecessary memory usage.
    - Expose stateless API functionality for hashing individual files or batches.
    - Keep hashing logic in shared modules imported by both the UI and API route, with appropriate upload and resource limits.
    - Do not retain uploaded files after processing.


### Interactive / Algorithmic Tools

These tools are intentionally UI-focused. They are primarily demonstrations of algorithms, visualisation, interaction, animation, and performance rather than conventional API services. They do not need API endpoints unless a useful stateless representation emerges naturally.

16. **Pathfinding Visualiser**
    - Visualise algorithms such as A*, Dijkstra's algorithm, BFS, and DFS on a configurable grid.
    - Allow users to place start/end points and walls or obstacles.
    - Animate exploration and the final path.
    - Show useful algorithm statistics such as visited nodes, path length, and execution time.
    - Keep the algorithm implementations separate from the rendering layer and thoroughly test them independently.
    - API endpoint: **not required initially**. The useful output is inherently interactive and temporal, although a stateless endpoint could potentially accept a grid and return a computed path later.

17. **Sorting Algorithm Visualiser**
    - Visualise algorithms such as quicksort, mergesort, heapsort, insertion sort, selection sort, and bubble sort.
    - Animate comparisons, swaps, partitions, and other algorithm-specific operations.
    - Allow array size, initial ordering, and animation speed to be configured.
    - Display comparison/swap counts and timing.
    - Keep algorithm implementations independent of the animation system.
    - API endpoint: **not required initially**. A raw sorted array is possible through an API, but the interesting part of the tool is the sequence of operations and visualisation.

18. **Cellular Automata**
    - Start with Conway's Game of Life.
    - Allow cells to be toggled, simulations to be started/stopped, and simulation speed to be changed.
    - Support random initial states and useful preset patterns.
    - Design the underlying simulation so additional cellular-automaton rules can be added later.
    - Consider configurable neighbourhoods/rules once the core implementation is stable.
    - API endpoint: **not required initially**. A stateless simulation endpoint could be added later for a fixed number of generations, but the primary purpose is interactive visualisation.

19. **Binary / Bitboard Visualiser**
    - Visualise integer values as binary, hexadecimal, and other useful representations.
    - Demonstrate bitwise operations interactively.
    - Provide shifts, masks, set/clear/toggle operations, and useful binary arithmetic.
    - Support visualising bitboards and operations on them, tying into the techniques used by the MiniGames project.
    - Show useful examples of how bitboards can represent game state and winning positions.
    - Consider interactive demonstrations using Tic-Tac-Toe or Connect Four positions.
    - API endpoint: **limited usefulness**. Basic conversion and bitwise operations could have stateless endpoints, but the visual bitboard/game-state exploration is primarily a UI feature.

20. **Diff Tool**
    - Compare two text inputs and display a clear unified or side-by-side diff.
    - Highlight additions, removals, and changed sections.
    - Support useful options such as whitespace sensitivity and line-ending handling.
    - Provide copyable/exportable diff output where practical.
    - Expose text diff generation through a stateless API endpoint.
    - The UI should use the API endpoint for the actual diff calculation.
    - Consider syntax-aware highlighting later, but keep the initial implementation language-agnostic.


21. **Poker Chip Allocation Calculator**
    - Calculate an allocation of a finite poker chip inventory across identical opening stacks and a configurable number of rebuy stacks.
    - Accept configurable chip denominations and quantities, player count, starting stack value, rebuy allowance per player, and maximum chips per stack.
    - Keep monetary values in integer minor units (for example, pence) to avoid floating-point currency errors.
    - Prioritise finding a good common opening stack, then allocate the remaining inventory to rebuys. Rebuy stacks may differ in composition and chip count as denominations become scarce; do not impose an artificial minimum quality or uniformity requirement on every rebuy.
    - Return structured results including the opening stack, individual rebuy allocations, remaining inventory, and useful scoring/diagnostic information.
    - Group identical rebuy combinations in the human-readable UI output while retaining the underlying individual allocations in the structured result.
    - Expose the calculation through a stateless API endpoint, with the request containing the complete chip inventory and tournament configuration.
    - Keep the optimiser in a shared, independently testable module under `src/tools/`. Both the website page and API route must import and call this shared logic directly; the page must not call its own API endpoint.
    - Test inventory conservation, stack-value correctness, chip-count limits, rebuy-count calculation (including fractional allowances), and cases where a complete allocation is impossible.

## Mini-Games Solver Tools

The Arcade plan is the source of truth for game rules, reusable game engines, solver algorithms, state models, and solver result semantics. This plan only defines how selected MiniGames capabilities are exposed as stateless website Tools.

Where a game already exists in the MiniGames package or Arcade, the corresponding Tool must reuse that package implementation rather than duplicate the algorithm in the website. The Tool API should accept serialisable game state/configuration, invoke the relevant package solver, and return serialisable structured results.

Potential solver Tools include:

- Wordle Solver
- Sudoku Solver
- Boggle Solver
- Minesweeper Solver
- Connect Four Solver
- Tic-Tac-Toe Solver
- 2048 Move Analyser / Solver, if the package exposes useful search functionality
- Lights Out Solver
- 15-Puzzle Solver
- Countdown Numbers / Letters analysis, if a useful standalone Tool surface emerges

Not every Arcade game requires a Tool. Add a solver Tool when the analysis is independently useful or makes a meaningful interactive developer/puzzle utility. Do not create a Tool merely to mirror every Arcade game.

For each solver Tool:

- Keep the API stateless: all required state and configuration must be supplied in the request.
- Return structured solver results rather than UI-specific strings.
- Use the MiniGames package as the source of truth for game rules and solving.
- Keep API route handlers thin: validate/normalise input, invoke the package, and serialise the result.
- Apply resource and execution limits appropriate to the solver.
- Use cancellation or bounded execution where the underlying solver supports it.
- Do not persist puzzles, game state, solver jobs, or user input.
- The UI should call the same API endpoint for API-backed solver operations rather than maintaining a second implementation.
- Link back to the relevant Arcade/game documentation where useful.

The exact endpoint names, request/response schemas, and UI presentation should be defined when each Tool is implemented. Avoid duplicating the detailed game-specific solver design here; refer to `docs/ARCADE_PLAN.md` and the MiniGames package as the implementation source of truth.

## API Design

- Give tools with meaningful server-side operations documented API endpoints under a consistent namespace, for example:
  - `/api/tools/image-converter`
  - `/api/tools/json`
  - `/api/tools/hash-encoding`
  - `/api/tools/wordle`
  - `/api/tools/sudoku`
  - `/api/tools/website-screenshotter`
  - `/api/tools/colour`
  - `/api/tools/regex`
  - `/api/tools/cron`
  - `/api/tools/url`
  - `/api/tools/http-request`
  - `/api/tools/markdown`
  - `/api/tools/image-metadata`
  - `/api/tools/hash-files`
  - `/api/tools/diff`
- Keep endpoints stateless: a request must contain all required input, and the response must contain the result.
- Do not create a database, server-side user accounts, persistent sessions, or job records for tools.
- Prefer JSON request/response bodies for text and structured tools.
- Use `multipart/form-data` or an appropriate binary request format for tools that accept files.
- Return appropriate HTTP status codes and structured error responses.
- Validate request bodies at the API boundary before invoking tool logic.
- Keep algorithms and transformations in shared tool modules. The website page and API route should both call these modules; do not make the page call its own API endpoint or duplicate the operation.
- Keep genuinely UI-only interaction, state, and animation in client components.
- Document request and response schemas, limits, and examples for every endpoint.
- Keep API behaviour deterministic where practical; explicitly document operations that depend on external state, such as website screenshots.
- Consider lightweight rate limiting or request limits for resource-intensive endpoints, particularly the Website Screenshotter and image-processing tools, without introducing persistent application state.

### Shared API Convention

- Put tool pages under `src/app/(pages)/tools/<tool>/` and tool API routes under `src/app/api/tools/<tool>/route.ts`.
- Keep shared tool UI in `src/components/pages/tools/` and reusable tool logic/schemas in `src/tools/`.
- Use `parseToolRequest` in `src/tools/api-server.ts` to require JSON, apply the endpoint's Zod schema, and return structured validation errors before running the operation. Pass `maxBytes` for endpoints with a bounded request size.
- Return successful results with `toolSuccess(data)` and failures with `toolError(code, message, status, details?)`.
- Success responses use `{ "success": true, "data": ... }`. Errors use `{ "success": false, "error": { "code": "...", "message": "...", "details": ... } }`; `details` is optional and intended for structured field errors, not submitted input.
- Use stable error codes such as `UNSUPPORTED_MEDIA_TYPE` (415), `PAYLOAD_TOO_LARGE` (413), `INVALID_JSON` (400), and `VALIDATION_ERROR` (400). Give tool-specific operational failures their own codes and appropriate status.
- Have both the page/client components and API route import the shared operation from `src/tools/`. Pages should call the shared logic directly rather than making HTTP requests to their own API endpoints. API routes remain thin adapters that validate/normalise requests, invoke the same shared logic, and serialise the result. Use `requestToolApi` only when a client genuinely needs to call a separate API service.
- Requests must contain all operation input; do not persist input, results, or jobs. Do not include tool input in URLs or logs.

## Page Structure

- Add a top-level `/tools` route and navigation entry.
- Show a concise page heading and a responsive grid of tool links.
- Give each tool its own route, for example:
  - `/tools/image-converter`
  - `/tools/json`
  - `/tools/hash-encoding`
  - `/tools/wordle`
  - `/tools/sudoku`
  - `/tools/website-screenshotter`
  - `/tools/colour`
  - `/tools/regex`
  - `/tools/cron`
  - `/tools/url`
  - `/tools/http-request`
  - `/tools/markdown`
  - `/tools/image-metadata`
  - `/tools/hash-files`
  - `/tools/pathfinding`
  - `/tools/sorting`
  - `/tools/cellular-automata`
  - `/tools/bitboard`
  - `/tools/diff`
- Keep tool state local to each page and make refresh behavior predictable.
- Add a shared tool shell for title, description, input area, output area, errors, reset, and copy/download actions.
- Where an API exists, include concise API documentation and example requests/responses on the relevant tool page.
- Use query parameters only when they improve sharing or reproducibility and do not expose sensitive input.
- Use `ToolPage` and `ToolSection` in `src/components/pages/tools/` for consistent page hierarchy and labelled semantic sections. Use `ToolActions` for reset, copy, and download controls where they fit the tool.

## Implementation Shape

- Use client components for interactive tool surfaces and animations.
- Keep algorithms and transformation logic in small, testable utility modules.
- Prefer established libraries for security-sensitive parsing/rendering and well-understood algorithms where appropriate, while implementing interesting algorithms ourselves when that is part of the portfolio value.
- Add shared controls for file selection, copy-to-clipboard, download, reset, validation messages, and loading states.
- Use stable dimensions for editors, grids, previews, and output areas so the layout does not jump.
- Keep API route handlers thin: validate input, call the relevant tool logic, and serialise the result.
- Keep the Website Screenshotter's browser automation isolated from ordinary request-handling code.
- Keep image processing and other resource-intensive work bounded by explicit limits.
- Do not introduce server storage or analytics for tool input.
- Avoid coupling the tools to the site's portfolio content so they remain reusable and independently testable.
- Keep interactive visualisations performant, potentially using Canvas, Web Workers, or other appropriate browser APIs where justified.

## Security and Privacy

- The website UI may use the API for tool operations; do not treat server-side execution as a privacy violation by itself.
- Never log submitted tool input or include it in URLs by default.
- API requests must not be written to persistent storage.
- Use established cryptographic APIs/libraries for cryptographic operations; never implement encryption primitives from scratch.
- Label hashes as one-way digests and encoding as reversible representation changes.
- Do not describe encryption or hashing as secure storage.
- Set sensible file-size, input-size, execution-time, and resource limits to avoid browser or server lockups.
- Review download filenames and generated content for unsafe or misleading extensions.
- Treat the Website Screenshotter as an SSRF-sensitive endpoint. Validate and resolve destinations safely, reject private/link-local/loopback/metadata addresses, and prevent redirects from escaping the allowed public destination policy.
- Set strict timeouts and resource limits for server-side browser work.
- Avoid retaining screenshots, uploaded files, remote page contents, or other submitted data after processing.
- Sanitize rendered Markdown/HTML and any other user-controlled content before rendering it as HTML.
- Do not build an unrestricted server-side HTTP proxy. The HTTP Request Builder is for construction and inspection, not arbitrary server-side request execution.

## Deliberately Excluded Initially

### YouTube URL to MP3/MP4

Do not include this in the first release. It would introduce copyright, platform-terms, hosting, bandwidth, and abuse concerns that do not fit the otherwise stateless utility page. Revisit only if there is a clearly compliant use case and an appropriate legal and operational model.

### JWT Inspector

Do not include this initially. It overlaps somewhat with the encoding/developer-tool functionality without providing enough additional value for the first collection.

## Delivery Phases

The implementation order is intentionally based primarily on increasing implementation difficulty. The aim is to ship several small, useful tools early and gradually introduce more demanding file-processing, networking, and algorithmic work.

### Phase 1: Foundation

- Add the `/tools` page and navigation entry.
- Create the shared tool shell and action controls.
- Establish route, component, utility-module, and API conventions.
- Establish a consistent API error and validation format.
- Establish the pattern of shared tool modules used directly by both pages and API routes.
- Establish responsive and accessibility patterns.
- The shared API contract and helper modules live in `src/tools/api.ts` and `src/tools/api-server.ts`; tool UI primitives live in `src/components/pages/tools/`.

### Phase 2: Very Easy Tools

1. **JSON Toolkit and Data Format Converter**
   - Build the shared JSON input/validation/formatting/conversion surface first.
   - Start with JSON formatting and validation, then add TypeScript, XML, YAML, CSV, and JSON Schema output.
2. **Hash and Encoding Toolkit**
3. **Markdown Previewer**
4. **Colour Palette and Contrast Tool**
5. **Regex Tester**
6. **Cron Expression Explainer**

These should establish the basic patterns for editors, structured output, validation, copy/download actions, and stateless API-backed operations.

### Phase 3: Easy-to-Medium Tools

7. **JSON to TypeScript functionality within the JSON Toolkit**
   - This is not a separate page or API.
   - Expand the JSON Toolkit's type inference and generation capabilities as part of the same implementation.
8. **Diff Tool**
9. **Image Metadata Inspector**
10. **File Hash and Duplicate Checker**
11. **URL Inspector**

### Phase 4: Medium Tools

12. **Image Converter and Manipulator**
   - Start with ordinary format conversion, resizing, and compression.
   - Add seam carving once the basic image-processing pipeline is stable.
13. **HTTP Request Builder**
   - Construction and inspection only; no unrestricted server-side request execution.

### Phase 5: Harder Server-Side Tool

14. **Website Screenshotter**
   - Add server-side browser automation.
   - Implement SSRF protections, timeouts, resource limits, and robust failure handling.

### Phase 6: Interactive Algorithmic Tools

15. **Sorting Algorithm Visualiser**
16. **Pathfinding Visualiser**
17. **Binary / Bitboard Visualiser**
18. **Cellular Automata**

These are deliberately ordered so the visualisation work grows from simple state transitions into more complex algorithms and simulation.

### Phase 7: Quality and Documentation

- Add unit tests for parsers, validators, algorithms, and transformation helpers.
- Add API tests covering valid requests, invalid input, size limits, and error responses.
- Add tests for the API/UI contract so the website does not accidentally diverge from the public API behaviour.
- Test keyboard navigation, focus management, error states, and reduced-transparency preferences.
- Test mobile layouts and large inputs/files.
- Test Website Screenshotter navigation, redirects, timeouts, inaccessible destinations, and resource limits.
- Test resource-intensive image operations, including seam carving, against pathological inputs.
- Add concise help text and examples where a tool's input format is not obvious.
- Add API documentation and example requests/responses for every API-backed tool.
- Add links from the tools page to the relevant source repositories where appropriate.

### MiniGames Work

The MiniGames architecture and Arcade implementation remain a separate later workstream. See `docs/ARCADE_PLAN.md` for the game implementation order and architecture. The standalone game solver Tools should be considered only after the corresponding reusable MiniGames engines exist.

## Acceptance Criteria

- Every tool has a direct route, reset action, useful empty state, validation errors, and a successful output state.
- Every server-suitable tool has a documented, stateless API endpoint exposing its core functionality.
- The website UI and API routes use the same shared tool logic; pages do not call their own API endpoints.
- Interactive visualisation tools clearly document their UI-focused nature and do not require artificial API endpoints.
- Interactive controls are keyboard accessible and have appropriate labels.
- API requests do not create persistent application state or store user input.
- No tool blocks the page or server with an unbounded computation or file operation.
- Resource-intensive API endpoints have sensible input, execution-time, and output limits.
- Website Screenshotter cannot be used to access private, local, link-local, or cloud metadata services.
- Markdown/HTML rendering does not permit arbitrary untrusted HTML execution.
- The HTTP Request Builder does not become an unrestricted server-side HTTP proxy.
- The page works on mobile and desktop without overlapping or unstable controls.
- TypeScript, lint, and automated tests pass before release.
