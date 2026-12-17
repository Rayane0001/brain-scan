<div align="center">

<a href="https://vibe-coding-arena-2.brainscan.workers.dev"><img src="docs/readme/banner.webp" alt="Brain Scan: your company contradicts itself, and its AI repeats the wrong version. A 3D brain with five pink contradictions, one tagged 28 € ≠ 20 €." width="100%"></a>

**Brain Scan finds where your company's documents contradict each other, makes every AI refuse to answer there until a human picks the right value, then repairs the pages.**

[![Live demo](https://img.shields.io/badge/live_demo-brainscan.workers.dev-b9fa50?style=for-the-badge&labelColor=030f0c)](https://vibe-coding-arena-2.brainscan.workers.dev)
[![Pitch deck](https://img.shields.io/badge/pitch_deck-PDF-fc339b?style=for-the-badge&labelColor=030f0c)](docs/finale/brain-scan-finale.pdf)
[![Film](https://img.shields.io/badge/film-58_s-ffb245?style=for-the-badge&labelColor=030f0c)](app/static/film/brain-scan-en.mp4)

![SvelteKit](https://img.shields.io/badge/SvelteKit-FF3E00?style=flat-square&logo=svelte&logoColor=white)
![Svelte 5](https://img.shields.io/badge/Svelte_5_runes-FF3E00?style=flat-square&logo=svelte&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![three.js](https://img.shields.io/badge/three.js-000000?style=flat-square&logo=threedotjs&logoColor=white)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare_Workers-F38020?style=flat-square&logo=cloudflareworkers&logoColor=white)
![MCP](https://img.shields.io/badge/MCP_server-baa4f9?style=flat-square)
![Playwright](https://img.shields.io/badge/Playwright-2EAD33?style=flat-square&logo=playwright&logoColor=white)
[![License: MIT](https://img.shields.io/badge/license-MIT-b9fa50?style=flat-square&labelColor=030f0c)](LICENSE)

Built in **29 h 30** (Sat 5 Dec 09:30 → Sun 6 Dec 15:00 code freeze) by **Family Poulet** at [Vibe Coding Arena II](https://vca.euratechnologies.com) · EuraTechnologies, Lille · 5–6 Dec 2026 · arena *Company Brain*

</div>

> [!NOTE]
> **Archived.** A hackathon project, trimmed to the product shown in the demo. No longer maintained.

---

## The film

<div align="center">
<a href="app/static/film/brain-scan-en.mp4"><img src="docs/readme/film.gif" alt="The Brain Scan film: the policy says 28 €, the FAQ and the guide say 20 €, the AI repeats 20 € to three employees. Brain Scan lights up the contradictions in a 3D brain, a person picks 28 €, and every AI now answers 28 €." width="100%"></a>

<sub>The 58-second film that opens the landing page, sped up 1.5×. Click it for the full version with sound (<a href="app/static/film/brain-scan-en.mp4">English</a> · <a href="app/static/film/brain-scan.mp4">French</a>).</sub>
</div>

## The problem

<img src="docs/readme/air-canada.webp" alt="Slide: in 2024 Air Canada's chatbot said a bereavement fare could be claimed after the trip, within 90 days; the airline's own page said it does not apply after the trip. The tribunal made Air Canada pay 812.02 Canadian dollars." width="100%">

Companies plug AI assistants into their documents. When two pages disagree, the assistant picks one and says it with confidence. In 2024 a tribunal ruled that Air Canada was bound by what its chatbot said, even though the airline's own page said the opposite ([*Moffatt v. Air Canada*, 2024 BCCRT 149](https://www.canlii.org/en/bc/bccrt/doc/2024/2024bccrt149/2024bccrt149.html)).

Even English Wikipedia has this problem: at least 3.3% of its facts contradict another fact ([Semnani et al., EMNLP 2025](https://arxiv.org/abs/2509.23233)).

## How it works: see, decide, repair

**1 · See.** The contradictions light up pink in the brain. On those facts the assistant **refuses to answer** and shows both sides, with the exact quotes.

<img src="docs/readme/step-see.webp" alt="The 3D brain with pink nodes in conflict. Asked where to submit the project, the assistant answers 'I am not answering: 5 pages contradict each other' and shows the two values side by side, 'page d'équipe' and 'par mail', each with its highlighted quote." width="100%">

**2 · Decide.** A person picks the right value. Never the AI. Brain Scan then lists the pages to fix and the people who already got the wrong answer.

<img src="docs/readme/step-decide.webp" alt="A person keeps 'page d'équipe' and dismisses 'par mail'. The panel lists one page to correct, with the wrong sentence struck through, waiting for approval." width="100%">

**3 · Repair.** The page is corrected, the code checks that the old value is gone, and the assistant finally answers, with its source.

<img src="docs/readme/step-repair.webp" alt="Same question again: the assistant now answers 'page d'équipe', citing the rules, section 5.2 bis. The fact is marked settled, chosen by a person." width="100%">

**The AI suggests, the code checks, a person decides.** Every value on screen comes from the engine, never straight from a model. Every quote the AI pulls out is checked word for word against the page before it is shown.

## Real documents, real contradictions

<img src="docs/readme/gitlab.webp" alt="Brain Scan on GitLab's public handbook: one fact in conflict, the team-meal budget per person." width="100%">

Two real sets of documents ship with the demo:

- **This hackathon's own rules.** 26 public pages (rules, FAQ, prizes, kickoff slides): 3 contradictions. Where to submit the project? The rules say *the team page*, the FAQ says *by e-mail*.
- **GitLab's public handbook.** 16 sections: the same team meal has two caps per person, 100 USD on one page and 80 USD on another.

## Any AI gets the same refusal

<img src="docs/readme/connecter.webp" alt="The 'Connect an AI' page: pick what the AI can read, copy a curl call, or plug in an agent over MCP with one Claude Code command." width="100%">

Brain Scan sits between your documents and **every** AI you use, not only its own chatbot. A REST API and an MCP server give any assistant the same answer, or the same refusal:

```bash
curl "https://vibe-coding-arena-2.brainscan.workers.dev/api/v1/vues/tout/rechercher?corpus=vca&q=Où%20déposer%20le%20projet%20avant%20la%20clôture%20%3F"
```

```jsonc
{
  "fait": "F-vca-depot",
  "reponse": {
    "refus": "conflit",            // no answer until a person decides
    "enonces": [
      { "valeur": "page d'équipe", "citation": "l'équipe dépose son projet sur sa page d'équipe du site de l'événement" },
      { "valeur": "par mail",      "citation": "Chaque équipe dépose son projet par mail" }
      // …
    ]
  }
}
```

```bash
claude mcp add --transport http brain-scan "https://vibe-coding-arena-2.brainscan.workers.dev/mcp/tout?corpus=vca"
```

## Bring your own pages

<img src="docs/readme/paste.webp" alt="The 'Collez vos documents' page: drop PDF, Markdown or text files, or start from the real Air Canada case." width="100%">

Drop two PDFs, Markdown or text files (or start from the real Air Canada case): the AI pulls out the rules, the code checks each quote, and the pages that contradict each other light up. Nothing is stored on the server, and e-mail addresses are removed before anything is sent to the model.

## On a phone

<div align="center"><img src="docs/readme/mobile.webp" alt="Brain Scan on a phone: the landing page with the film, and the scan with 14 settled facts, 3 in conflict, 0 to repair." width="70%"></div>

Every page works on mobile and desktop, in English and French (one click apart), with the keyboard, and without WebGL (the brain falls back to a flat SVG).

## Under the hood

```mermaid
flowchart LR
  subgraph moteur["moteur/ · engine"]
    T[shared types] --- R[rules & conflict detection] --- S[search] --- D[(real document sets)]
  end
  subgraph cerveau["cerveau/ · brain"]
    B3[three.js 3D brain<br>bloom, shaders] --- BF[flat SVG fallback]
  end
  subgraph app["app/ · SvelteKit on Cloudflare Workers"]
    UI[scan, demo, paste pages] --- API[REST API /api/v1] --- MCP[MCP server /mcp]
    AI[LLM: route questions,<br>extract rules, reword fixes]
  end
  moteur --> cerveau --> app
  AI -. every quote checked .-> R
```

- **Three npm workspaces, dependencies one way:** `moteur` ← `cerveau` ← `app`. A test fails the build if an import goes the wrong way.
- **One state, one place:** the session (`app/src/lib/panneau/session.svelte.ts`). The brain and the side panel only read it and call its actions.
- **Render loop out of reactive state:** three.js objects live in `$state.raw` or plain variables so the brain keeps its frame rate.
- **Tests:** 55 unit and end-to-end files. The demo-path test runs the whole journey on mobile and desktop and fails on any console error; it ran on every pull request.

| Layer | Tools |
|---|---|
| App | SvelteKit, Svelte 5 runes, TypeScript, Zod |
| 3D | three.js (bloom, orbit controls, custom shaders) |
| Documents | pdf.js (reads dropped PDFs in the browser) |
| AI | NVIDIA API, `nemotron-3-ultra-550b-a55b`: routes free questions, extracts rules, rewords a corrected passage |
| Hosting | Cloudflare Workers, deployed by GitHub Actions on every merge to `main` |
| Tests | Vitest, Playwright |

## How we built it

The event's one rule: build the whole product with generative-AI tools, between the official start on Saturday 5 December at 09:30 and the code freeze on Sunday 6 December at 15:00 ([event FAQ](https://vca.euratechnologies.com/faq)). Three people, one workspace each.

| 310 | 3 | 29 h 30 | 0 |
|:-:|:-:|:-:|:-:|
| commits on `main` | people | to build it, start to code freeze | console errors allowed by the demo-path test |

- CI ran the types, the unit tests and the demo-path test on every pull request; each merge to `main` deployed itself.
- Every figure in the product and the pitch links to its source; [CREDITS.md](CREDITS.md) lists them all.

## Run it

```bash
npm ci && npx playwright install chromium
npm run dev            # the app, http://localhost:5173
npm run dev:cerveau    # the brain alone, on its test bench
npm test               # types, unit tests, demo-path e2e on mobile + desktop
```

The scan, the demo and the API run without any key. The AI features (free questions, pasted documents) need an `NVIDIA_API_KEY` in `app/.dev.vars`.

## The pitch

<a href="docs/finale/brain-scan-finale.pdf"><img src="docs/readme/deck.webp" alt="Six slides from the final pitch deck: 'Votre entreprise se contredit', the hackathon's own 3 contradictions, Voir / Trancher / Réparer, GitLab's 100 USD vs 80 USD, the competitors, and the pricing." width="100%"></a>

Final pitch deck, in French: [PDF](docs/finale/brain-scan-finale.pdf) · [PowerPoint](docs/finale/brain-scan-finale.pptx).

## Team · Family Poulet

| <a href="https://github.com/Rayane0001"><img src="https://github.com/Rayane0001.png" width="96" alt="Rayane"></a> | <a href="https://github.com/MiracOK"><img src="https://github.com/MiracOK.png" width="96" alt="Mirac"></a> | <a href="https://github.com/oussvm21x"><img src="https://github.com/oussvm21x.png" width="96" alt="Oussama"></a> |
| :-: | :-: | :-: |
| **Rayane Rousseau** | **Mirac Demirci** | **Oussama Khelifa** |

| Who | Did |
| :-- | :-- |
| **Rayane Rousseau** | The 3D brain and the visual identity, search and import of the real documents (GitLab handbook, the event's rules), the AI (fact extraction checked by code, the agent), the REST API and the MCP server, the see → decide → repair journey, the live `/pitch` deck, the paste page with Mirac. Integrated every pull request and set up CI and deployment |
| **Mirac Demirci** | The landing video and the page built around it, every page in English and French, the step-by-step demo guide, the "Connect an AI" page, the hosting, the pitch deck |
| **Oussama Khelifa** | Recall in the side panel: which answers already went out, who must be told, the correction drafts. Gave the pitch |
| Claude Code (Claude Max) | Pair programmer for Rayane and Mirac |
| Cursor | Pair programmer for Oussama |

The code is under the [MIT license](LICENSE). Fonts, libraries, document sets, the video and quoted figures keep their own licences, listed in [CREDITS.md](CREDITS.md).

---

<div align="center">

### Liked it, or found it useful?

A ⭐ helps other people find the project and means a lot to the three of us.

<a href="https://github.com/Rayane0001/brain-scan/stargazers"><img src="https://img.shields.io/github/stars/Rayane0001/brain-scan?style=for-the-badge&logo=github&label=Star%20Brain%20Scan&color=b9fa50&labelColor=030f0c" alt="Star Brain Scan on GitHub"></a>

</div>
