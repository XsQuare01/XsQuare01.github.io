# 도판 캡션을 판 밖으로 — 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 도판의 캡션을 어두운 판 밖(판 아래 종이 위, 왼쪽 정렬)으로 옮기고, 코드 블록과 도판이 같은 모서리 · 테두리 · 여백을 쓰게 한다.

**Architecture:** 기존 세 플러그인(`rehypeFigureCaption` → `rehypeSvgSteps` → `rehypeSvgLabs`) 뒤에 `rehypeFigurePlate`를 더해, `figure.post-figure`의 `figcaption`을 뺀 자식 전부를 `div.post-figure-plate`로 감싼다. 판 스타일은 `figure`에서 판 상자로 옮긴다. 판 상자 기준으로 바뀌는 런타임 선택자 세 곳(단계 버튼 삽입, 단계 도식 확대, 실험 정적 그림)을 고친다.

**Tech Stack:** Astro 마크다운 rehype 플러그인(hast), `node:test`, CSS.

**Spec:** `docs/superpowers/specs/2026-12-08-figure-plate-caption-design.md`

## Global Constraints

- 판 상자 클래스: `post-figure-plate`. 플러그인 이름: `rehypeFigurePlate`, 파일 `src/plugins/rehype-figure-plate.mjs`.
- 플러그인은 맨 factory로 `rehypePlugins` 배열 **마지막**에 등록한다(`rehypeFigurePlate()`처럼 미리 호출하지 않는다).
- 값: 모서리 4px, 위아래 여백 1.8rem, 판 안 여백 `1rem 1.1rem`, 테두리 `1px solid var(--term-border)`(`--term-border: #23262e`), 판 안 그림 모서리 0.
- 캡션: 고정폭 0.72rem 유지, `text-align: left`, `color: var(--ink-soft)`, 판과의 간격 `margin-top: 0.6rem`.
- 새 테스트 파일은 `package.json`의 `test:js`에 경로를 손으로 더한다(글롭 아님).
- 커밋에 `Co-Authored-By` 트레일러를 넣지 않는다.

## Review Focus

- `figcaption`이 없는 `figure.post-figure` → 자식 전부가 판 상자에 들어가고 오류 없이 끝난다. (Task 1 테스트)
- 이미 판 상자가 있는 `figure`에 다시 돌림(플러그인이 두 번 등록되는 경우) → 판 상자가 겹치지 않는다. (Task 1 테스트)
- `post-figure`가 아닌 `figure`(콜아웃 raw HTML 등 다른 경로) → 손대지 않는다. (Task 1 테스트)
- 판 상자 안 단계 도식에서 버튼 안 SVG 아이콘이 확대 화면에 묶이지 않는다 → 선택자가 판 상자의 직접 자식 `svg`만 고른다. (Task 2, 빌드 산출물 검사 + 브라우저 확인)
- 빌드 캐시가 이전 렌더를 재사용해 dist가 옛 구조로 보임 → `.astro` 캐시를 지우고 다시 빌드해 산출물을 검사한다(설정 파일이 바뀌는 작업이라 캐시 삭제 대상, 실행 중인 dev 서버 없음 확인). (Task 2)

---

### Task 1: `rehypeFigurePlate` 플러그인

**Files:**
- Create: `src/plugins/rehype-figure-plate.mjs`
- Create: `src/plugins/rehype-figure-plate.test.mjs`
- Modify: `astro.config.mjs` (import 한 줄, `rehypePlugins` 배열 끝)
- Modify: `package.json` (`test:js`에 새 테스트 경로)

**Interfaces:**
- Produces: `export function rehypeFigurePlate(): (tree) => void` — hast 트리를 제자리에서 바꾼다. `export const PLATE_CLASS = 'post-figure-plate'`.

- [ ] **Step 1: 실패하는 테스트를 쓴다** — `rehype-figure-plate.test.mjs`

  - `wraps everything but the caption`: `figure.post-figure > (img, figcaption)` → `children.length === 2`, `children[0]`은 `div`이고 className `['post-figure-plate']`, 그 안이 `[img]`, `children[1].tagName === 'figcaption'`.
  - `keeps order of generated children`: `(svg 요소, figcaption)`과 `(img.lab-static, div.lab-live, figcaption)` → 판 상자 안 순서가 원래 순서와 같다.
  - `no caption`: `figure.post-figure > (img)` → `children = [div.post-figure-plate > img]`.
  - `ignores other figures`: className 없는 `figure` → 변경 없음(`deepEqual`로 원본 사본과 비교).
  - `idempotent`: 두 번 돌려도 판 상자는 하나, 그 안에 판 상자가 없다.
  - `nested`: `figure`가 `root > div > figure`처럼 깊이 있어도 찾는다.
  - `runs after the other plugins in the build`: `astro.config.mjs` 텍스트에서 `rehypePlugins: [ … ]`를 뽑아 마지막 식별자가 `rehypeFigurePlate`이고 괄호 호출(`rehypeFigurePlate(`)이 없다.
  - `end-to-end with steps and labs`: `rehypeSvgSteps({ publicDir: 'test/fixtures' })`를 `/ok-steps.svg` 트리에 돌린 뒤 `rehypeFigurePlate()` → 판 상자 안 첫 자식이 `svg`, 마지막 자식이 `figcaption`(판 밖).

