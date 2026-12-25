<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/hero.svg" />
  <source type="image/svg+xml" srcset="./assets/motion/hero-motion.svg" />
  <img src="./assets/animated/hero-motion.gif" alt="Ravi Ranjan Singh, software engineer in Ranchi working on AI systems and cloud applications" width="100%" />
</picture>

**Open to software engineering and applied AI roles** · [Email](mailto:raviranjansingh601520@gmail.com) · [LinkedIn](https://www.linkedin.com/in/ravi-ranjan-singh-0808ii/) · [Projects](#04--featured-projects) · [Source](https://github.com/Hellthefox808/Hellthefox808) · [4D preview guide](./motion-preview/README.md)

[![Profile checks](https://img.shields.io/github/actions/workflow/status/Hellthefox808/Hellthefox808/verify.yml?branch=main&label=profile%20checks&style=flat-square)](https://github.com/Hellthefox808/Hellthefox808/actions/workflows/verify.yml)

## 01 // About Me

<img src="./assets/motion/location.svg" alt="Location" width="28" align="absmiddle" /> I’m **Ravi Ranjan Singh** from Ranchi, India. I study Computer Science and Engineering at Sarala Birla University, specialising in Data Science and Cloud Computing (2023–2027).

As an NCC Under Officer, I help cadets get through their first drills. That experience shaped [NCC CRM](https://github.com/Hellthefox808/NCC-CRM-V1.0), where a cadet can apply and an officer can review the application in one place.

## 02 // Engineering Focus

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/expertise.svg" />
  <source type="image/svg+xml" srcset="./assets/motion/expertise-motion.svg" />
  <img src="./assets/animated/expertise-motion.gif" alt="React and TypeScript interfaces, APIs, applied AI and cloud delivery" width="100%" />
</picture>

I’m interested in what happens after someone presses **Submit**. Can they tell whether a report was saved? What happens if the connection drops midway? Can they try again safely?

## 03 // Technical Architecture

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/architecture.svg" />
  <source type="image/svg+xml" srcset="./assets/motion/architecture-motion.svg" />
  <img src="./assets/animated/architecture-motion.gif" alt="ShiVi-D records reports locally, queues them and retries delivery after reconnection" width="100%" />
</picture>

In [ShiVi-D’s sync code](https://github.com/Hellthefox808/ShiVi-D/blob/main/mobile/lib/core/sync/sync_repository.dart), I queue field reports on the device first so a dropped link delays delivery instead of losing the report—the trade-off is handling retries and eventual conflicts on reconnect. In [NCC CRM’s cache](https://github.com/Hellthefox808/NCC-CRM-V1.0/blob/main/backend/lib/cache.server.ts), I cap the in-memory layer at `MAX_MEMORY_ITEMS = 5000` to keep memory bounded even if evicted entries cost extra database reads.

## 04 // Featured Projects

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/projects.svg" />
  <source type="image/svg+xml" srcset="./assets/motion/projects-motion.svg" />
  <img src="./assets/animated/projects-motion.gif" alt="Selected work in cadet management, disaster response, education, transport and travel" width="100%" />
</picture>

- **[NCC CRM](https://github.com/Hellthefox808/NCC-CRM-V1.0)** — Review cadet applications, track approvals and take attendance. [Code](https://github.com/Hellthefox808/NCC-CRM-V1.0/blob/main/src/routes/api/v1/enrollments.ts)
- **[ShiVi-D](https://github.com/Hellthefox808/ShiVi-D)** — Offline disaster coordination: save incident reports locally and retry delivery when a connection returns. [Code](https://github.com/Hellthefox808/ShiVi-D/blob/main/mobile/lib/core/sync/sync_repository.dart)
- **[BhashaSetu AI](https://github.com/Hellthefox808/ShiVi-AI-Offline-First-Multilingual-Education-Platform)** — Prepare multilingual lessons with offline language packs. [Code](https://github.com/Hellthefox808/ShiVi-AI-Offline-First-Multilingual-Education-Platform/blob/main/services/web-backend/src/offline-packs/offline-packs.service.ts)
- **[NTEIS](https://github.com/Hellthefox808/National-transportation-environmental-intelligence-system)** — Estimate transport emissions with synthetic data in an academic prototype (no government deployment). [Code](https://github.com/Hellthefox808/National-transportation-environmental-intelligence-system/blob/main/nteis-app/backend/app/services/emission_engine.py)
- **[PravRaha (ShiVi-AI)](https://github.com/Hellthefox808/ShiVi-AI)** — B2B RevOps pipeline tool using sample sales data to flag stalled deals and examine velocity (separate from ShiVi-D). [Code](https://github.com/Hellthefox808/ShiVi-AI/blob/main/services/revops/src/index.ts)
- **[Travel Nest](https://github.com/Hellthefox808/Travel-v1.1.2-Buget)** — Calculate a stay’s total cost, including fees and taxes, before checkout. [Code](https://github.com/Hellthefox808/Travel-v1.1.2-Buget/blob/main/services/pricingService.js)
- **[AgriGuard](https://github.com/Hellthefox808/agri-tech-2..0)** — Trace harvest batches, grades and farm origins. [Code](https://github.com/Hellthefox808/agri-tech-2..0/blob/main/src/controllers/batchController.ts)
- **[Expense Tracker](https://github.com/Hellthefox808/Expense-tracker)** — Filter transactions and compare spending by category. [Code](https://github.com/Hellthefox808/Expense-tracker/blob/main/controllers/expenseController.js)

<details>
<summary>Testing notes for PravRaha (ShiVi-AI)</summary>

The [ShiVi-AI README](https://github.com/Hellthefox808/ShiVi-AI#readme) reports 471 passing Vitest tests across 167 suites on sample RevOps data. That project-reported figure is separate from the profile checks badge above, and ShiVi-AI (RevOps) is separate from ShiVi-D (offline disaster coordination).

</details>

## 05 // Professional Experience

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/storyline.svg" />
  <source type="image/svg+xml" srcset="./assets/motion/storyline-motion.svg" />
  <img src="./assets/animated/storyline-motion.gif" alt="NCC leadership, fibre networks at BSNL, computer science at SBU and engineering at PravRaha" width="100%" />
</picture>

- **PravRaha · AI Software Engineering Intern** — Worked on React interfaces, API integration and Python tools for cleaning sales data.
- **Cognifyz Technologies · Data Science Intern** — Explored datasets, mapped locations with Folium and built classification models.
- **BSNL · Fibre exchange visit** — Followed the path from an optical line terminal through the distribution network to a subscriber.

## 06 // Technology Stack

<img src="./assets/motion/stack.svg" alt="Stack" width="28" align="absmiddle" /> **Daily tools** · TypeScript, Python, SQL, React, Next.js, Node.js and FastAPI

**Data and infrastructure** · PostgreSQL, Prisma, Redis, SQLite, Docker, GitHub Actions and AWS

**AI and evaluation** · Retrieval-augmented generation, model tool calls, pandas and scikit-learn

## 07 // GitHub Analytics

<img src="./assets/motion/pulse.svg" alt="Pulse" width="28" align="absmiddle" /> [Public repositories](https://github.com/Hellthefox808?tab=repositories) · [Profile updates](https://github.com/Hellthefox808/Hellthefox808/commits/main/) · [Refresh workflow](https://github.com/Hellthefox808/Hellthefox808/actions/workflows/update-activity.yml)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/static/activity-graph.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/Hellthefox808/Hellthefox808/output/github-contribution-grid-snake.svg" />
  <img src="https://raw.githubusercontent.com/Hellthefox808/Hellthefox808/output/github-contribution-grid-snake-dark.svg" alt="GitHub activity visualisation" width="100%" />
</picture>

<details>
<summary>Public activity snapshots and recent events</summary>

<img src="./assets/static/github-stats.svg" width="49%" alt="Public GitHub repository and account totals" />
<img src="./assets/static/top-langs.svg" width="49%" alt="Repository counts by primary language" />

<!-- LATEST_ACTIVITY:START -->

| Date | Event | Repository | Details |
|---|---|---|---|
| `2026-12-18` | 🚀 `Push` | [NCC-CRM-V1.0](https://github.com/Hellthefox808/NCC-CRM-V1.0) | Pushed to `elite-hardening-e2e` |
| `2026-12-18` | ✨ `Create` | [NCC-CRM-V1.0](https://github.com/Hellthefox808/NCC-CRM-V1.0) | Created branch `elite-hardening-e2e` |
| `2026-12-18` | 🔀 `Pull Request` | [NCC-CRM-V1.0](https://github.com/Hellthefox808/NCC-CRM-V1.0) | Opened pull request |
| `2026-12-09` | 🚀 `Push` | [National-transportation-environmental-intelligence-system](https://github.com/Hellthefox808/National-transportation-environmental-intelligence-system) | Pushed to `fix/auth-audit-logging-v2` |
| `2026-12-09` | ⭐ `Star` | [National-transportation-environmental-intelligence-system](https://github.com/Hellthefox808/National-transportation-environmental-intelligence-system) | Starred repository |

<!-- LATEST_ACTIVITY:END -->

</details>

## 08 // Leadership & Community

<img src="./assets/motion/leadership.svg" alt="Leadership" width="28" align="absmiddle" /> **Under Officer · 19 Jharkhand Battalion NCC**. I previously served as Sergeant. I mentor junior cadets and coordinate training and parades.

Best Cadet and NCC scholarship (2019 school award) · Taekwondo black belt (1st Dan) · Team SHIVI@808, Build with Bharat 2.0 national semi-finalist at NIT Delhi

## 09 // Certifications & Learning

<img src="./assets/motion/learning.svg" alt="Learning" width="28" align="absmiddle" /> My coursework covers networking, security, Python, data science and AI governance.

[AWS AI governance](https://skillbuilder.aws/learn/YFACXFGBSJ/security-compliance-and-governance-for-ai-solutions/YZTVAG8P4Q) · [Cisco security](https://credly.com/earner/earned/badge/449774f0-93ea-4b16-a2b4-7def8965bd22) · [CCNA ITN](https://credly.com/earner/earned/badge/72bda6d6-2044-437a-9f59-71a69a7ad222) · [CCNA SRWE](https://credly.com/earner/earned/badge/0ab17f69-2594-436a-9256-8e373bc18964) · [CCNA ENSA](https://credly.com/earner/earned/badge/a86ffb68-e508-4396-9ece-8567b7051e44) · [Modern AI](https://credly.com/earner/earned/badge/0cac86b0-1333-413d-b688-edbce8e8031d) · [Data science](https://credly.com/earner/earned/badge/966f4bd3-2ef0-4ee9-805e-dd2468190239) · [Python](https://credly.com/earner/earned/badge/3c44cc14-ebd8-4188-9956-3ff0822bcea6)

## 10 // Currently Exploring

<img src="./assets/motion/research.svg" alt="Research" width="28" align="absmiddle" /> How can two devices reconcile conflicting reports after hours offline? How can a reviewer trace an AI recommendation back to the source that informed it?

## 11 // Collaboration

<img src="./assets/motion/collaboration.svg" alt="Collaboration" width="28" align="absmiddle" /> I’d love to work with teams building offline applications, tools for multilingual learning or AI systems that people can review. [Send me a project or role](mailto:raviranjansingh601520@gmail.com).

## 12 // Contact

[LinkedIn](https://www.linkedin.com/in/ravi-ranjan-singh-0808ii/) · [raviranjansingh601520@gmail.com](mailto:raviranjansingh601520@gmail.com) · [Interactive preview guide](./motion-preview/README.md) · [Profile index](./llms.txt)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/footer.svg" />
  <source type="image/svg+xml" srcset="./assets/motion/footer-motion.svg" />
  <img src="./assets/animated/footer-motion.gif" alt="Ravi Ranjan Singh — It’s all about to create." width="100%" />
</picture>
