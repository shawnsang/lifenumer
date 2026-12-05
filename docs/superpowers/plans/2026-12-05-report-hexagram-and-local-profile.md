# 报告页卦序与本地画像改进 Implementation Plan

> **For agentic workers:** Use `superpowers:subagent-driven-development` task-by-task. In this execution, the user explicitly chose the existing `main` workspace; do not create or switch to a worktree. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 统一组合数的上下卦、默认折叠报告推演过程，并在模型配置不完整或画像生成失败时提供本地性格与兴趣倾向画像。

**Architecture:** 卦序只调整组合数到既有六十四卦矩阵的映射，报告调用处将上卦、下卦按新约定传给六爻函数；生命数字和先天体、后天用的五行关系保持原样。报告页用原生 `details`/`summary` 折叠推演步骤。本地画像由纯 TypeScript 生成器消费现有取象、卦象与体用关系，输出 `ProfileView` 已支持的 Markdown；报告页仅在完整模型配置可用时启动流，并始终把当前展示的画像文本交给追问面板。

**Tech Stack:** Tauri 2、React 19、TypeScript strict、Vitest、Testing Library；不引入前端运行时依赖。

**Spec:** `docs/superpowers/specs/2026-12-05-report-hexagram-and-local-profile-design.md`

## File Map

- `src/core/hexagrams.ts` and `src/core/bagua.ts`: combination-to-hexagram orientation and bottom-up yao API documentation.
- `src/ui/pages/Report.tsx` and `src/ui/theme/theme.css`: report labels, collapsed derivation disclosure, local/model portrait selection and config gate.
- `src/core/local-profile-content.ts` and `src/core/local-profile.ts`: independent, typed tendency copy and pure Markdown generator.
- `src/__tests__/hexagrams.test.ts`, `bagua.test.ts`, `report-render.test.tsx`, `report-profile-flow.test.tsx`, and new `local-profile.test.ts`: regression and flow coverage.
- `CLAUDE.md`, the current and earlier design docs, and the two historical phase plans: synchronize the current convention while clearly preserving old implementation transcripts.

## Global Constraints

- 生命数字计算公式、先天数/后天数的计算及组合数字符串本身不变。
- 新卦序约定：组合数首位（先天数）为上卦，末位（后天数）为下卦。
- SVG 六爻自下而上绘制：下卦爻在前、上卦爻在后；`hexagramYao(upper, lower)` 的参数按新约定解释，返回下卦爻后接上卦爻。
- 先天仍为体、后天仍为用；五行生克定义不随上下卦改变。
- 取象继续分类保存在 `src/core/xiang/`；不把原始取象数据表直接渲染到界面。
- 本地画像用倾向性措辞，不作诊断、保证或命定判断；本地画像可作为追问上下文。
- 测算结果、模型画像与追问历史不持久化；不新增前端运行时依赖，不写死平台代码，不使用 TypeScript `any`。
- 已有模型流部分输出后失败时保留模型文本，同时显示错误与重试；无模型文本时显示本地画像，同时保留错误与重试。

## Review Focus

- 未知 `virtue.value`：使用固定的中性 fallback，不抛错、不输出 `undefined`（Task 3 单测）。
- API key 缺失、`baseUrl` 为空白、`model` 为空白：都直接显示本地画像且不发模型请求（Task 3 流程测试）。
- 配置读取拒绝或失败：不产生未处理拒绝、不启动请求，并落到本地画像（Task 3 流程测试）。
- 模型零内容失败、部分内容失败、空成功响应：分别显示本地画像、保留部分模型文本、或用本地画像填补空答复，并保留适用的错误/重试状态（Task 3 流程测试）。
- 本地 fallback 追问：追问消息携带当前可见的准确本地画像文本；历史仅留内存（Task 3 流程测试）。

## Execution in the current main workspace

- User explicitly authorized implementation in the existing `main` workspace. Do not create a worktree, switch branches, reset, stash, or overwrite the user's pre-existing design/spec edits.
- The design/spec modification and this untracked plan predate implementation. Preserve them; keep the SDD ledger under `.superpowers/sdd/2026-12-05-report-hexagram-and-local-profile/` as ignored workflow state.
- Implement Tasks 1–3 sequentially; dispatch one worker, then one read-only task reviewer before the next task. For review packages, capture the exact before/after `git diff` for that task (including untracked deliverables as needed) in the plan's ignored SDD workspace; do not rely on commit-range scripts or `HEAD~1` because this execution is not creating task commits.
- Workers must not commit or push. The user authorized code changes in place but did not request commits or pushes. Preserve the current branch and all existing user changes.
- Before Task 1, build one macOS DMG from the current unchanged production code as the user most recently requested; record the actual artifact path and build result in the ignored SDD ledger. This is a baseline package, not a feature implementation.
- After that baseline build, implement Tasks 1–3 sequentially with a read-only review after each task. Do not build additional DMGs between tasks or at the end unless the user explicitly requests another package. After Task 3, run the final verification and whole-scope review below.

