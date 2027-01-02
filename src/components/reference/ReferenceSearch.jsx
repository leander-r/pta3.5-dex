// ============================================================
// Reference Search
// ============================================================
// Finds a species, move or ability by name without opening the right section first.

import React, { useState, useMemo } from 'react';
import { GAME_DATA } from '../../data/configs.js';
import { usePokedex } from '../../contexts/index.js';
import { matchNames } from '../../utils/speciesLookup.js';

const ReferenceSearch = ({ onSelect }) => {
    const { pokedex, customSpecies } = usePokedex();
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState(false);

    const groups = useMemo(() => query.trim() ? [
        { section: 'pokedex', label: 'Species', icon: '🐾', names: matchNames([...(pokedex || []), ...(customSpecies || [])].map(s => s.species), query) },
        { section: 'moves', label: 'Moves', icon: '⚔️', names: matchNames(Object.keys(GAME_DATA.moves || {}), query) },
        { section: 'abilities', label: 'Abilities', icon: '✨', names: matchNames(Object.keys(GAME_DATA.abilities || {}), query) }
    ].filter(g => g.names.length > 0) : [], [query, pokedex, customSpecies]);

    const select = (section, name) => {
        setQuery('');
        setOpen(false);
        onSelect(section, name);
    };

    return (
        <div
            style={{ position: 'relative', marginBottom: '16px' }}
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
            onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}
        >
            <input
                type="search"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
                onFocus={() => setOpen(true)}
                placeholder="🔍 Find any species, move or ability..."
                aria-label="Search all reference sections"
                style={{ width: '100%', padding: '10px 15px', borderRadius: '8px', border: '2px solid var(--border-medium)', fontSize: '14px', background: 'var(--input-bg)', color: 'var(--text-primary)', boxSizing: 'border-box' }}
            />
            {open && query.trim() && (
                // Focusable so that pressing the scrollbar doesn't count as leaving the search
                <div tabIndex={-1} className="reference-search-results" style={{
                    position: 'absolute', top: '100%', left: 0, right: 0, marginTop: '4px', zIndex: 50, maxHeight: '320px', overflowY: 'auto',
                    background: 'var(--input-bg)', border: '1px solid var(--border-medium)', borderRadius: '8px', boxShadow: '0 4px 20px rgba(0,0,0,0.15)'
                }}>
                    {groups.length === 0 && (
                        <div style={{ padding: '14px', fontSize: '13px', color: 'var(--text-muted)' }}>No species, moves or abilities match "{query}".</div>
                    )}
                    {groups.map(({ section, label, icon, names }) => (
                        <div key={section} role="group" aria-label={label}>
                            <div style={{ padding: '8px 14px 4px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>{label}</div>
                            {names.map(name => (
                                <button key={name} onClick={() => select(section, name)}
                                    style={{ display: 'block', width: '100%', padding: '10px 14px', border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer', fontSize: '14px', color: 'var(--text-primary)' }}>
                                    {icon} {name}
                                </button>
                            ))}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default ReferenceSearch;
