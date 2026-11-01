/* eslint-env node */
module.exports = {
  root: true,
  env: { browser: true, node: true, es2022: true },
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
    ecmaFeatures: { jsx: true },
  },
  plugins: ['@typescript-eslint', 'react', 'react-hooks', 'import'],
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:react/recommended',
    'plugin:react-hooks/recommended',
    'plugin:import/recommended',
    'plugin:import/typescript',
  ],
  settings: {
    react: { version: '18.3' },
    'import/resolver': {
      typescript: { project: ['tsconfig.json', 'tsconfig.web.json'] },
      node: true,
    },
  },
  rules: {
    'react/react-in-jsx-scope': 'off',
    'react/prop-types': 'off',
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    '@typescript-eslint/consistent-type-imports': 'error',
    'import/order': [
      'error',
      {
        groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index'],
        'newlines-between': 'always',
        alphabetize: { order: 'asc' },
      },
    ],
    'no-restricted-syntax': [
      'error',
      {
        // 非锚定：既要抓 `'#fff'`，也要抓 Tailwind 任意值里的 `bg-[#ff0000]`、
        // `text-[#123456]`（锚定写法会漏掉后者，而后者正是最常见的绕过方式）。
        selector: 'Literal[value=/[#][0-9a-fA-F]{3,8}/]',
        message: 'P1 §10.3 / UI v3：TSX/TS 里禁止裸 hex，改用 styles/classes.ts 常量',
      },
      {
        selector: 'Literal[value=/rgba?\\(/]',
        message: 'UI v3：TSX/TS 里禁止裸 rgb/rgba，改用 styles/classes.ts 常量',
      },
    ],
  },
  overrides: [
    // CRITICAL: core/ must not depend on react/electron/dom
    {
      files: ['src/core/**/*.ts'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            paths: [
              { name: 'react', message: 'core/ must not import react (layer violation)' },
              { name: 'react-dom', message: 'core/ must not import react-dom (layer violation)' },
              { name: 'electron', message: 'core/ must not import electron (layer violation)' },
              { name: '@electron/*', message: 'core/ must not import electron (layer violation)' },
            ],
          },
        ],
      },
    },
    // shared/ same restriction
    {
      files: ['src/shared/**/*.ts'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            paths: [
              { name: 'react', message: 'shared/ must not import react' },
              { name: 'react-dom', message: 'shared/ must not import react-dom' },
              { name: 'electron', message: 'shared/ must not import electron' },
            ],
          },
        ],
      },
    },
    // renderer/ may not import electron directly (must go through preload)
    {
      files: ['src/renderer/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            paths: [
              {
                name: 'electron',
                message: 'renderer/ must not import electron directly (use preload bridge)',
              },
              // v1.16.0 — path-alias form of the same rule. Even
              // type-only imports across the layer boundary were
              // smuggling past the package-name check; ESLint's
              // `no-restricted-imports` only catches string matches,
              // and `@main/script/types` looked benign because the
              // string 'electron' isn't in the import. The architectural
              // invariant is "renderer reaches main only via preload" —
              // the alias is just a Vite resolution of that same
              // boundary. Migration target: types live in
              // `@shared/script/types` (renderer-allowed) so this rule
              // never fires for legitimate needs.
              {
                name: '@main',
                message:
                  'renderer/ must not import @main/* directly (use preload bridge for runtime, @shared/* for types)',
              },
            ],
          },
        ],
      },
    },
    // UI v3：裸色值门禁的例外源——常量表本身就是色值定义处：
    //   - 裸 hex：chromeDeep #1a1d23、surfaceMenu #1c2128；
    //   - rgba()：shadow.lg / modalPanel 的 shadow-[...rgba(...)] 任意值
    //     （rgb(a) 规则是非锚定的，必然命中）。
    // Logo.tsx 例外原因不同：内联 SVG 必须直接写 fill hex，没有类名可用。
    {
      files: ['src/renderer/styles/classes.ts', 'src/renderer/components/Logo.tsx'],
      rules: { 'no-restricted-syntax': 'off' },
    },
    // 测试文件按定义要断言具体色值（tokens.test.ts 校验 token 取值、
    // Logo.test.tsx 校验 SVG fill、hex-to-tokens.test.ts 校验 codemod 输出），
    // 门禁只约束生产代码。
    {
      files: ['**/__tests__/**/*.{ts,tsx}', '**/*.test.{ts,tsx}', '**/*.spec.{ts,tsx}'],
      rules: { 'no-restricted-syntax': 'off' },
    },
  ],
  ignorePatterns: ['dist/', 'node_modules/', 'coverage/', 'playwright-report/', 'vendor/'],
};
