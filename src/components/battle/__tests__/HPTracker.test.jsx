import React, { useState } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';

vi.mock('../../../contexts/index.js', () => ({ useHelp: () => ({ showHelp: () => {} }) }));
import HPTracker from '../HPTracker.jsx';
import CombatStagesPanel from '../CombatStagesPanel.jsx';

const Tracked = ({ start = 30 }) => {
    const [hp, setHp] = useState(start);
    const [subject, setSubject] = useState('a');
    return (
        <>
            <HPTracker label="HP" subject={subject} currentHP={hp} maxHP={30}
                onDamage={v => setHp(h => Math.max(0, h - v))}
                onHeal={v => setHp(h => Math.min(30, h + v))}
                onFull={() => setHp(30)} />
            <button onClick={() => { setSubject('b'); setHp(12); }}>switch</button>
        </>
    );
};
const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
const undo = () => screen.queryByRole('button', { name: 'Undo last HP change' });

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('HP undo', () => {
    it('restores the HP from before a hit that was clamped at 0', () => {
        render(<Tracked start={3} />);
        click('Deal 10 damage to HP');
        expect(screen.getByText('0 / 30')).toBeInTheDocument();
        fireEvent.click(undo());
        expect(screen.getByText('3 / 30')).toBeInTheDocument();
        expect(undo()).toBeNull();
    });

    it('restores the HP from before a full heal', () => {
        render(<Tracked start={7} />);
        click('Restore HP to full HP');
        fireEvent.click(undo());
        expect(screen.getByText('7 / 30')).toBeInTheDocument();
    });

    it('is not offered when nothing changed, after switching Pokémon, or after a while', () => {
        render(<Tracked />);
        click('Heal 5 HP for HP');
        expect(undo()).toBeNull();
        click('Deal 5 damage to HP');
        expect(undo()).toBeInTheDocument();
        act(() => { vi.advanceTimersByTime(8000); });
        expect(undo()).toBeNull();
        click('Deal 5 damage to HP');
        click('switch');
        expect(undo()).toBeNull();
    });
});

it('undoes a combat stage reset as a whole', () => {
    const Stages = () => {
        const [stages, setStages] = useState({ atk: 2, spd: -1 });
        return <CombatStagesPanel selectedPokemon={{ id: 1 }} combatStages={stages} getStatsWithMega={() => ({ spd: 10 })}
            updateCombatStage={() => {}} resetCombatStages={() => setStages({ atk: 0, spd: 0 })} restoreCombatStages={setStages} />;
    };
    render(<Stages />);
    expect(screen.getByTestId('stage-meter-atk').querySelectorAll('[data-lit]')).toHaveLength(2);
    expect(screen.getByTestId('stage-meter-spd').querySelectorAll('[data-lit]')).toHaveLength(1);
    fireEvent.click(screen.getByText('Reset All Stages'));
    expect(screen.getByTestId('stage-meter-atk').querySelectorAll('[data-lit]')).toHaveLength(0);
    expect(screen.queryByText('+2')).toBeNull();
    click('Undo last combat stage change');
    expect(screen.getAllByText('+2').length).toBeGreaterThan(0);
});