---

### Task 1: 修正组合数卦序与六爻、报告文案

**Files:**
- Modify: `src/core/hexagrams.ts`
- Modify: `src/core/bagua.ts`
- Modify: `src/ui/pages/Report.tsx`
- Test: `src/__tests__/hexagrams.test.ts`
- Test: `src/__tests__/bagua.test.ts`
- Test: `src/__tests__/report-render.test.tsx`
- Modify: `CLAUDE.md`
- Modify: `docs/superpowers/specs/2026-12-04-life-number-app-design.md`
- Modify after implementation acceptance: `docs/superpowers/specs/2026-12-05-report-hexagram-and-local-profile-design.md` (update its status only)
- Modify: `docs/superpowers/plans/2026-12-04-life-number-phase1-core-ui.md` (prepend supersession notice only)
- Modify: `docs/superpowers/plans/2026-12-04-life-number-phase2-llm-deepread.md` (prepend supersession notice only)

**Interfaces:**
- Consumes: `getHexagram(upper, lower)` continues to look up the existing `${upper}${lower}` matrix key; `GUA[n].yao` remains a three-line tuple ordered bottom-to-top.
- Produces: `getHexagramByCombined(combined)` treats `combined[0]` as `upper` and `combined[1]` as `lower`; `hexagramYao(upper, lower)` retains its signature and returns lower-trigram lines followed by upper-trigram lines.

- [ ] **Step 1: Update the regression tests first.** In `src/__tests__/hexagrams.test.ts`, replace every old-orientation assertion in `describe('getHexagramByCombined')`. Verify `51 → upper 5/lower 1/风天小畜`, `15 → upper 1/lower 5/天风姤`, and `63 → upper 6/lower 3/水火既济`. Update the existing `54` case to `upper 5/lower 4/风雷益`; update the `18`/`81` pair to `18 → 天地否` and `81 → 地天泰`. Update the all-64 loop to assert `upper === innate`, `lower === acquired`, and `name === MATRIX[innate][acquired - 1]`. In `src/__tests__/bagua.test.ts`, assert `hexagramYao(5, 1)` is `['yang', 'yang', 'yang', 'yin', 'yang', 'yang']`; revise its 64-case loop to treat the first argument as upper and second as lower while retaining bottom-up line order. In `src/__tests__/report-render.test.tsx`, add a report case for 1990-09-09 (sum 37, combination `51`) and assert the name, caption `上巽下乾`, and derivation text use the new order. Change the existing 1990-05-15 expectation from `火水未济` to `水火既济`, caption from `上离下坎` to `上坎下离`, and final derivation line accordingly. For 1999-09-29, whose combination remains `83`, update the expected combined hexagram from `火地晋` to `地火明夷`, caption to `上坤下离`, and derivation line accordingly.
- [ ] **Step 2: Run the focused tests and confirm the regression tests fail against the old implementation.** Run `npm test -- src/__tests__/hexagrams.test.ts src/__tests__/bagua.test.ts src/__tests__/report-render.test.tsx`. The failures should be limited to new-orientation expectations; the 64-entry matrix and unrelated life-number/五行 assertions must remain unchanged.
- [ ] **Step 3: Change only the orientation interpretation and its callers.** In `getHexagramByCombined`, call `getHexagram(Number(combined[0]), Number(combined[1]))` and update its JSDoc. Keep `DATA`, the matrix keys, validation and life-number calculation unchanged. Update `hexagramYao` documentation to `upper = 先天数`, `lower = 后天数`; keep returning `getGua(lower).yao` then `getGua(upper).yao`. In `Report.tsx`, pass `hexagramYao(result.innate, result.acquired)` for the displayed hexagram and animation, and change both caption and derivation text to `上{innateGua.name}下{acquiredGua.name}`. Do not swap `relationOf(innateXiang.element.value, acquiredXiang.element.value)` or the displayed left/right trigram cards.

