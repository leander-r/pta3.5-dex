// ============================================================
// Trainer Equipment Component
// ============================================================
// Shows equipped items grouped by type with equip/unequip and
// daily bonus tracking.

import React, { useState, useMemo } from 'react';
import { useDetailModal, useHelp, useGameData, useTrainerContext, useData } from '../../contexts/index.js';

const TYPE_COLORS = {
    armor:     '#546e7a',
    weapon:    '#b71c1c',
    clothing:  '#795548',
    accessory: '#6a1b9a',
};

const EQUIPPABLE_TYPES = ['armor', 'weapon', 'clothing', 'accessory'];

const ARMOR_CHIP = {
    'Chainmail':        'DEF +1',
    'Full Plate Armor': 'DEF +2',
    'Heavy Full Plate': 'DEF +3',
    'Nimble Spandex':   'SDEF +1',
};

/**
 * TrainerEquipment — collapsible panel showing trainer-equipped items.
 */
const TrainerEquipment = () => {
    const { trainer, equipItem, unequipItem, markBonusUsed, resetDailyBonus } = useTrainerContext();
    const { GAME_DATA } = useGameData();
    const { inventory } = useData();
    const { showDetail } = useDetailModal();
    const { showHelp } = useHelp();
    const [collapsed, setCollapsed] = useState(true);
    const [quickEquipValue, setQuickEquipValue] = useState('');

    const equippedItems = trainer.equippedItems || [];
    const dailyBonusUsed = trainer.dailyBonusUsed || '';

    // All available equippable items — the official catalog plus any custom items defined
    // directly on the inventory (a custom item can be equipped from the Inventory tab, which
    // reads the item's own `.type` field with no official-catalog check, so a lookup that only
    // consulted GAME_DATA.items would silently drop it from every group here once equipped).
    const allItems = useMemo(() => {
        const merged = { ...(GAME_DATA?.items || {}) };
        (inventory || []).forEach(item => {
            if (item?.name && !merged[item.name]) merged[item.name] = item;
        });
        return merged;
    }, [GAME_DATA, inventory]);
    const equippableNotEquipped = useMemo(() =>
        Object.entries(allItems)
            .filter(([name, data]) => EQUIPPABLE_TYPES.includes(data?.type) && !equippedItems.includes(name))
            .map(([name]) => name)
            .sort(),
        [allItems, equippedItems]
    );

    // Group equipped items by type
    const grouped = useMemo(() => {
        const groups = { armor: [], weapon: [], clothing: [], accessory: [] };
        equippedItems.forEach(name => {
            const data = allItems[name];
            const t = data?.type;
            if (groups[t]) groups[t].push({ name, data });
        });
        return groups;
    }, [equippedItems, allItems]);

    const handleQuickEquip = () => {
        if (!quickEquipValue) return;
        equipItem(quickEquipValue);
        setQuickEquipValue('');
    };

    return (
        <div className="section-card-purple" style={{ marginBottom: '16px' }}>
            {/* Header */}
            <div
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', marginBottom: collapsed ? 0 : '12px' }}
                onClick={() => setCollapsed(c => !c)}
            >
                <h3 className="section-title-purple" style={{ margin: 0 }} aria-label="Equipment">
                    <span>🛡️</span> Equipment
                    {equippedItems.length > 0 && (
                        <span style={{ marginLeft: '8px', fontSize: '12px', fontWeight: 'normal', opacity: 0.8 }}>
                            ({equippedItems.length} equipped)
                        </span>
                    )}
                    <button
                        onClick={e => { e.stopPropagation(); showHelp('equipment'); }}
                        style={{ marginLeft: '8px', background: 'rgba(255,255,255,0.2)', border: '1px solid rgba(255,255,255,0.4)', borderRadius: '50%', width: '20px', height: '20px', cursor: 'pointer', fontSize: '11px', color: 'white', fontWeight: 'bold', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
                        title="Help: Equipment"
                        aria-label="Help: Equipment"
                    >?</button>
                </h3>
                <button
                    onClick={e => { e.stopPropagation(); setCollapsed(c => !c); }}
                    aria-label={collapsed ? 'Expand Equipment' : 'Collapse Equipment'}
                    aria-expanded={!collapsed}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px 4px', color: 'rgba(255,255,255,0.7)', fontSize: '12px' }}
                >
                    {collapsed ? '▶' : '▼'}
                </button>
            </div>

            {/* Collapsed chip view */}
            {collapsed && equippedItems.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px' }}>
                    {equippedItems.map(name => (
                        <span key={name} style={{ padding: '2px 8px', borderRadius: '10px', background: 'rgba(255,255,255,0.15)', color: 'white', fontSize: '11px' }}>
                            {name}
                        </span>
                    ))}
                </div>
            )}

            {/* Expanded view */}
            {!collapsed && (
                <>
                    {equippedItems.length === 0 ? (
                        <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.7)', textAlign: 'center', margin: '8px 0' }}>
                            No items equipped — equip from the Inventory tab or use the selector below.
                        </p>
                    ) : (
                        <>
                            {/* Daily bonus reset */}
                            {dailyBonusUsed && (
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', padding: '6px 10px', borderRadius: '6px', background: 'rgba(255,255,255,0.1)' }}>
                                    <span style={{ fontSize: '12px', color: 'rgba(255,255,255,0.9)' }}>
                                        Daily bonus used: <strong>{dailyBonusUsed}</strong>
                                    </span>
                                    <button
                                        onClick={resetDailyBonus}
                                        style={{ padding: '3px 10px', background: 'rgba(255,255,255,0.2)', color: 'white', border: '1px solid rgba(255,255,255,0.3)', borderRadius: '4px', cursor: 'pointer', fontSize: '11px' }}
                                    >
                                        Reset
                                    </button>
                                </div>
                            )}

                            {/* Groups */}
                            {['armor', 'weapon', 'clothing', 'accessory'].map(groupType => {
                                const items = grouped[groupType];
                                if (!items.length) return null;
                                return (
                                    <div key={groupType} style={{ marginBottom: '10px' }}>
                                        <div style={{ fontSize: '11px', fontWeight: 'bold', color: 'rgba(255,255,255,0.6)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' }}>
                                            {groupType === 'clothing' ? 'Clothing & Accessories' : groupType.charAt(0).toUpperCase() + groupType.slice(1)}
                                        </div>
                                        <div className="detail-tile-grid">
                                            {items.map(({ name, data }) => {
                                                const armorChip = groupType === 'armor' ? ARMOR_CHIP[name] : null;
                                                const isSkillItem = groupType === 'clothing' || groupType === 'accessory';
                                                const bonusUsed = dailyBonusUsed === name;
                                                const canMarkBonus = isSkillItem && !bonusUsed && !dailyBonusUsed;
                                                return (
                                                    <div
                                                        key={name}
                                                        className="detail-tile-filled"
                                                        style={{ borderTop: `3px solid ${TYPE_COLORS[groupType] || '#555'}`, background: 'rgba(255,255,255,0.08)', color: 'white' }}
                                                    >
                                                        <button
                                                            onClick={() => unequipItem(name)}
                                                            title={`Unequip ${name}`}
                                                            aria-label={`Unequip ${name}`}
                                                            className="detail-tile-remove"
                                                            style={{ background: 'rgba(255,100,100,0.3)', color: 'white' }}
                                                        >✕</button>
                                                        <span
                                                            style={{ fontSize: '12px', fontWeight: 'bold', cursor: 'pointer', textDecoration: 'underline dotted rgba(255,255,255,0.5)' }}
                                                            onClick={() => showDetail('item', name, { ...data, type: groupType })}
                                                            title="View item details"
                                                        >
                                                            {name}
                                                        </span>
                                                        {armorChip && (
                                                            <span style={{ padding: '2px 7px', borderRadius: '8px', background: '#546e7a', color: 'white', fontSize: '10px', fontWeight: 'bold' }}>
                                                                {armorChip}
                                                            </span>
                                                        )}
                                                        {isSkillItem && bonusUsed && (
                                                            <span style={{ padding: '2px 7px', borderRadius: '8px', background: '#2e7d32', color: 'white', fontSize: '10px', fontWeight: 'bold' }}>
                                                                ✓ Used
                                                            </span>
                                                        )}
                                                        {canMarkBonus && (
                                                            <button
                                                                onClick={() => markBonusUsed(name)}
                                                                style={{ padding: '2px 8px', background: 'rgba(255,255,255,0.15)', color: 'white', border: '1px solid rgba(255,255,255,0.3)', borderRadius: '4px', cursor: 'pointer', fontSize: '10px' }}
                                                            >
                                                                Mark used
                                                            </button>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}
                        </>
                    )}

                    {/* Quick-equip from item catalog */}
                    {equippableNotEquipped.length > 0 && (
                        <div style={{ display: 'flex', gap: '6px', marginTop: '10px' }}>
                            <select aria-label="Item to equip"
                                value={quickEquipValue}
                                onChange={(e) => setQuickEquipValue(e.target.value)}
                                style={{ flex: 1, padding: '6px 8px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.3)', background: 'rgba(255,255,255,0.1)', color: 'white', fontSize: '13px' }}
                            >
                                <option value="">Equip an item…</option>
                                {equippableNotEquipped.map(name => {
                                    const t = allItems[name]?.type || '';
                                    return (
                                        <option key={name} value={name} style={{ color: '#000', background: '#fff' }}>
                                            [{t.charAt(0).toUpperCase() + t.slice(1)}] {name}
                                        </option>
                                    );
                                })}
                            </select>
                            {quickEquipValue && (
                                <button
                                    onClick={() => showDetail('item', quickEquipValue, { ...allItems[quickEquipValue], type: allItems[quickEquipValue]?.type })}
                                    title="View item details"
                                    style={{ padding: '6px 10px', background: 'rgba(255,255,255,0.12)', color: 'white', border: '1px solid rgba(255,255,255,0.3)', borderRadius: '6px', cursor: 'pointer', fontSize: '13px' }}
                                >
                                    ⓘ
                                </button>
                            )}
                            <button
                                onClick={handleQuickEquip}
                                disabled={!quickEquipValue}
                                style={{ padding: '6px 12px', background: quickEquipValue ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.07)', color: 'white', border: '1px solid rgba(255,255,255,0.3)', borderRadius: '6px', cursor: quickEquipValue ? 'pointer' : 'default', fontSize: '13px' }}
                            >
                                Equip ↑
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

export default TrainerEquipment;
