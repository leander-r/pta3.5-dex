// ============================================================
// Reference Tab Component
// ============================================================
// Quick reference section with type chart, moves, abilities, etc.

import React, { useState } from 'react';
import { useHelp } from '../../contexts/index.js';
import { HELP_BTN_STYLE } from '../common/helpBtnStyle.js';

// Sub-components for each reference section
import TypeChartSection from './TypeChartSection.jsx';
import NaturesSection from './NaturesSection.jsx';
import MovesSection from './MovesSection.jsx';
import AbilitiesSection from './AbilitiesSection.jsx';
import HonorThresholdsSection from './ExpChartSection.jsx';
import GameRulesSection from './GameRulesSection.jsx';
import PokedexSection from './PokedexSection.jsx';
import CustomContentSection from './CustomContentSection.jsx';
import useTabListKeyboard from '../../hooks/useTabListKeyboard.js';

/**
 * ReferenceTab - Quick reference database browser
 * Sub-components use context for showDetail directly
 */
const ReferenceTab = () => {
    const onTabKeyDown = useTabListKeyboard();
    const { showHelp } = useHelp();
    const [activeSection, setActiveSection] = useState('pokedex');

    const sections = [
        { id: 'pokedex', label: 'Pokédex' },
        { id: 'types', label: 'Type Chart' },
        { id: 'natures', label: 'Natures' },
        { id: 'moves', label: 'Moves Database' },
        { id: 'abilities', label: 'Abilities' },
        { id: 'rules', label: 'Game Rules' },
        { id: 'honors', label: 'Honor Thresholds' },
        { id: 'custom', label: 'Custom Content' }
    ];

    return (
        <div>
            <h2 className="section-title">
                Quick Reference
                <button
                    onClick={() => showHelp('reference')}
                    style={{ ...HELP_BTN_STYLE, marginLeft: '8px' }}
                    aria-label="Help: Quick Reference"
                    title="About the reference database"
                >?</button>
            </h2>

            {/* Tab Navigation */}
            <div className="tabs" role="tablist" aria-label="Reference sections" onKeyDown={onTabKeyDown}>
                {sections.map(section => (
                    <button
                        key={section.id}
                        className={`tab ${activeSection === section.id ? 'active' : ''}`} role="tab" aria-selected={activeSection === section.id} tabIndex={activeSection === section.id ? 0 : -1}
                        onClick={() => setActiveSection(section.id)}
                    >
                        {section.label}
                    </button>
                ))}
            </div>

            {/* Content Sections */}
            {activeSection === 'pokedex' && <PokedexSection />}
            {activeSection === 'types' && <TypeChartSection />}
            {activeSection === 'natures' && <NaturesSection />}
            {activeSection === 'moves' && <MovesSection />}
            {activeSection === 'abilities' && <AbilitiesSection />}
            {activeSection === 'rules' && <GameRulesSection />}
            {activeSection === 'honors' && <HonorThresholdsSection />}
            {activeSection === 'custom' && <CustomContentSection />}
        </div>
    );
};

export default ReferenceTab;
