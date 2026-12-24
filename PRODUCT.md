# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Three audiences, weighted equally (confirmed by the owner):

- **Students with an assignment**: university and SMK students who must build a microcontroller project for a lecturer or teacher (often a final project or a robot car). They arrive with a list of required parts or a project idea and need a matching, working circuit and code quickly.
- **Self-taught beginners**: people who have never used a microcontroller and want to learn in order, from a first LED upward.
- **Recruiters**: people evaluating the owner's skills; the site is the owner's portfolio.

Most visitors read Indonesian. Many use phones as well as laptops.

## Product Purpose

Rangkai teaches microcontrollers (ESP32 DevKit V1, Arduino Uno R3, ATmega328P, Raspberry Pi 4) through ready-to-run projects. Each project has a circuit drawn on the real board, every power connection included, a parts list, code explained line by line in Indonesian, and an in-browser simulator. Success: a visitor finds a project that fits their need and gets it running, in the simulator or on real hardware.

## Positioning

- Boards are drawn to match the real hardware: pin order and silkscreen as on the physical board.
- Every circuit includes its power wiring, so it can be built for real, not only simulated.
- Code runs in the browser for all four boards (compiled for ESP32/Uno/ATmega, Python for Raspberry Pi), including two-board projects linked by Serial.
- Written in Indonesian for Indonesian students.
- Zero-cost: free to use, hosted on free infrastructure.

## Operating Context

Visitors come from coursework: a lecturer's or teacher's assignment, a lab session, a final project. The robot-car category (line follower, obstacle avoider, Bluetooth remote) reflects common university assignments. The live site is https://rangkai-sim.pages.dev, built with Astro and React and deployed on Cloudflare Pages.

## Capabilities and Constraints

- Pages: home, projects (grouped by module, filterable by board and module), learning path (seven stages), concept pages, simulator, About.
- 127 projects: 39 Pemula, 57 Menengah, 31 Mahir. Per board: ESP32 38, Uno 34, ATmega328P 28, Raspberry Pi 4 29 (two-board projects count for both boards).
- Learning path stages: LED & output, buttons & input, sensors, motors/servo/robot car, Bluetooth, IoT & notifications, modules & Mahir.
- The owner has said nothing on the current site must be kept as it is; every feature must remain.
- Undecided: the home page's primary action (owner delegated: "sesuaikan saja").

## Brand Commitments

- Name: Rangkai.
- The About page shows the owner's real name (Yudis Jalu Wicaksono) and CV contacts; no phone number appears anywhere on the site.
- Telegram examples use the placeholder TOKEN_BOT_ANDA, never a real token.

## Evidence on Hand

Real content only: the projects, circuits, sketches and concept pages in `src/content/`. There are no testimonials, user counts, reviews or press. Do not invent any.

## Product Principles

1. Accuracy first: what is drawn must be buildable on the real board.
2. Explain in plain Indonesian; never assume prior knowledge.
3. Get the visitor to a running circuit fast.
4. Show the work itself as proof (circuits, code, simulator), not claims.

## Accessibility & Inclusion

The existing site runs axe checks in its Playwright tests; keep WCAG AA contrast, keyboard access and visible focus. Respect reduced motion.