Expected call/result shape:

```ts
// combined = "51": first digit is upper/innate, second digit is lower/acquired.
return getHexagram(Number(combined[0]), Number(combined[1]))

// SVG order is bottom-to-top: lower trigram first, then upper.
return [...getGua(lower).yao, ...getGua(upper).yao]
```

Expected full combinations for historical report fixtures after this change: `1990-05-15 → 63 → 水火既济`; `1990-09-09 → 51 → 风天小畜`; `1999-09-29 → 83 → 地火明夷`.
- [ ] **Step 4: Synchronize normative documentation without rewriting completed history.** Update `CLAUDE.md` to state that the first/innate digit is the upper trigram and the second/acquired digit is the lower trigram. In the 2026-12-04 design spec, mark section 5.3's old convention as superseded by `docs/superpowers/specs/2026-12-05-report-hexagram-and-local-profile-design.md`, update its normative example and matrix interpretation, and leave unrelated decisions intact. The phase 1 and phase 2 plans contain unchecked task steps and are still active documents: add a dated supersession notice at the beginning of each, pointing to the new design as current authority; preserve their original task transcripts and acceptance results verbatim. Do not change unrelated plan history.
- [ ] **Step 5: Run focused tests and documentation checks.** Re-run the three focused Vitest files. Search normative docs and active plans for old claims. The still-active phase 1/2 plan transcripts intentionally preserve their original global constraints and historical test examples; confirm each begins with a clear dated supersession notice naming the new design as the current authority. Run `git diff --check`.

### Task 2: 默认折叠推演过程

**Files:**
- Modify: `src/ui/pages/Report.tsx`
- Modify: `src/ui/theme/theme.css` (style the native summary control consistently in all three themes)
- Test: `src/__tests__/report-render.test.tsx`

**Interfaces:**
- Consumes: the existing five ordered `.steps` list and its text; no derivation calculation or copy changes.
- Produces: a native `<details>` element with a `<summary>` named `推演过程`; it has no `open` attribute initially and contains the existing `<ol className="steps">`.

- [ ] **Step 1: Add an accessibility-oriented component test.** Assert that the `推演过程` summary exists, its owning `details.open` is `false` on initial render, and the five list items are inside that details element. Click the summary and assert `details.open` becomes `true` and all five existing derivation lines remain available. Keep the existing assertions for life number, hexagram, and 五行 outside this fold.
- [ ] **Step 2: Run the report render test to verify the new default-fold assertion fails.** Run `npm test -- src/__tests__/report-render.test.tsx`. The failure should show that the current heading/list are not inside a collapsed native disclosure element.
- [ ] **Step 3: Wrap the existing title and list in native disclosure markup.** Replace the separate heading and ordered list with:

```tsx
<details className="derivation">
  <summary className="section-title">推演过程</summary>
  <ol className="steps">
    {/* preserve the existing five <li> elements and their calculations verbatim */}
  </ol>
</details>
```

Do not set `open`. In `src/ui/theme/theme.css`, style `.derivation > summary` with `cursor: pointer`, a minimum 44px hit area, and spacing that preserves the current section rhythm; use existing theme variables so all three themes keep readable text and focus indication. Keep the five `<li>` contents and calculations unchanged.
- [ ] **Step 4: Run report rendering tests and build.** Run `npm test -- src/__tests__/report-render.test.tsx` and `npm run build`. Confirm the native summary remains operable and the result/report content outside the details is unaffected.

### Task 3: 本地画像生成与模型状态回退

**Files:**
- Create: `src/core/local-profile-content.ts`
- Create: `src/core/local-profile.ts`
- Modify: `src/ui/pages/Report.tsx`
- Test: `src/__tests__/local-profile.test.ts`
- Test: `src/__tests__/report-profile-flow.test.tsx`
- Test: `src/__tests__/report-render.test.tsx`

**Interfaces:**
- Consumes: `GuaXiang.virtue.value` as a raw string plus `Hexagram.name`, `Hexagram.modern`, and `WuxingRelation.meaning`.
- Produces: `LocalProfileVirtue = '健' | '悦' | '丽' | '动' | '入' | '陷' | '止' | '顺'`; `LOCAL_PROFILE_CONTENT: Readonly<Record<LocalProfileVirtue, LocalProfileCopy>>` as an exhaustive authored map; `LOCAL_PROFILE_FALLBACK: LocalProfileCopy`; and `buildLocalProfile(input: LocalProfileInput): string`, returning the three named Markdown sections. A typed lookup accepts a raw `string` and returns the matching copy only for a known key, otherwise the fallback. The UI displays this Markdown through `ProfileView`.


