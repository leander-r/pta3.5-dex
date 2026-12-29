import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import MoveCategoryIcon from '../MoveCategoryIcon.jsx';

describe('MoveCategoryIcon', () => {
    it('falls back to the first letter when it stands alone and cannot load', () => {
        render(<MoveCategoryIcon category="Physical" label />);
        fireEvent.error(screen.getByAltText('Physical'));
        expect(screen.getByTitle('Physical')).toHaveTextContent('P');
    });

    it('is hidden from screen readers next to its text, and disappears when broken', () => {
        const { container } = render(<MoveCategoryIcon category="Status" />);
        const img = container.querySelector('img');
        expect(img).toHaveAttribute('alt', '');
        fireEvent.error(img);
        expect(container).toBeEmptyDOMElement();
    });

    it('shows nothing for a missing or unknown category', () => {
        const { container } = render(<><MoveCategoryIcon /><MoveCategoryIcon category="Other" /></>);
        expect(container).toBeEmptyDOMElement();
    });
});
