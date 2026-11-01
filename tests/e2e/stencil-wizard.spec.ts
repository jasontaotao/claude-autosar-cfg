// @ts-check
// v1.8.0 / K Stencil Wizard — Task 11 E2E (Playwright).
//
// Scope: drive the load-bearing user journey from spec §8.5 through the
// actual Electron renderer launched in Playwright Chromium:
//
//   1. Happy path — enable `experimental.stencilWizard` via the mocked
//      `window.autosarApi.getFeatureFlags` reply (AppHeader reads this
//      flag to gate the menu entry). Hover the File menu to open the
//      dropdown, click the "New from Stencil" entry, verify the wizard
//      modal mounts with the family picker / mode toggle / gate toggle.
//      Pick family=Com, leave mode=free (default), leave gate=off
//      (default), click Generate, verify the modal closes and the IPC
//      bridge was called with the expected payload.
//
//   2. Reopen-as-template — seed `useArxmlStore` with one
//      `templatePaths`-marked document and verify the FileListTab
//      renders the "Template" badge for that row. This is the
//      user-visible half of Task 10 (`addDocument(..., { template: true })`),
//      driven through the store seed rather than the File → Open
//      dialog (which would require mocking the OS file picker — flaky
//      and explicitly out-of-scope per the task brief).
//
//   3. Cmd-K palette trigger — dispatch a `stencil:open` CustomEvent on
//      `window` and verify the wizard modal opens. AppHeader owns the
//      listener (`useEffect` in `AppHeader.tsx:143-149`); the event is
//      a stable cross-surface entry point for the keyboard palette and
//      any future trigger.
//
// Mocking strategy mirrors `import-flow.spec.ts` / `script-panel.spec.ts`
// — `addInitScript` overrides `window.autosarApi.{getFeatureFlags,
// stencilGenerate, getAppVersion, openArxmlMulti, parseArxml}` before
// the renderer boots. The renderer reaches the dev server fine, but
// `window.autosarApi` is undefined by default (Vite dev server, not
// Electron main); the mock runs in the page's main world on every
// navigation including the initial `page.goto('/')`.
//
// Deliberately OUT of scope (per Task 11 brief):
//   - Real native save dialog (Task 12 polish). The wizard currently
//     toasts the suggested filename and closes (StencilWizard.tsx:77-78);
//     no on-disk file is written. We assert the IPC contract is wired
//     correctly via the mocked `stencilGenerate` instead.
//   - Gate logic (Task 8). The brief says "gate = false" — we leave
//     the checkbox untouched and never hit the validator path.
//   - With-BSWMD mode (Task 9). The brief says family = Com with
//     defaults; we leave the mode radio on `free` (default) and never
//     exercise the `applyPatchSteps` path.
//   - Sub-sprint B Tasks 8-10 wiring details — covered by unit tests.

import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/** Vite dev-server path to the renderer arxml store. Vite resolves
 * `./store/useArxmlStore` (used in App.tsx) to this URL. */
const STORE_MODULE_PATH = '/store/useArxmlStore.ts';

/**
 * Canned StencilResponse for family=Com. Mirrors the real
 * `src/main/stencil/schemas/com.ts` shape: one AR-PACKAGE named "Com",
 * one ECUC-MODULE-CONFIGURATION-VALUES module, one ComConfig
 * container. We use a deliberately tiny doc so the file content is
 * easy to scan and assert against.
 */
const CANNED_COM_XML = `<?xml version="1.0" encoding="UTF-8"?>
<AUTOSAR xmlns="http://autosar.org/schema/r4.0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <AR-PACKAGES>
    <AR-PACKAGE>
      <SHORT-NAME>Com</SHORT-NAME>
      <ELEMENTS>
        <ECUC-MODULE-CONFIGURATION-VALUES>
          <SHORT-NAME>Com</SHORT-NAME>
          <CONTAINERS>
            <ECUC-CONTAINER-VALUE>
              <SHORT-NAME>ComConfig</SHORT-NAME>
              <PARAMETER-VALUES>
                <ECUC-NUMERICAL-PARAM-VALUE>
                  <DEFINITION-REF DEST="ECUC-BOOLEAN-DEF">/Com/ComConfig/ComConfigurationClass</DEFINITION-REF>
                  <VALUE>PRE_COMPILE</VALUE>
                </ECUC-NUMERICAL-PARAM-VALUE>
              </PARAMETER-VALUES>
            </ECUC-CONTAINER-VALUE>
          </CONTAINERS>
        </ECUC-MODULE-CONFIGURATION-VALUES>
      </ELEMENTS>
    </AR-PACKAGE>
  </AR-PACKAGES>
</AUTOSAR>
`;

