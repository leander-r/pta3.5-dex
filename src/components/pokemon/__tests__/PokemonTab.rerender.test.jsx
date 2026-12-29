// ============================================================
// PokemonTab re-render test
// ============================================================
// Editing one Pokemon must not re-render the other cards. That depends on
// memo(PokemonCard), stable per-card callbacks and memoized context values all
// working together, and nothing visible breaks when one of them regresses.

import React from 'react';
import { it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';

const renders = vi.hoisted(() => ({}));
vi.mock('../../../data/pokedexLoader.js', () => ({ loadPokedexFromGitHub: (set, setLoading) => setLoading(false) }));
vi.mock('../../../data/gameDataLoader.js', () => ({ gameDataLoadPromise: Promise.resolve(true) }));
vi.mock('../PokemonCardCollapsed.jsx', () => ({
    default: ({ pokemon, setEditing, onMoveDown }) => {
        renders[pokemon.name] = (renders[pokemon.name] || 0) + 1;
        return (
            <div data-testid="tile">
                <button onClick={() => setEditing(true)}>{`edit ${pokemon.name}`}</button>
                <button onClick={onMoveDown}>{`down ${pokemon.name}`}</button>
            </div>
        );
    },
}));

import AppProviders from '../../AppProviders.jsx';
import PokemonTab from '../PokemonTab.jsx';

const mon = (id, name) => ({ id, name, species: 'Pikachu', types: ['Electric'], nature: 'Hardy', baseStats: { hp: 30, atk: 5, def: 5, satk: 5, sdef: 5, spd: 5 }, moves: [] });

beforeEach(async () => {
    localStorage.setItem('pta35-save-data', JSON.stringify({
        app: 'pta3', version: 3, activeTrainerId: 1,
        trainers: [{ id: 1, name: 'Ash', level: 1, stats: { atk: 3, def: 3, satk: 3, sdef: 3, spd: 3 }, party: [mon(11, 'Aaa'), mon(12, 'Bbb'), mon(13, 'Ccc')], reserve: [] }],
    }));
    render(<AppProviders><PokemonTab /></AppProviders>);
    await screen.findByText('edit Bbb');
    await act(async () => {});
});

it('typing in one card leaves the other cards alone', () => {
    fireEvent.click(screen.getByText('edit Aaa'));
    const before = { ...renders };
    for (const name of ['Aa', 'A', 'Zed']) {
        fireEvent.change(screen.getByPlaceholderText('Nickname'), { target: { value: name } });
    }
    expect(screen.getByPlaceholderText('Nickname')).toHaveValue('Zed');
    expect(renders).toEqual(before);
});

it('the unchanging callbacks still act on current data', () => {
    const order = () => screen.getAllByTestId('tile').map(t => t.textContent.match(/edit (.+?)down/)[1]);
    fireEvent.click(screen.getByText('down Aaa'));
    expect(order()).toEqual(['Bbb', 'Aaa', 'Ccc']);
    fireEvent.click(screen.getByText('down Aaa'));
    expect(order()).toEqual(['Bbb', 'Ccc', 'Aaa']);
});
