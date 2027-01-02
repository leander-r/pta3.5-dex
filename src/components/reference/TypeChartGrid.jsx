import React from 'react';
import { TYPE_CHART, POKEMON_TYPES } from '../../data/typeChart.js';
import { getTypeColor, getContrastTextColor } from '../../utils/typeUtils.js';

const CELLS = {
    weak: { label: '+1', text: '+1 damage die', background: 'var(--tone-red-bg)', color: 'var(--tone-red-text)' },
    resist: { label: '−1', text: '−1 damage die', background: 'var(--tone-green-bg)', color: 'var(--tone-green-text)' },
    immune: { label: '0', text: 'no damage (immune)', background: '#37474f', color: 'white' }
};

// Colours sit on an inner element: the dark theme overrides the background of every th and td
const fill = { display: 'flex', alignItems: 'center', height: '26px' };
const typeStyle = (type) => ({ ...fill, background: getTypeColor(type), color: getContrastTextColor(getTypeColor(type)), fontSize: '10px' });

/** Every attacking type (columns) against every defending type (rows) */
const TypeChartGrid = () => (
    <>
        <p style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center', margin: '0 0 8px' }}>
            Columns attack, rows defend. +1 / −1 = damage dice, 0 = immune, blank = normal.
        </p>
        <div role="region" aria-label="Type chart grid" tabIndex={0} style={{ overflowX: 'auto' }}>
            {/* Mobile styles turn tables into their own scroll area, which would break the sticky column */}
            <table style={{ display: 'table', overflow: 'visible', borderCollapse: 'collapse', fontSize: '11px', margin: '0 auto' }}>
                <thead>
                    <tr>
                        <th scope="col" style={{ position: 'sticky', left: 0, zIndex: 1, background: 'var(--bg-primary)', color: 'var(--text-secondary)', fontSize: '10px', padding: '2px 6px' }}>Def ↓ / Atk →</th>
                        {POKEMON_TYPES.map(atk => (
                            <th key={atk} scope="col" title={atk} aria-label={atk} style={{ minWidth: '30px', padding: 0, border: '1px solid var(--border-light)' }}>
                                <span style={{ ...typeStyle(atk), justifyContent: 'center' }}>{atk.slice(0, 3).toUpperCase()}</span>
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {POKEMON_TYPES.map(def => (
                        <tr key={def}>
                            <th scope="row" style={{ position: 'sticky', left: 0, zIndex: 1, padding: 0, border: '1px solid var(--border-light)' }}>
                                <span style={{ ...typeStyle(def), justifyContent: 'flex-end', padding: '0 8px' }}>{def}</span>
                            </th>
                            {POKEMON_TYPES.map(atk => {
                                const cell = CELLS[Object.keys(CELLS).find(k => TYPE_CHART[def][k].includes(atk))];
                                return (
                                    <td key={atk} title={`${atk} against ${def}: ${cell?.text || 'normal damage'}`} style={{ padding: 0, border: '1px solid var(--border-light)' }}>
                                        {cell && <span style={{ ...fill, justifyContent: 'center', fontWeight: 'bold', background: cell.background, color: cell.color }}>{cell.label}</span>}
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    </>
);

export default TypeChartGrid;