/** Mock arxml-store seed used by Test 2 (reopen-as-template). */
const TEMPLATE_DOC_PATH = '/tmp/e2e-stencil/Com.arxml';

/**
 * Install the `window.autosarApi` mock before the page's scripts run.
 * The mock covers every method AppHeader / StencilWizard call during
 * the wizard flow:
 *   - `getFeatureFlags` returns `stencilWizard: true` so the menu
 *     entry renders and the wizard can be triggered.
 *   - `stencilGenerate` returns the canned Com XML so the modal
 *     closes with success; `stencilSave` answers with the "saved"
 *     branch (Task 12 added the native-save leg after generate).
 *   - `getAppVersion` returns a placeholder (AppHeader paints the
 *     version in the toolbar on mount; without a value the header
 *     shows "…" which is fine for the assertion but nicer with a
 *     real value).
 *   - `openArxmlMulti` + `parseArxml` are stubbed but unused by the
 *     happy-path test — Test 2 exercises the template-badge path
 *     through a store seed instead of the OS picker.
 */
async function installApiMock(page: Page): Promise<void> {
  await page.addInitScript(
    ({ xml, templatePath }: { xml: string; templatePath: string }) => {
      const api = {
        getAppVersion: async (): Promise<string> => '1.8.0-e2e',
        getFeatureFlags: async (): Promise<unknown> => ({
          experimental: {
            onboarding: false,
            streaming: false,
            indexedDb: false,
            headlessCli: false,
            swsValidator: false,
            keyboardFirst: false,
            stencilWizard: true,
          },
        }),
        stencilGenerate: async (req: unknown): Promise<unknown> => {
          // Echo the request family so the test can assert the IPC
          // payload was correctly forwarded by the preload bridge.
          const family = (req as { family?: string }).family ?? 'com';
          return {
            ok: true,
            xml,
            suggestedFilename: `${family.charAt(0).toUpperCase()}${family.slice(1)}.arxml`,
          };
        },
        // Task 12 起生成成功后还会走 `stencilSave`（原生保存对话框 +
        // 写盘）；mock 缺这个方法会让 wizard 走进 catch 分支、不关闭。
        // 这里回一个「已保存」分支（取消也合法，但会少一条成功 toast）。
        stencilSave: async (): Promise<unknown> => ({
          ok: true,
          value: { canceled: false, path: templatePath },
        }),
        openArxmlMulti: async (): Promise<unknown> => ({
          kind: 'opened',
          results: [{ path: templatePath, content: xml }],
        }),
        parseArxml: async ({ path }: { path: string; content: string }): Promise<unknown> => {
          if (path !== templatePath) {
            return { ok: false, error: { kind: 'parse-failed', path, message: 'not found' } };
          }
          return {
            ok: true,
            value: {
              path: templatePath,
              version: '4.6',
              packages: [
                {
                  shortName: 'Com',
                  path: '/Com',
                  elements: [
                    {
                      kind: 'module',
                      tagName: 'ECUC-MODULE-CONFIGURATION-VALUES',
                      shortName: 'Com',
                      params: {},
                      children: [],
                      references: [],
                    },
                  ],
                },
              ],
            },
          };
        },
      };
      (globalThis as unknown as { autosarApi: unknown }).autosarApi = api;
    },
    { xml: CANNED_COM_XML, templatePath: TEMPLATE_DOC_PATH },
  );
}

/**
 * Pre-warm the Vite transform pipeline. The dev server transforms
 * modules on demand; the first dynamic import from `page.evaluate`
 * races the transform and fails with "Failed to fetch dynamically
 * imported module". Issuing a fetch first lets Vite cache the
 * transformed module before we try to import it.
 */
async function warmupStoreModule(page: Page): Promise<void> {
  // UI v3 Task 19：vite.renderer.config.ts 的 root 是 src/renderer，
  // 所以 dev server 上的正确 URL 是 `/store/...`；`/src/renderer/store/...`
  // 是 404（Task 1+2 遗留）。
  await page.request.get(STORE_MODULE_PATH);
}

/**
 * Reset the arxml store to a known baseline. The shared Zustand
 * singleton persists across tests within the same Vite dev session,
 * so each test must scrub the slice it touches.
 */
async function resetStore(page: Page): Promise<void> {
  await page.evaluate(async (path: string) => {
    const mod = await import(/* @vite-ignore */ path);
    const { useArxmlStore } = mod;
    useArxmlStore.setState({
      documents: [],
      documentPaths: [],
      activeDocumentPath: null,
      doc: null,
      filePath: null,
      selectedPath: null,
      dirtyPaths: new Set<string>(),
      error: null,
      validationErrors: [],
      lastValidatedAt: null,
      project: null,
      projectPath: null,
      locale: 'en',
      leftTab: 'files',
      bswmdSchemas: [],
      bswmdPaths: [],
      viewMode: 'single',
      importSession: null,
      lastCommitSnapshot: null,
      newProjectDialogOpen: false,
      confirmDialogOpen: false,
      bswmdPicker: { open: false, parentPath: null, kind: null },
      pendingDelete: null,
      templatePaths: new Set<string>(),
      toast: null,
    });
  }, STORE_MODULE_PATH);
}

