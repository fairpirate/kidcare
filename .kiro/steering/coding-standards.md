# KidsCare AI — Coding Standards

## Language and types

- All source is TypeScript. No `.js` files in `src/`.
- The authoritative domain model lives in `src/types/domain.ts`. Add new domain types there; do not define them inline in service or component files.
- Prefer strict types. Avoid `any`; use `unknown` with a type guard when the shape is genuinely unknown.
- Use `type` for object shapes and unions. Use `interface` only when extension via `extends` is the intent.
- Do not use non-null assertions (`!`) when you can use a guard or early return instead.

## Module and file conventions

- One class or one coherent group of related functions per file.
- Services are plain TypeScript classes. Export a singleton instance alongside the class: `export const fooService = new FooService();`. Components and the store import the singleton.
- Pages live in `src/pages/`, one file per route, named `<FeatureName>Page.tsx`.
- Shared UI components live in `src/components/`.
- Custom hooks live in `src/hooks/`, named `use<HookName>.ts`.

## React and Ionic

- Functional components with hooks only; no class components.
- Use Ionic components for all layout and UI chrome (`IonPage`, `IonHeader`, `IonContent`, `IonCard`, etc.). Do not introduce a second component library.
- Read from the Zustand store via selectors at the top of the component. Call store actions for all state mutations — do not call service methods directly from components.
- Keep JSX readable. Extract named sub-components or helpers when a render block exceeds ~60 lines.

## State management

- All runtime state belongs in `useAppStore`. Do not use `useState` for data that more than one component needs.
- Services do not import from the store. The store imports from services. This is a strict one-way dependency.
- Use `void` to call async store actions from event handlers when the return value is not needed: `void store.addCareEvent(...)`.

## Privacy rules — non-negotiable

These are product requirements, not style preferences. Do not change them without an explicit product decision.

1. **Private health journal entries never leave the device.** `HealthJournalEntry` has `localOnly: true`. The sync service skips any record where `payload.isPrivate === true`. Do not add code that syncs health journal data.
2. **Cloud AI is off by default.** `ConsentService` defaults `cloudAiFallback: false`. Every code path that uses cloud AI must call `consentService.hasConsent('cloudAiFallback')` before proceeding.
3. **Private journal prompts use `ONLY_ON_DEVICE`.** `HybridAIService.resolveEffectiveMode()` enforces this. Do not bypass it.
4. **Demo data never syncs.** `SyncService.enqueue()` returns early for paths starting with `families/demo-`. Do not add demo-family writes that bypass this check.
5. **External voice transcription requires consent.** Check `consentService.hasConsent('externalVoiceTranscription')` before activating Wispr Flow or other external transcription.

## AI and fallback honesty

- Every AI response must surface the `ExecutionSource` (`on_device`, `cloud`, `deterministic_local`, `unavailable`). Use the `AI_SOURCE_LABELS` map from `HybridAIControls` to show it in the UI.
- When AI is unavailable, run the deterministic local parser and label its output clearly. Never return a silent empty result.
- Do not invent quantities, timestamps, or medical claims in the deterministic parser.
- The hazard detection capability registry (`HAZARD_CAPABILITY_REGISTRY`) must stay honest: items with no COCO support stay `unsupported`. Do not promote categories to `supported` unless the COCO-80 model genuinely covers them.

## Error handling

- In async service methods, catch and re-throw or return a typed error result. Do not swallow errors silently.
- In components, catch errors from store actions with `try/catch` in the event handler and display them to the user.
- Use `AbortController` / `AbortSignal` for cancellable async operations (AI requests, photo analysis). The `useAIRequest` hook manages the abort lifecycle; use it for all AI-triggered actions in components.
- Cancelled requests return `{ source: 'unavailable', error: 'AI request cancelled.' }` — treat this as a user action, not an error state.

## Local storage

- Access local storage only through `LocalStorageService`. Do not call `window.localStorage` directly.
- Sensitive family data keys (`child_profiles`, `care_events`, `safety_incidents`, etc.) are in `SCOPED_KEYS` and are automatically scoped to `familyId`. Add new sensitive keys to that set.
- Storage keys use the prefix `kidscare_ai_v1_`. Do not change the prefix without a migration plan.

## Firestore security rules

- Maintain the role hierarchy: `owner` > `parent` > `authorized_caregiver` > `read_only_caregiver`.
- `careEvents` writes enforce `isPrivate == false` at the rule level. Do not remove this constraint.
- `auditEvents` are append-only (no update/delete). Keep it that way.
- Run `npm run test:rules` after any rules change.

## Testing

- Write tests for new service methods that have branching logic.
- Tests live in `src/__tests__/`. Use Vitest globals (`describe`, `it`, `expect`, `vi`).
- Mock Firebase SDK calls with `vi.mock`. Do not make real network calls in unit tests.
- Use `@testing-library/react` for component tests. Use `userEvent` over `fireEvent` for user interactions.
- Run the full check suite before merging: `npm run check` (typecheck + lint + test + build).

## Naming

- Component files and exported components: `PascalCase`.
- Service files and classes: `PascalCase`; singleton exports: `camelCase` (`fooService`).
- Types and interfaces: `PascalCase`.
- Constants: `SCREAMING_SNAKE_CASE` for module-level constants; `camelCase` for local variables.
- Event handler props: `on<Event>` (e.g. `onSuddenNoise`, `onError`).

## Console output

ESLint is configured to warn on `console.log`. Use `console.warn` for recoverable issues and `console.error` for unexpected failures. Remove debug `console.log` calls before committing.

## Imports

- Use `import type` for type-only imports.
- Group imports: external packages first, then internal (`../`, `./`). Keep groups separated by a blank line.
- Do not import from `dist/` or `node_modules/` directly.
