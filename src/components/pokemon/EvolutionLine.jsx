import React, { Fragment } from 'react';
import { getPokemonSprite } from '../../utils/pokemonSprite.js';

const Stage = ({ stage, isCurrent }) => (
    <li aria-current={isCurrent ? 'true' : undefined} style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', minWidth: '70px', padding: '6px 8px',
        borderRadius: '8px', background: 'var(--bg-primary)', border: isCurrent ? '2px solid var(--color-purple)' : '1px solid var(--border-light)'
    }}>
        <img
            src={getPokemonSprite(stage)}
            alt=""
            onError={(e) => { e.target.style.visibility = 'hidden'; }}
            style={{ width: '40px', height: '40px', objectFit: 'contain', imageRendering: 'pixelated' }}
        />
        <span style={{ fontSize: '11px', textAlign: 'center', fontWeight: isCurrent ? 'bold' : 'normal', color: isCurrent ? 'var(--purple-text)' : 'var(--text-secondary)' }}>
            {stage.regionalForm ? `${stage.regionalForm} ` : ''}{stage.species}
        </span>
    </li>
);

/** Every stage of an evolution line from left to right; branches are stacked in one column */
const EvolutionLine = ({ line }) => (
    <div style={{ marginBottom: '15px' }}>
        <h4 style={{ marginBottom: '10px' }}>Evolution Line</h4>
        {/* Focusable so the keyboard can scroll it */}
        <div role="region" aria-label="Evolution line" tabIndex={0} style={{ display: 'flex', alignItems: 'center', gap: '6px', overflowX: 'auto', padding: '4px' }}>
            {line.stages.map((column, i) => (
                <Fragment key={i}>
                    {i > 0 && <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>→</span>}
                    <ul aria-label={`Stage ${i + 1}`} style={{
                        listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '6px', flexShrink: 0,
                        gridTemplateColumns: `repeat(${column.length > 4 ? 2 : 1}, auto)`
                    }}>
                        {column.map((stage, j) => <Stage key={j} stage={stage} isCurrent={i === line.current} />)}
                    </ul>
                </Fragment>
            ))}
        </div>
    </div>
);

export default EvolutionLine;