/** Wait for the AppHeader to mount. */
async function waitForHeader(page: Page): Promise<void> {
  await expect(page.getByTestId('app-header')).toBeVisible({ timeout: 5_000 });
}

/**
 * Open the File menu and click the Stencil Wizard entry. UI v3 起菜单栏
 * 是点击展开（WAI-ARIA menubar）：点「文件」触发器 → 点 `btn-stencil-new`。
 */
async function openStencilWizard(page: Page): Promise<void> {
  // UI v3 Task 8 R-12：legacy 的 `menu-project-trigger` 容器不复存在，
  // 入口改到菜单栏「文件」菜单里 —— 先点触发器，再点菜单项。
  const trigger = page.getByTestId('btn-menu-toggle');
  await expect(trigger).toBeVisible();
  await trigger.click();
  const stencilBtn = page.getByTestId('btn-stencil-new');
  await expect(stencilBtn).toBeVisible({ timeout: 5_000 });
  await stencilBtn.click();
  // Wizard mounts via `createPortal` into `document.body`.
  await expect(page.getByTestId('stencil-overlay')).toBeVisible({ timeout: 5_000 });
}

test.describe('v1.8.0 K — Stencil Wizard (E2E)', () => {
  test('happy path: enable flag → menu → wizard → Com/Generate → IPC payload correct', async ({
    page,
  }) => {
    await installApiMock(page);
    await page.goto('/');
    await waitForHeader(page);
    await warmupStoreModule(page);
    await resetStore(page);

    // Track every call into the mocked `stencilGenerate` so we can
    // assert the preload bridge forwarded the right payload after the
    // user clicks Generate.
    await page.evaluate(() => {
      const w = globalThis as unknown as { __stencilCalls: unknown[] };
      w.__stencilCalls = [];
      const api = (
        globalThis as unknown as {
          autosarApi: { stencilGenerate: (req: unknown) => Promise<unknown> };
        }
      ).autosarApi;
      const original = api.stencilGenerate;
      api.stencilGenerate = async (req: unknown): Promise<unknown> => {
        w.__stencilCalls.push(req);
        return original(req);
      };
    });

    // 1. Open the File menu and trigger the Stencil Wizard.
    await openStencilWizard(page);

    // 2. The wizard body shows the family picker, mode toggle, and
    //    gate toggle (testids defined in FamilyPicker / ModeToggle /
    //    GateToggle). Default family=Com, mode=free, gate=off.
    await expect(page.getByTestId('stencil-title')).toBeVisible();
    const familyPicker = page.getByTestId('stencil-family');
    await expect(familyPicker).toBeVisible();
    await expect(familyPicker).toHaveValue('com');
    await expect(page.getByTestId('stencil-mode-free')).toBeChecked();
    await expect(page.getByTestId('stencil-gate')).not.toBeChecked();

    // 2b. 壳层几何（UI v3 补漏回归）。
    //     原缺陷：向导是 `createPortal` 到 `document.body` 的裸 div，且
    //     `stencil-overlay` 这个类名全仓从未有 CSS 定义 —— 它作为**文档流块**
    //     追加在 100vh 的 `#root` 之后，打开向导就把工作区往下推、整页出滚动条。
    //     jsdom 不计算布局，所以单测永远看不到这一层，只能在这里量。
    await expect(page.getByTestId('stencil-overlay')).toHaveCSS('position', 'fixed');
    const noPageScroll = await page.evaluate(() => ({
      docOverflow: document.documentElement.scrollHeight - document.documentElement.clientHeight,
      bodyOverflow: document.body.scrollHeight - document.body.clientHeight,
    }));
    expect(noPageScroll.docOverflow).toBeLessThanOrEqual(0);
    expect(noPageScroll.bodyOverflow).toBeLessThanOrEqual(0);

    // 2c. 对话框真的居中且有白底（不是透明浮层）。
    const dialogBox = await page.getByRole('dialog').boundingBox();
    expect(dialogBox).not.toBeNull();
    const viewport = page.viewportSize();
    expect(viewport).not.toBeNull();
    const leftGap = dialogBox!.x;
    const rightGap = viewport!.width - (dialogBox!.x + dialogBox!.width);
    // 左右留白必须**都非零**才证明「居中」—— 旧代码下 dialog 是宽度 100% 的
    // 普通 block，`x=0` 且 `width=viewport.width`，两侧留白都是 0，
    // 只断言「左右相等」会被 0==0 蒙混过去。
    expect(leftGap).toBeGreaterThan(0);
    expect(rightGap).toBeGreaterThan(0);
    expect(Math.abs(leftGap - rightGap)).toBeLessThanOrEqual(8);
    // 面板宽度有上限（modalPanelNarrow 的 max-w-[520px]）。
    // 不能写成 `width < viewport.width - 16` —— 遮罩自带 p-4，满宽面板
    // 也是 vw-32，那样写抓不到「缺 max-w」。直接钉上限值。
    expect(dialogBox!.width).toBeLessThanOrEqual(520 + 2); // +2 容边框
    await expect(page.getByRole('dialog')).toHaveCSS('background-color', 'rgb(255, 255, 255)');

    // 3. The brief specifies "pick family = Com (default)" — we leave
    //    the picker at its default value and click Generate.
    const generateBtn = page.getByTestId('stencil-generate');
    await expect(generateBtn).toBeEnabled();
    await generateBtn.click();

    // 4. Wizard closes on success (StencilWizard.tsx:78 — `onClose()`
    //    after the ok branch). Overlay unmounts.
    await expect(page.getByTestId('stencil-overlay')).not.toBeVisible({
      timeout: 5_000,
    });

    // 5. The IPC bridge was invoked exactly once with the expected
    //    payload — family=com, mode=free, gate=false. We do not
    //    assert against the optional `projectPath` (the wizard omits
    //    it when no project is open).
    const calls = await page.evaluate(
      () => (globalThis as unknown as { __stencilCalls: unknown[] }).__stencilCalls,
    );
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ family: 'com', mode: 'free', gate: false });
  });

  test('reopen-as-template: a doc seeded via addDocument({template:true}) shows the Template badge', async ({
    page,
  }) => {
    await installApiMock(page);
    await page.goto('/');
    await waitForHeader(page);
    await warmupStoreModule(page);
    await resetStore(page);

    // Seed via the same module URL App.tsx resolves（vite root =
    // src/renderer → `/store/useArxmlStore.ts`）。直接 import 这个裸 URL
    // 与 React 树拿到同一个 ESM 实例，subscription 才能收到 addDocument。
    // 不再依赖 HMR 的 `?t=` 查询串 —— fresh page load 时它不存在，
    // 这正是 UI v3 Task 19 修掉的 flaky 来源。
    await page.evaluate(
      async ({ templatePath, storePath }: { templatePath: string; storePath: string }) => {
        const mod = await import(/* @vite-ignore */ storePath);
        const store = (
          mod as unknown as {
            useArxmlStore: {
              getState: () => {
                addDocument: (doc: unknown, path: string, opts: unknown) => void;
              };
            };
          }
        ).useArxmlStore;
        const doc = {
          path: templatePath,
          version: '4.6',
          packages: [
            {
              shortName: 'Com',
              path: '/Com',
              elements: [
                {
                  kind: 'module',
                  tagName: 'ECUC-MODULE-CONFIGURATION-VALUES',
                  shortName: 'Com',
                  params: {},
                  children: [],
                  references: [],
                },
              ],
            },
          ],
        };
        store.getState().addDocument(doc, templatePath, { template: true });
      },
      { templatePath: TEMPLATE_DOC_PATH, storePath: STORE_MODULE_PATH },
    );

    const row = page.getByTestId(`file-list-tab-arxml-${TEMPLATE_DOC_PATH}`);
    await expect(row).toBeVisible({ timeout: 5_000 });
    const badge = page.getByTestId(`file-list-tab-arxml-badge-template-${TEMPLATE_DOC_PATH}`);
    await expect(badge).toBeVisible();
  });

  test('Cmd-K palette trigger: stencil:open event opens the wizard', async ({ page }) => {
    await installApiMock(page);
    await page.goto('/');
    await waitForHeader(page);
    await warmupStoreModule(page);
    await resetStore(page);

    // The palette dispatches a CustomEvent on `window`. AppHeader
    // listens via useEffect (AppHeader.tsx:143-149) and flips
    // `stencilOpen`, which mounts the wizard modal.
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('stencil:open'));
    });

    await expect(page.getByTestId('stencil-overlay')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('stencil-family')).toHaveValue('com');
    await expect(page.getByTestId('stencil-mode-free')).toBeChecked();

    // Cancel closes the wizard cleanly (Esc on the overlay also works
    // — covered by StencilWizard unit tests, not asserted here).
    await page.getByTestId('stencil-cancel').click();
    await expect(page.getByTestId('stencil-overlay')).not.toBeVisible({
      timeout: 5_000,
    });
  });
});
