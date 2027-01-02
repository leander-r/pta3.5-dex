// ============================================================
// GM Tab — Game Master tools
// ============================================================

import React, { useState } from 'react';
import CaptureCalculator from './CaptureCalculator.jsx';
import EncounterGuide from './EncounterGuide.jsx';
import RewardTables from './RewardTables.jsx';
import GymLeaderGuide from './GymLeaderGuide.jsx';
import NpcGenerator from './NpcGenerator.jsx';
import NpcRoster from './NpcRoster.jsx';
import InitiativeTracker from './InitiativeTracker.jsx';
import ContestTracker from './ContestTracker.jsx';
import { safeLocalStorageGet, safeLocalStorageSet } from '../../utils/storageUtils.js';
import useTabListKeyboard from '../../hooks/useTabListKeyboard.js';

const sections = [
    { id: 'capture',    label: '🎯 Capture Rates' },
    { id: 'encounter',  label: '⚔️ Encounter Guide' },
    { id: 'rewards',    label: '💰 Rewards & Loot' },
    { id: 'gym',        label: '🏟️ Gym Guide' },
    { id: 'npc',        label: '🧑 NPC Stats' },
    { id: 'npcroster',  label: '🗂️ NPC Roster' },
    { id: 'initiative', label: '🎯 Initiative Tracker' },
    { id: 'contest',    label: '🏆 Contest' },
];

const GMTab = () => {
    const onTabKeyDown = useTabListKeyboard();
    const [activeSection, setActiveSection] = useState(() => {
        const last = safeLocalStorageGet('pta35-gm-last-section', 'capture');
        return sections.some(s => s.id === last) ? last : 'capture';
    });
    const openSection = (id) => { setActiveSection(id); safeLocalStorageSet('pta35-gm-last-section', id); };
    return (
        <div>
            <h2 className="section-title">Game Master Tools</h2>
            <p className="section-description">
                Reference tables, calculators, and encounter tools for the GM. Based on the PTA3 Game Master's Guide.
            </p>

            <div className="tabs" role="tablist" aria-label="GM tool sections" onKeyDown={onTabKeyDown} style={{ marginBottom: '16px' }}>
                {sections.map(s => (
                    <button
                        key={s.id}
                        className={`tab ${activeSection === s.id ? 'active' : ''}`} role="tab" aria-selected={activeSection === s.id} tabIndex={activeSection === s.id ? 0 : -1}
                        onClick={() => openSection(s.id)}
                    >
                        {s.label}
                    </button>
                ))}
            </div>

            {activeSection === 'capture'   && <CaptureCalculator />}
            {activeSection === 'encounter' && <EncounterGuide />}
            {activeSection === 'rewards'   && <RewardTables />}
            {activeSection === 'gym'       && <GymLeaderGuide />}
            {activeSection === 'npc'       && <NpcGenerator />}
            {activeSection === 'npcroster' && <NpcRoster />}
            {activeSection === 'initiative' && <InitiativeTracker />}
            {activeSection === 'contest'   && <ContestTracker />}
        </div>
    );
};

export default GMTab;
