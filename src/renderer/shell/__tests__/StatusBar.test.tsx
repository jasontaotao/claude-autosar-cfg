// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { useArxmlStore } from '../../store/useArxmlStore.js';
import { StatusBar } from '../StatusBar.js';

afterEach(() => { cleanup(); });
beforeEach(() => {
  useArxmlStore.setState({ documentPaths: [], activeDocumentPath: null, selectedPath: null, locale: 'zh-CN' });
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
});
