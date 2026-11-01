// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { useArxmlStore } from '../../store/useArxmlStore.js';
import { Breadcrumb } from '../Breadcrumb.js';

afterEach(() => {
  cleanup();
});
beforeEach(() => {
  useArxmlStore.setState({ activeDocumentPath: null, selectedPath: null });
});

describe('Breadcrumb', () => {
  it('renders placeholder when nothing is selected', () => {
    render(<Breadcrumb />);
    expect(screen.getByTestId('breadcrumb')).toHaveTextContent('未选择');
  });

  it('renders document and path segments', () => {
    useArxmlStore.setState({
      activeDocumentPath: '/tmp/Opened.arxml',
      selectedPath: '/EAS/EcuC/EcuCGeneral',
    });
    render(<Breadcrumb />);
    expect(screen.getByTestId('breadcrumb')).toHaveTextContent('Opened.arxml');
    expect(screen.getByTestId('breadcrumb')).toHaveTextContent('EcuCGeneral');
  });
});