- [ ] **Step 1: Specify pure-generator tests before implementation.** Create `src/__tests__/local-profile.test.ts`. For all 8×8 innate/acquired virtue combinations, assert three non-empty ordered sections and deterministic output. Assert personality copy comes from the innate virtue, interests copy from the acquired virtue, and synthesis includes the supplied hexagram's name/modern image and relation meaning. Assert neither raw xiang objects nor source-table quotes are serialized. For `virtue.value = '未知'`, assert the output includes the exact neutral fallback sentences defined in Step 3, is non-empty, and contains no `undefined`.
- [ ] **Step 2: Run the new generator test and confirm it fails because the generator/data module do not exist.** Run `npm test -- src/__tests__/local-profile.test.ts`.
- [ ] **Step 3: Add the typed content module and pure generator.** In `local-profile-content.ts`, define the exact eight-key `LocalProfileVirtue` union, `LocalProfileCopy` with readonly `personality` and `interests`, and the exhaustive `Readonly<Record<LocalProfileVirtue, LocalProfileCopy>>` map with the exact strings below. Define `LOCAL_PROFILE_FALLBACK` with the exact neutral sentences below. In `local-profile.ts`, add a helper whose parameter is `string` and which returns the exhaustive-map item when the string is one of its keys, otherwise the fallback; do not cast arbitrary strings to the union. Define `LocalProfileInput` with `innateXiang: GuaXiang`, `acquiredXiang: GuaXiang`, `hexagram: Hexagram`, and `relation: WuxingRelation`. Generate the three Markdown sections: innate copy for personality, acquired copy for interests/preferences, and existing hexagram name/modern text plus relation meaning for synthesis. Add the exact non-diagnostic note `以上内容仅供自我观察参考，不构成诊断或确定判断。` Do not add a guarantee, prediction, diagnosis or deterministic claim; do not add or modify any `src/core/xiang/` field; do not import UI code or perform I/O.

```ts
export type LocalProfileVirtue = '健' | '悦' | '丽' | '动' | '入' | '陷' | '止' | '顺'

export interface LocalProfileCopy {
  readonly personality: string
  readonly interests: string
}

export const LOCAL_PROFILE_CONTENT: Readonly<Record<LocalProfileVirtue, LocalProfileCopy>> = Object.freeze({
  健: {
    personality: '你可能比较愿意主动承担并推动事情；节奏过快时，给自己留一点协商和调整空间或许更舒服。',
    interests: '你可能更喜欢能亲自参与、逐步看到进展，或带有适度挑战的活动。',
  },
  悦: {
    personality: '你可能比较容易从交流与分享中获得动力；遇到不同意见时，也可以给自己的真实想法留位置。',
    interests: '你可能对轻松互动、分享体验或与人一起完成的活动更感兴趣。',
  },
  丽: {
    personality: '你可能重视观察与表达，也较在意呈现是否清晰；允许自己先完成再完善，也许会更轻松。',
    interests: '你可能喜欢审美、表达、整理信息或需要细致观察的活动。',
  },
  动: {
    personality: '你可能倾向先尝试、再边做边调整；开始前稍作规划，也许能让行动更有节奏。',
    interests: '你可能对变化较多、能动手尝试或需要及时回应的活动感兴趣。',
  },
  入: {
    personality: '你可能善于观察环境并逐步适应；需要决定方向时，把优先顺序列清楚或许更省力。',
    interests: '你可能喜欢深入了解、持续学习、反复打磨或观察细节的活动。',
  },
  陷: {
    personality: '面对复杂情形时，你可能倾向先观察、评估再行动；如果顾虑变多，也可以尝试把问题拆小。',
    interests: '你可能会被探索、解题、安静专注或需要耐心的活动吸引。',
  },
  止: {
    personality: '你可能较重视边界与节奏，擅长在合适时停下来；也可以留意别把暂缓变成一直搁置。',
    interests: '你可能喜欢安静、专注、分阶段完成或需要稳定节奏的活动。',
  },
  顺: {
    personality: '你可能愿意配合环境、支持他人并稳步推进；照顾自己的需求也同样重要。',
    interests: '你可能偏好协作、整理、照料或能逐步积累成果的活动。',
  },
})

export const LOCAL_PROFILE_FALLBACK: LocalProfileCopy = {
  personality: '每个人都有不同的性格节奏；你可以结合自身经历，看看哪些描述对自己有参考价值。',
  interests: '兴趣会随经历变化；不妨从让自己感到好奇或投入的事情开始探索。',
}
```

