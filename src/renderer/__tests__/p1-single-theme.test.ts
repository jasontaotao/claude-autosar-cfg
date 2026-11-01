import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('..', import.meta.url)); // src/renderer/

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

describe('P1 单主题 guard（spec §3.4 / §9.1）', () => {
  // 最终审查发现的「空集假绿」：这两个用例都是 `for (const f of files) expect(...)`，
  // 集合为空时零次迭代、照样绿。`walk` 若因路径错误返回空数组，门禁就形同虚设。
  // 先断言遍历真的拿到了文件（阈值取当前规模的保守下限，不是精确计数 ——
  // 精确计数会让每加一个文件就要改测试）。
  it('src/renderer 全部 .css 无 .dark 选择器', () => {
    // Task 20：tokens.css 已删除，剩余 .css 全量参与检查（无需排除项）。
    const css = walk(root).filter((f) => f.endsWith('.css'));
    expect(css.length).toBeGreaterThanOrEqual(2);
    for (const f of css) expect(readFileSync(f, 'utf8'), f).not.toMatch(/\.dark[\s{.,:[>#]/);
  });
  it('src/renderer 全部 .tsx/.ts/.html 无 dark: 变体', () => {
    const src = walk(root).filter((f) => /\.(tsx?|html)$/.test(f));
    expect(src.length).toBeGreaterThanOrEqual(100);
    for (const f of src) expect(readFileSync(f, 'utf8'), f).not.toMatch(/\bdark:[a-z]/i);
  });
});
