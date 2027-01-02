import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import ToastContainer from '../ToastContainer.jsx';
import toast from '../../../utils/toast.js';
import { clampInput } from '../../../utils/clampInput.js';

beforeEach(() => { vi.useFakeTimers(); render(<ToastContainer />); });
afterEach(() => vi.useRealTimers());

const wait = (ms) => act(() => { vi.advanceTimersByTime(ms); });

describe('ToastContainer', () => {
    it('removes a toast after its duration', () => {
        act(() => toast.show('Saved', 'info', 3000));
        wait(2999);
        expect(screen.getByRole('status')).toBeInTheDocument();
        wait(1);
        expect(screen.queryByRole('status')).toBeNull();
    });

    it('waits while hovered, then finishes the time that was left', () => {
        act(() => toast.show('Gone', 'warning', 5000));
        wait(3000);
        fireEvent.mouseEnter(screen.getByRole('alert'));
        wait(60000);
        fireEvent.mouseLeave(screen.getByRole('alert'));
        wait(1900);
        expect(screen.getByRole('alert')).toBeInTheDocument();
        wait(200);
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('stays while its action has the focus, even after the pointer leaves', () => {
        act(() => toast.show('Released', 'warning', 5000, { label: 'Undo', onClick: () => {} }));
        const undo = screen.getByRole('button', { name: 'Undo' });
        fireEvent.mouseEnter(screen.getByRole('alert'));
        act(() => undo.focus());
        fireEvent.mouseLeave(screen.getByRole('alert'));
        wait(60000);
        expect(undo).toBeInTheDocument();
        act(() => undo.blur());
        wait(5100);
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('announces when an input was clamped, but not when it was left alone', () => {
        let value;
        act(() => { value = clampInput('7', 0, 15, 'NPC level'); });
        expect(value).toBe(7);
        expect(screen.queryByRole('status')).toBeNull();
        act(() => { value = clampInput('99', 0, 15, 'NPC level'); });
        expect(value).toBe(15);
        expect(screen.getByRole('status')).toHaveTextContent('NPC level must be between 0 and 15');
    });
});