- [ ] **Step 4: Run the pure-generator test and inspect output boundaries.** Run `npm test -- src/__tests__/local-profile.test.ts`. Confirm all eight virtues are covered, the unknown-value fallback is used, and the generated Markdown contains no serialized `GuaXiang`/source metadata.
- [ ] **Step 5: Add report-flow tests for configuration gates and model outcomes.** Extend `report-profile-flow.test.tsx` mocks to provide `getSettings`, `hasApiKey`, and `streamChat`; each `getSettings` mock returns `Promise<AppSettings>`, and every test explicitly configures the mocks. Cover each missing prerequisite independently (missing key, blank/whitespace `baseUrl`, blank/whitespace `model`) while other prerequisites are present; each case must render the local profile and make zero initial `streamChat` calls. Cover settings/key lookup rejection, which must not start a model request and must settle on local fallback. Cover all-present configuration starting one request, successful model text taking precedence, an error before any chunk showing local text plus the error and retry button, a failure after a partial chunk retaining the partial model text without replacing it with local copy, an empty successful response rendering local text, and clicking retry issuing another model stream request. Also open the follow-up panel on a local-fallback case, submit a question, and assert the outgoing follow-up message includes the exact local profile text.
- [ ] **Step 6: Run the report-flow test before implementation and confirm the new gates/fallback assertions fail.** Run `npm test -- src/__tests__/report-profile-flow.test.tsx`.
- [ ] **Step 7: Gate model startup on complete configuration and render the right fallback.** In `Report.tsx`, check `hasApiKey()` and `getSettings()` together; only call `startStream` if the key exists and trimmed `baseUrl` and `model` are both non-empty. While checks are pending, show a neutral configuration-check status instead of a missing-key warning or premature local result. When any prerequisite is absent, skip the animation/model stream and render the local profile directly without a blocking settings prompt. If checking the key/settings throws, treat it as unavailable configuration, do not start a model request, and expose the local profile rather than an unhandled rejection. With configuration present, keep the existing animation; only show the local profile as a failure fallback when `status === 'error'` and the trimmed model text is empty. Preserve any non-empty partial model output on failure; on successful completion render the model text, or the local profile if the completed response is empty. Do not replace the in-progress animation with the local profile merely because the first chunk has not arrived yet. Keep the existing error and retry UI. Since `useChatStream.start` clears the previous attempt's text, a retry with no new chunk naturally displays the local profile after the retry fails while retaining its error state, and a retry with partial output displays that output. Pass the exact currently visible profile string to `FollowUpPanel`. Keep the model configuration check inside the existing effect lifecycle guard and preserve the `startedRef` protection against duplicate StrictMode requests.
- [ ] **Step 8: Update report-render assertions and local-profile screen boundary.** Replace the old “missing API key directs to settings” expectation with local-profile/no-request assertions. The current all-xiang coverage checker runs on the entire report DOM; change it to inspect the report outside `.profile` for raw table values. In `.profile`, assert the generated text has no source citation labels, quote-table blocks, or serialized xiang object/table, but do not forbid individual virtue words that the local-profile rules intentionally use. Add the neutral checking-state test so it verifies there is no premature “缺少配置” message while settings/key lookup is unresolved. Confirm the report remains usable and the follow-up entry remains available on local fallback.
- [ ] **Step 9: Run the focused flow and rendering tests.** Run `npm test -- src/__tests__/local-profile.test.ts src/__tests__/report-profile-flow.test.tsx src/__tests__/report-render.test.tsx`. Fix only regressions within this feature scope.

---

## Final Verification

After all three tasks are accepted:

- [ ] Run `npm test`.
- [ ] Run `npm run build` (includes TypeScript type checking and the Vite production build).
- [ ] Run `git diff --check`.
- [ ] Review the final diff for formula/体用 invariance, the exact `51`/`15`/`63` mapping, lower-before-upper SVG yao order, default-closed native disclosure, complete configuration gating, local fallback/retry behavior, follow-up context, lack of raw xiang-table rendering, and absence of added runtime dependencies.
- [ ] Do not create an additional package unless the user explicitly requests it; the requested current-code baseline macOS DMG is built before Task 1, before any production-code changes.