- [ ] **Step 2: 실패를 확인한다** — `node --test src/plugins/rehype-figure-plate.test.mjs` → 모듈이 없어 FAIL.

- [ ] **Step 3: 플러그인을 쓴다** — 트리를 걸으며 `tagName === 'figure'`이고 className에 `post-figure`가 있는 노드에서, 자식을 `figcaption`과 나머지로 나눠 `[div.post-figure-plate(나머지), ...figcaption]`으로 바꾼다. 나머지가 이미 판 상자 하나뿐이면 그대로 둔다. 파일 머리 주석에 「반드시 마지막에 돈다 — 앞 두 플러그인이 `figure`의 직접 자식 `img`를 찾기 때문」을 적는다. `astro.config.mjs`에 import하고 배열 끝에 더한다. `test:js`에 경로를 더한다.

- [ ] **Step 4: 통과를 확인한다** — `npm run test:js` → 전부 pass, 새 테스트 8개 포함.

- [ ] **Step 5: 커밋** — `feat(figure): 도판 내용을 판 상자로 감싸는 플러그인을 더한다`

### Task 2: 판 상자 기준 스타일과 런타임 선택자

**Files:**
- Modify: `src/styles/global.css` (`:root`에 `--term-border`, `.prose pre`, `.post-figure`, 새 `.post-figure-plate`, `.prose img`의 판 안 모서리, `.prose figcaption`)
- Modify: `src/styles/svg-labs.css:2,40` (`.svg-lab.is-live > .lab-static` → `.svg-lab.is-live .post-figure-plate > .lab-static`)
- Modify: `src/layouts/PostLayout.astro:469` (`.svg-steps > svg` → `.svg-steps .post-figure-plate > svg`), `:602` (버튼을 판 상자 끝에 append, 판 상자가 없으면 지금처럼 `figcaption` 앞)

**Interfaces:**
- Consumes: Task 1의 `post-figure-plate` 구조 — `figure.post-figure > div.post-figure-plate(내용) + figcaption`.

- [ ] **Step 1: CSS를 바꾼다**
  - `.prose pre`: `border-radius: 4px; margin: 1.8rem 0; border: 1px solid var(--term-border);`
  - `.post-figure`: `margin: 1.8rem 0;`만 남긴다.
  - `.post-figure-plate`: `background: var(--term-bg); border: 1px solid var(--term-border); border-radius: 4px; padding: 1rem 1.1rem;`
  - `.post-figure-plate img { border-radius: 0; }`
  - `.prose figcaption`: `text-align: left; color: var(--ink-soft); margin-top: 0.6rem;` (글꼴 · 크기 · 줄간격 유지)
  - 도판 위 주석(단계 버튼 색 설명)의 「figure는 --term-bg 어두운 판이다」를 「판 상자는 …」으로 고친다.
- [ ] **Step 2: 런타임 선택자 세 곳을 바꾼다** — 위 Files 목록대로.
- [ ] **Step 3: 캐시 없이 빌드한다** — 실행 중인 dev 서버가 없는지 `netstat -ano | findstr :4321`로 확인 → `.astro` 삭제 → `npm run build` → 「본문 검사 통과」.
- [ ] **Step 4: 산출물 구조를 검사한다** — `dist/blog/**/index.html`의 모든 `figure.post-figure`에서 자식이 정확히 `[div.post-figure-plate, figcaption]`인지, 판 상자 밖에 다른 자식이 없는지 스크립트로 센다. 단계 도식(`convex-hull-2`)은 판 상자 안에 `svg`, 실험 글은 판 상자 안에 `img.lab-static`과 `div.lab-live`가 있는지 확인한다. 기대: 위반 0.
- [ ] **Step 5: 게이트를 돌린다** — `npm run test:js`, `python -m pytest .claude -q`, `python .claude/review_post.py --gate` → 모두 통과.
- [ ] **Step 6: 커밋** — `feat(figure): 캡션을 판 아래 종이 위로 옮기고 코드 블록과 판 모양을 맞춘다`
