// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { useArxmlStore } from '../../store/useArxmlStore.js';
import { StatusBar } from '../StatusBar.js';

afterEach(() => {
  cleanup();
});
beforeEach(() => {
  useArxmlStore.setState({
    documentPaths: [],
    activeDocumentPath: null,
    selectedPath: null,
    locale: 'zh-CN',
    validationErrors: [],
    dirtyPaths: new Set(),
  });
});

describe('StatusBar', () => {
  it('renders status and path fields', () => {
    render(<StatusBar />);
    expect(screen.getByTestId('status-bar')).toBeInTheDocument();
    expect(screen.getByTestId('status-path')).toHaveTextContent('未打开文件');
  });

  it('shows the active document and selection', () => {
    useArxmlStore.setState({
      documentPaths: ['/tmp/A.arxml'],
      activeDocumentPath: '/tmp/A.arxml',
      selectedPath: '/EAS/EcuC',
    });
    render(<StatusBar />);
    expect(screen.getByTestId('status-path')).toHaveTextContent('/tmp/A.arxml');
    expect(screen.getByTestId('status-path')).toHaveTextContent('/EAS/EcuC');
  });

  it('renders English copy under locale=en (i18n key must be resolved, not echoed)', () => {
    useArxmlStore.setState({ locale: 'en' });
    render(<StatusBar />);
    const path = screen.getByTestId('status-path');
    expect(path).toHaveTextContent('No file open');
    expect(path).not.toHaveTextContent('status.noFile');
  });

  // Task 8 迁移：legacy AppHeader 右端的语言切换与版本号，拆组件后由
  // 状态栏承接（否则这两项彻底没有入口）。
  it('flips the store locale from the locale toggle', () => {
    useArxmlStore.setState({ locale: 'zh-CN' });
    render(<StatusBar />);
    fireEvent.click(screen.getByTestId('btn-locale-toggle'));
    expect(useArxmlStore.getState().locale).toBe('en');
  });

  it('renders the app version when the host provides one', () => {
    useArxmlStore.setState({ locale: 'en' });
    render(<StatusBar appVersion="0.9.5" />);
    expect(screen.getByTestId('app-version')).toHaveTextContent('v0.9.5');
  });

  it('omits the version label when the host does not provide one', () => {
    render(<StatusBar />);
    expect(screen.queryByTestId('app-version')).toBeNull();
  });

  // 最终审查阻塞项：原先硬编码 `{ n: 0 }`，无论多少错误都显示「校验 0」。
  // 这两个用例钉住「计数来自 store、脏标记按 dirtyPaths 亮灭」。
  it('renders the real validation error count instead of a hard-coded zero', () => {
    useArxmlStore.setState({
      locale: 'en',
      validationErrors: [
        { path: '/a', message: 'm1', kind: 'error' },
        { path: '/b', message: 'm2', kind: 'error' },
      ] as never,
    });
    render(<StatusBar />);
    expect(screen.getByTestId('status-problems')).toHaveTextContent('2');
  });

  it('shows the unsaved marker only while a document is dirty', () => {
    useArxmlStore.setState({ locale: 'en', dirtyPaths: new Set(['/tmp/A.arxml']) });
    render(<StatusBar />);
    expect(screen.getByTestId('status-dirty')).toBeInTheDocument();

    cleanup();
    useArxmlStore.setState({ locale: 'en', dirtyPaths: new Set() });
    render(<StatusBar />);
    expect(screen.queryByTestId('status-dirty')).toBeNull();
  });
});
