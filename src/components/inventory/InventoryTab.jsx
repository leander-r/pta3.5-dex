// ============================================================
// Inventory Tab Component
// ============================================================

import React, { useState, useMemo } from 'react';
import { GAME_DATA } from '../../data/configs.js';
import { useConfirmModal, useDetailModal, useHelp, useTrainerContext, usePokemonContext, useData } from '../../contexts/index.js';
import { calculatePokemonHP, parseDice, parseHealFormula } from '../../utils/dataUtils.js';
import { addItemToInventory } from '../../utils/inventoryUtils.js';
import { EQUIPPABLE_ITEM_TYPES as EQUIPPABLE_TYPES } from '../../data/constants.js';
import { HELP_BTN_STYLE } from '../common/helpBtnStyle.js';
import toast from '../../utils/toast.js';
import { clampInput } from '../../utils/clampInput.js';

const PAGE_SIZE = 60;

const PERMANENT_STAT_ITEMS = {
    'HP Up': { stat: 'hp', delta: 4 }, 'Protein': { stat: 'atk', delta: 1 },
    'Iron': { stat: 'def', delta: 1 }, 'Calcium': { stat: 'satk', delta: 1 },
    'Zinc': { stat: 'sdef', delta: 1 }, 'Carbos': { stat: 'spd', delta: 1 },
    'Pomeg Berry': { stat: 'hp', delta: -4 }, 'Kelpsy Berry': { stat: 'atk', delta: -1 },
    'Qualot Berry': { stat: 'def', delta: -1 }, 'Hondew Berry': { stat: 'satk', delta: -1 },
    'Grepa Berry': { stat: 'sdef', delta: -1 }, 'Tamato Berry': { stat: 'spd', delta: -1 },
};
const TEMP_STAT_ITEMS = {
    'X Attack': { stat: 'atk', delta: 1, cap: 3 }, 'X Defend': { stat: 'def', delta: 1, cap: 3 },
    'X Special': { stat: 'satk', delta: 1, cap: 3 }, 'X Sp. Def': { stat: 'sdef', delta: 1, cap: 1 },
    'X Speed': { stat: 'spd', delta: 1, cap: 3 },
    'Lansat Berry': { stat: 'atk', delta: 1, cap: 1 }, 'Ganlon Berry': { stat: 'def', delta: 1, cap: 1 },
    'Petaya Berry': { stat: 'satk', delta: 1, cap: 1 }, 'Apicot Berry': { stat: 'sdef', delta: 1, cap: 1 },
    'Salac Berry': { stat: 'spd', delta: 1, cap: 1 }, 'Starf Berry': { stat: 'random', delta: 1, cap: 1 },
    'Kee Berry': { stat: 'def', delta: 1, cap: 1 }, 'Maranga Berry': { stat: 'sdef', delta: 1, cap: 1 },
};

// Roll a heal formula and return { amount, desc }
const rollHealFormula = (formula, maxHP) => {
    if (formula.type === 'dice') {
        const { count, sides, bonus } = parseDice(formula.formula);
        const rolls = [];
        for (let i = 0; i < count; i++) rolls.push(Math.floor(Math.random() * sides) + 1);
        const total = rolls.reduce((a, b) => a + b, 0) + bonus;
        return { amount: total, desc: `${formula.formula}: [${rolls.join(', ')}]${bonus > 0 ? `+${bonus}` : ''} = ${total}` };
    }
    if (formula.type === 'full') {
        return { amount: maxHP, desc: `full restore (${maxHP} HP)` };
    }
    if (formula.type === 'fraction') {
        const amount = Math.floor(maxHP * formula.num / formula.denom);
        return { amount, desc: `${formula.num}/${formula.denom} of ${maxHP} = ${amount} HP` };
    }
    if (formula.type === 'flat') {
        return { amount: formula.amount, desc: `${formula.amount} HP` };
    }
    return { amount: 0, desc: '' };
};

/**
 * InventoryTab - Inventory management interface
 * Uses DataContext for inventory state
 */
const InventoryTab = () => {
    const { inventory, setInventory } = useData();
    const { showConfirm } = useConfirmModal();
    const { setDetailModal } = useDetailModal();
    const { party, trainer, equipItem, unequipItem } = useTrainerContext();
    const { updatePokemon } = usePokemonContext();
    const { showHelp } = useHelp();
    const [filter, setFilter] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [showSearch, setShowSearch] = useState(false);
    const [showAddItem, setShowAddItem] = useState(false);
    const [itemSearch, setItemSearch] = useState('');
    const [addQuantity, setAddQuantity] = useState(1);
    // Custom item fields — only relevant when itemSearch matches nothing in the catalog
    const [customItemType, setCustomItemType] = useState('misc');
    const [customItemEffect, setCustomItemEffect] = useState('');
    const [customItemPrice, setCustomItemPrice] = useState('');
    const [inventorySort, setInventorySort] = useState('');
    // New states for add item panel
    const [addItemFilter, setAddItemFilter] = useState('all');
    const [addItemSort, setAddItemSort] = useState('name'); // 'name', 'price-low', 'price-high', 'type'
    // Render caps — these lists can be 200+ entries; avoid mounting them all at once
    const [visibleInventoryCount, setVisibleInventoryCount] = useState(PAGE_SIZE);
    const [visibleCatalogCount, setVisibleCatalogCount] = useState(PAGE_SIZE);
    // Heal panel state
    const [healPanel, setHealPanel] = useState(null); // { itemName } or null
    const [healTargetId, setHealTargetId] = useState('');
    // Stat boost panel state
    const [statBoostPanel, setStatBoostPanel] = useState(null); // { itemName, isPermanent, stat, delta, cap? }
    const [boostTargetId, setBoostTargetId] = useState('');
    // Which inventory tile is expanded into its full editor row (name, or null)
    const [expandedItem, setExpandedItem] = useState(null);

    // Get unique item types from GAME_DATA dynamically
    const availableTypes = useMemo(() => {
        const types = new Set(['all']);
        Object.values(GAME_DATA.items || {}).forEach(item => {
            if (item.type) {
                types.add(item.type.toLowerCase());
            }
        });
        // Also include types from current inventory
        inventory.forEach(item => {
            if (item.type) {
                types.add(item.type.toLowerCase());
            }
        });
        return Array.from(types).sort((a, b) => {
            if (a === 'all') return -1;
            if (b === 'all') return 1;
            return a.localeCompare(b);
        });
    }, [inventory]);

    // Get type color
    const getTypeColor = (type) => {
        const t = (type || '').toLowerCase();
        const colors = {
            'healing': '#4caf50',
            'medicine': '#4caf50',
            'ball': '#f44336',
            'pokeball': '#f44336',
            'battle': '#ff9800',
            'berry': '#e91e63',
            'held': '#00bcd4',
            'hold item': '#00bcd4',
            'evolution': '#9c27b0',
            'key': '#ffd700',
            'tm': '#3f51b5',
            'hm': '#3f51b5',
            'food': '#8bc34a',
            'misc': '#667eea',
            'clothing':  '#795548',
            'armor':     '#546e7a',
            'weapon':    '#b71c1c',
            'accessory': '#6a1b9a'
        };
        return colors[t] || '#667eea';
    };

    const equippedItems = trainer?.equippedItems || [];

    // Filtered inventory (sorting is done via sortInventory action, not here)
    const filteredInventory = useMemo(() => {
        let result = [...inventory];

        if (filter !== 'all') {
            result = result.filter(item => {
                const itemType = (item.type || 'misc').toLowerCase();
                return itemType === filter;
            });
        }

        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase();
            result = result.filter(item =>
                item.name.toLowerCase().includes(query) ||
                (item.effect || '').toLowerCase().includes(query)
            );
        }

        return result;
    }, [inventory, filter, searchQuery]);

    // Sort inventory action - sorts the actual data
    const sortInventory = (sortBy) => {
        if (!sortBy) return;
        setInventory(prev => {
            const sorted = [...prev].sort((a, b) => {
                switch (sortBy) {
                    case 'name':
                        return a.name.localeCompare(b.name);
                    case 'type':
                        return (a.type || 'misc').localeCompare(b.type || 'misc') || a.name.localeCompare(b.name);
                    case 'quantity':
                        return (b.quantity || 1) - (a.quantity || 1);
                    default:
                        return 0;
                }
            });
            return sorted;
        });
    };

    // Available items from game data with filtering and sorting
    const availableItems = useMemo(() => {
        let items = Object.entries(GAME_DATA.items || {});

        // Apply type filter
        if (addItemFilter !== 'all') {
            items = items.filter(([_, data]) => {
                const itemType = (data.type || 'misc').toLowerCase();
                return itemType === addItemFilter;
            });
        }

        // Apply search filter
        if (itemSearch) {
            const search = itemSearch.toLowerCase();
            items = items.filter(([name, data]) =>
                name.toLowerCase().includes(search) ||
                (data.effect || '').toLowerCase().includes(search)
            );
        }

        // Apply sorting
        items.sort((a, b) => {
            const [nameA, dataA] = a;
            const [nameB, dataB] = b;
            switch (addItemSort) {
                case 'name':
                    return nameA.localeCompare(nameB);
                case 'price-low':
                    return (dataA.price || 0) - (dataB.price || 0);
                case 'price-high':
                    return (dataB.price || 0) - (dataA.price || 0);
                case 'type':
                    return (dataA.type || 'misc').localeCompare(dataB.type || 'misc') || nameA.localeCompare(nameB);
                default:
                    return nameA.localeCompare(nameB);
            }
        });

        return items.slice(0, 100); // Increased limit
    }, [itemSearch, addItemFilter, addItemSort]);

    const handleAddItem = (itemName, itemData = {}, quantity = 1) => {
        setInventory(prev => addItemToInventory(prev, itemName, itemData, quantity));
        setAddQuantity(1); // Reset quantity after adding
    };

    const handleRemoveItem = (itemName) => {
        setInventory(prev => {
            const idx = prev.findIndex(item =>
                item.name.toLowerCase() === itemName.toLowerCase()
            );
            if (idx === -1) return prev;

            const newInventory = [...prev];
            const currentQty = newInventory[idx].quantity || 1;

            if (currentQty <= 1) {
                newInventory.splice(idx, 1);
            } else {
                newInventory[idx] = {
                    ...newInventory[idx],
                    quantity: currentQty - 1
                };
            }
            return newInventory;
        });
    };

    const handleDeleteItem = (itemName) => {
        showConfirm({
            title: 'Delete Item',
            message: `Delete all "${itemName}" from inventory?`,
            danger: true,
            onConfirm: () => setInventory(prev => prev.filter(item =>
                item.name.toLowerCase() !== itemName.toLowerCase()
            ))
        });
    };

    const handleUseItem = (itemName) => {
        const invItem = inventory.find(i => i.name.toLowerCase() === itemName.toLowerCase());
        const itemType = (invItem?.type || '').toLowerCase();
        if (itemType === 'healing' || itemType === 'berry') {
            const formula = parseHealFormula(invItem?.effect || '');
            if (formula.type !== 'none') {
                setHealPanel({ itemName });
                setHealTargetId('');
                setExpandedItem(itemName);
                return;
            }
            // Status-only item (no HP formula) — may still be a stat berry, fall through
        }
        const permEffect = PERMANENT_STAT_ITEMS[invItem?.name];
        const tempEffect = TEMP_STAT_ITEMS[invItem?.name];
        if (permEffect || tempEffect) {
            const eff = permEffect || tempEffect;
            setStatBoostPanel({ itemName, isPermanent: !!permEffect, ...eff });
            setBoostTargetId('');
            setExpandedItem(itemName);
            return;
        }
        setInventory(prev => {
            const idx = prev.findIndex(item =>
                item.name.toLowerCase() === itemName.toLowerCase()
            );
            if (idx === -1) return prev;
            const currentQty = prev[idx].quantity || 1;
            if (currentQty <= 1) {
                toast.info(`Used last ${itemName}`);
                return prev.filter((_, i) => i !== idx);
            }
            const newInventory = [...prev];
            newInventory[idx] = { ...newInventory[idx], quantity: currentQty - 1 };
            toast.info(`Used ${itemName} (${currentQty - 1} remaining)`);
            return newInventory;
        });
    };

    const handleApplyHeal = () => {
        if (!healTargetId) {
            toast.warning('Select a Pokémon first.');
            return;
        }
        const target = party.find(p => String(p.id) === healTargetId);
        if (!target) return;
        const invItem = inventory.find(i => i.name.toLowerCase() === healPanel.itemName.toLowerCase());
        const formula = parseHealFormula(invItem?.effect || '');
        const maxHP = calculatePokemonHP(target);
        const { amount, desc } = rollHealFormula(formula, maxHP);
        const newDamage = Math.max(0, (target.currentDamage || 0) - amount);
        updatePokemon(target.id, { currentDamage: newDamage });
        const itemName = healPanel.itemName;
        setInventory(prev => {
            const idx = prev.findIndex(item => item.name.toLowerCase() === itemName.toLowerCase());
            if (idx === -1) return prev;
            const currentQty = prev[idx].quantity || 1;
            if (currentQty <= 1) {
                toast.success(`${target.name || target.species} healed ${amount} HP! (${desc}) — ${itemName} used up`);
                return prev.filter((_, i) => i !== idx);
            }
            const newInventory = [...prev];
            newInventory[idx] = { ...newInventory[idx], quantity: currentQty - 1 };
            toast.success(`${target.name || target.species} healed ${amount} HP! (${desc}) — ${currentQty - 1} left`);
            return newInventory;
        });
        setHealPanel(null);
        setHealTargetId('');
    };

    const handleApplyStatBoost = () => {
        if (!boostTargetId) {
            toast.warning('Select a Pokémon first.');
            return;
        }
        const target = party.find(p => String(p.id) === boostTargetId);
        if (!target) return;
        const { itemName, isPermanent, delta, cap } = statBoostPanel;
        let stat = statBoostPanel.stat;
        if (stat === 'random') {
            const choices = ['atk', 'def', 'satk', 'sdef', 'spd'];
            stat = choices[Math.floor(Math.random() * choices.length)];
        }
        if (isPermanent) {
            const current = target.baseStats?.[stat] ?? 0;
            const newVal = Math.max(1, current + delta);
            updatePokemon(target.id, { baseStats: { ...target.baseStats, [stat]: newVal } });
            const label = delta > 0 ? `+${delta}` : `${delta}`;
            toast.success(`${target.name || target.species}: ${stat.toUpperCase()} ${label} (permanent — now ${newVal})`);
        } else {
            const boosts = target.tempStatBoosts || {};
            const current = boosts[stat] || 0;
            if (current >= cap) {
                toast.warning(`${target.name || target.species} is already at the ${stat.toUpperCase()} boost cap (${cap})!`);
                return;
            }
            const newVal = current + delta;
            updatePokemon(target.id, { tempStatBoosts: { ...boosts, [stat]: newVal } });
            toast.success(`${target.name || target.species}: ${stat.toUpperCase()} +${delta} temporary boost (now +${newVal})`);
        }
        // Consume item
        setInventory(prev => {
            const idx = prev.findIndex(i => i.name.toLowerCase() === itemName.toLowerCase());
            if (idx === -1) return prev;
            const currentQty = prev[idx].quantity || 1;
            if (currentQty <= 1) return prev.filter((_, i) => i !== idx);
            const next = [...prev];
            next[idx] = { ...next[idx], quantity: currentQty - 1 };
            return next;
        });
        setStatBoostPanel(null);
        setBoostTargetId('');
    };

    const handleSetQuantity = (itemName, quantity) => {
        // Allow empty string while typing — treat as 1 temporarily
        const raw = String(quantity).trim();
        if (raw === '') {
            // User is clearing the field; keep the item but show empty
            setInventory(prev => prev.map(item => {
                if (item.name.toLowerCase() === itemName.toLowerCase()) {
                    return { ...item, quantity: 0, _editing: true };
                }
                return item;
            }));
            return;
        }
        const qty = clampInput(quantity, 1, 9999, 'Quantity');

        setInventory(prev => prev.map(item => {
            if (item.name.toLowerCase() === itemName.toLowerCase()) {
                return { ...item, quantity: qty, _editing: undefined };
            }
            return item;
        }));
    };

    // Commit quantity on blur — if still 0 or empty, reset to 1
    const handleQuantityBlur = (itemName) => {
        setInventory(prev => prev.map(item => {
            if (item.name.toLowerCase() === itemName.toLowerCase()) {
                const qty = item.quantity || 1;
                return { ...item, quantity: Math.max(qty, 1), _editing: undefined };
            }
            return item;
        }));
    };

    const totalItems = inventory.reduce((sum, item) => sum + (item.quantity || 1), 0);
    const totalValue = inventory.reduce((sum, item) => sum + ((item.price || 0) * (item.quantity || 1)), 0);

    return (
        <div>
            <h2 className="section-title">Inventory</h2>
            <p className="section-description">
                Track items, medicine, Poké Balls, and equipment. Tap an item for details or to adjust quantity.
            </p>

            <div className="section-card-purple">
                <h3 className="section-title-purple" aria-label="Items">
                    <span>🎒</span> Items
                    <button
                        onClick={(e) => { e.stopPropagation(); showHelp('inventory'); }}
                        style={HELP_BTN_STYLE}
                        aria-label="Help: Inventory"
                        title="About inventory"
                    >?</button>
                    <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span className="text-muted" style={{ fontSize: '12px', fontWeight: 'normal' }}>
                            {totalItems} items ({inventory.length} unique)
                            {totalValue > 0 && <span style={{ marginLeft: '8px' }}>· ₽{totalValue.toLocaleString()}</span>}
                        </span>
                        <button
                            onClick={() => setShowSearch(s => !s)}
                            aria-pressed={showSearch}
                            title={showSearch ? 'Hide search & filters' : 'Show search & filters'}
                            style={{
                                background: showSearch ? 'var(--gradient-purple)' : 'none',
                                border: showSearch ? 'none' : '1px solid var(--border-medium)',
                                borderRadius: '6px',
                                color: showSearch ? 'white' : 'inherit',
                                cursor: 'pointer',
                                padding: '2px 8px',
                                fontSize: '12px'
                            }}
                        >
                            🔍{(searchQuery || filter !== 'all') && <span style={{ marginLeft: '3px', background: '#f44336', color: 'white', borderRadius: '8px', padding: '0 4px', fontSize: '10px' }}>•</span>}
                        </button>
                        <button
                            onClick={() => setShowAddItem(s => !s)}
                            title={showAddItem ? 'Close Add Item' : 'Add Item'}
                            style={{
                                padding: '2px 8px',
                                fontSize: '12px',
                                background: showAddItem ? '#f44336' : 'var(--gradient-purple)',
                                color: 'white',
                                border: 'none',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontWeight: 'bold'
                            }}
                        >
                            {showAddItem ? '✕' : '+'}
                        </button>
                    </span>
                </h3>

                {/* Search and Filter */}
                {showSearch && <div style={{ display: 'flex', gap: '10px', marginBottom: '15px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                        type="text"
                        placeholder="Search inventory..."
                        value={searchQuery}
                        onChange={(e) => { setSearchQuery(e.target.value); setVisibleInventoryCount(PAGE_SIZE); }}
                        style={{
                            flex: 1,
                            minWidth: '150px',
                            padding: '8px 12px',
                            borderRadius: '6px',
                            border: '1px solid var(--border-medium)',
                            background: 'var(--input-bg)',
                            color: 'var(--text-primary)'
                        }}
                    />
                    <select aria-label="Filter inventory by category"
                        value={filter}
                        onChange={(e) => { setFilter(e.target.value); setVisibleInventoryCount(PAGE_SIZE); }}
                        style={{
                            padding: '8px 12px',
                            borderRadius: '6px',
                            border: '1px solid var(--border-medium)',
                            background: filter !== 'all' ? getTypeColor(filter) : 'var(--input-bg)',
                            color: filter !== 'all' ? 'white' : 'var(--text-primary)'
                        }}
                    >
                        {availableTypes.map(cat => (
                            <option key={cat} value={cat}>
                                {cat === 'all' ? 'All Items' : cat.charAt(0).toUpperCase() + cat.slice(1)}
                            </option>
                        ))}
                    </select>
                    <select aria-label="Sort inventory"
                        value={inventorySort}
                        onChange={(e) => { setInventorySort(e.target.value); sortInventory(e.target.value); }}
                        style={{
                            padding: '8px 12px',
                            borderRadius: '6px',
                            border: inventorySort ? '2px solid #667eea' : '1px solid var(--border-medium)',
                            background: inventorySort ? 'var(--input-bg-hover, var(--input-bg))' : 'var(--input-bg)',
                            color: 'var(--text-primary)'
                        }}
                    >
                        <option value="">Sort by...</option>
                        <option value="name">Name {inventorySort === 'name' ? '✓' : ''}</option>
                        <option value="type">Type {inventorySort === 'type' ? '✓' : ''}</option>
                        <option value="quantity">Quantity {inventorySort === 'quantity' ? '✓' : ''}</option>
                    </select>
                </div>}

                {/* Add Item Panel */}
                {showAddItem && (
                    <div className="add-item-panel" style={{ marginBottom: '15px' }}>
                        {/* Search and Quantity Row */}
                        <div style={{ display: 'flex', gap: '10px', marginBottom: '10px', alignItems: 'center' }}>
                            <div style={{ flex: 1, position: 'relative' }}>
                                <input
                                    type="text"
                                    placeholder="Search items by name or effect..."
                                    value={itemSearch}
                                    onChange={(e) => { setItemSearch(e.target.value); setVisibleCatalogCount(PAGE_SIZE); }}
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        paddingRight: itemSearch ? '32px' : '12px',
                                        borderRadius: '6px',
                                        border: '1px solid var(--border-medium)',
                                        background: 'var(--input-bg)',
                                        color: 'var(--text-primary)',
                                        boxSizing: 'border-box'
                                    }}
                                />
                                {itemSearch && (
                                    <button
                                        onClick={() => { setItemSearch(''); setVisibleCatalogCount(PAGE_SIZE); }}
                                        style={{
                                            position: 'absolute',
                                            right: '8px',
                                            top: '50%',
                                            transform: 'translateY(-50%)',
                                            background: '#999',
                                            color: 'white',
                                            border: 'none',
                                            borderRadius: '50%',
                                            width: '20px',
                                            height: '20px',
                                            cursor: 'pointer',
                                            fontSize: '12px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                        }}
                                        aria-label="Clear item search"
                                    >✕</button>
                                )}
                            </div>
                            <div className="quantity-input-group" style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 10px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--input-bg)' }}>
                                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Qty:</span>
                                <input aria-label="Quantity to add"
                                    type="number"
                                    value={addQuantity}
                                    onChange={(e) => setAddQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                                    min="1"
                                    style={{ width: '50px', padding: '4px', borderRadius: '4px', border: '1px solid var(--border-medium)', textAlign: 'center', fontWeight: 'bold', background: 'var(--input-bg)', color: 'var(--text-primary)' }}
                                />
                            </div>
                        </div>

                        {/* Filter and Sort Row */}
                        <div style={{ display: 'flex', gap: '10px', marginBottom: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                            {/* Type Filter */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)' }}>Type:</span>
                                <select aria-label="Filter catalog by category"
                                    value={addItemFilter}
                                    onChange={(e) => { setAddItemFilter(e.target.value); setVisibleCatalogCount(PAGE_SIZE); }}
                                    style={{
                                        padding: '6px 10px',
                                        borderRadius: '6px',
                                        border: '1px solid var(--border-medium)',
                                        background: addItemFilter !== 'all' ? getTypeColor(addItemFilter) : 'var(--input-bg)',
                                        color: addItemFilter !== 'all' ? 'white' : 'var(--text-primary)',
                                        fontWeight: 'bold',
                                        fontSize: '12px',
                                        cursor: 'pointer',
                                        textTransform: 'capitalize'
                                    }}
                                >
                                    {availableTypes.map(cat => (
                                        <option key={cat} value={cat}>
                                            {cat === 'all' ? 'All Types' : cat.charAt(0).toUpperCase() + cat.slice(1)}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Sort */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)' }}>Sort:</span>
                                <select aria-label="Sort catalog"
                                    value={addItemSort}
                                    onChange={(e) => setAddItemSort(e.target.value)}
                                    style={{
                                        padding: '6px 10px',
                                        borderRadius: '6px',
                                        border: '1px solid var(--border-medium)',
                                        background: 'var(--input-bg)',
                                        color: 'var(--text-primary)',
                                        fontWeight: 'bold',
                                        fontSize: '12px',
                                        cursor: 'pointer'
                                    }}
                                >
                                    <option value="name">Name (A-Z)</option>
                                    <option value="price-low">Price (Low → High)</option>
                                    <option value="price-high">Price (High → Low)</option>
                                    <option value="type">Type</option>
                                </select>
                            </div>

                            {/* Results count */}
                            <span className="text-light" style={{ fontSize: '12px', marginLeft: 'auto' }}>
                                {availableItems.length} items
                            </span>
                        </div>

                        <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                            {availableItems.slice(0, visibleCatalogCount).map(([name, data]) => {
                                return (
                                    <div
                                        key={name}
                                        className="item-list-card"
                                        style={{
                                            marginBottom: '6px',
                                            borderRadius: '8px',
                                            borderLeft: `4px solid ${getTypeColor(data.type)}`,
                                            overflow: 'hidden'
                                        }}
                                    >
                                        <div
                                            style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                padding: '10px 12px',
                                                gap: '8px'
                                            }}
                                        >
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{ fontWeight: 'bold', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                    {name}
                                                    <span style={{
                                                        padding: '2px 6px',
                                                        background: getTypeColor(data.type),
                                                        color: 'white',
                                                        borderRadius: '10px',
                                                        fontSize: '10px',
                                                        textTransform: 'capitalize'
                                                    }}>
                                                        {data.type || 'misc'}
                                                    </span>
                                                </div>
                                            </div>
                                            <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                                                <button
                                                    onClick={() => setDetailModal({ show: true, type: 'item', name, data })}
                                                    title={`View ${name} details`}
                                                    aria-label={`View details for ${name}`}
                                                    style={{ background: 'none', border: '1px solid var(--border-medium)', borderRadius: '50%', width: '30px', height: '30px', fontSize: '13px', cursor: 'pointer', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}
                                                >ℹ</button>
                                                <button
                                                    onClick={() => handleAddItem(name, data, addQuantity)}
                                                    style={{
                                                        padding: '6px 14px',
                                                        background: '#4caf50',
                                                        color: 'white',
                                                        border: 'none',
                                                        borderRadius: '6px',
                                                        cursor: 'pointer',
                                                        fontSize: '13px',
                                                        fontWeight: 'bold',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: '4px'
                                                    }}
                                                >
                                                    <span>+{addQuantity}</span>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}

                            {/* Custom Item */}
                            {itemSearch && !availableItems.some(([name]) => name.toLowerCase() === itemSearch.toLowerCase()) && (
                                <div
                                    data-testid="custom-item-panel"
                                    style={{
                                        padding: '12px',
                                        background: 'var(--tone-green-bg)',
                                        borderRadius: '8px',
                                        marginTop: '8px',
                                        border: '2px dashed #4caf50'
                                    }}
                                >
                                    <div style={{ fontWeight: 'bold', fontSize: '14px', marginBottom: '2px' }}>Add Custom: "{itemSearch}"</div>
                                    <div className="text-muted" style={{ fontSize: '12px', marginBottom: '10px' }}>
                                        Not in the database — set it up below, or leave the defaults for a plain misc item.
                                    </div>

                                    <div style={{ display: 'flex', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' }}>
                                        <div style={{ flex: '1 1 140px' }}>
                                            <label style={{ fontSize: '11px', fontWeight: 'bold', color: 'var(--text-muted)', display: 'block', marginBottom: '2px' }}>Type</label>
                                            <select aria-label="Type"
                                                value={customItemType}
                                                onChange={(e) => setCustomItemType(e.target.value)}
                                                style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid var(--border-medium)', background: 'var(--input-bg)', color: 'var(--text-primary)', fontSize: '12px', textTransform: 'capitalize' }}
                                            >
                                                {/* Merge in the 4 equippable types + misc so this always has options,
                                                    even before GAME_DATA.items has finished loading */}
                                                {Array.from(new Set([...availableTypes.filter(t => t !== 'all'), 'misc', ...EQUIPPABLE_TYPES])).sort().map(t => (
                                                    <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                                                ))}
                                            </select>
                                            {EQUIPPABLE_TYPES.includes(customItemType) && (
                                                <div style={{ fontSize: '10px', color: '#4caf50', marginTop: '2px' }}>✓ Equippable in the Trainer tab</div>
                                            )}
                                        </div>
                                        <div style={{ width: '90px' }}>
                                            <label style={{ fontSize: '11px', fontWeight: 'bold', color: 'var(--text-muted)', display: 'block', marginBottom: '2px' }}>Price (₽)</label>
                                            <input aria-label="Price (₽)"
                                                type="number"
                                                min="0"
                                                value={customItemPrice}
                                                onChange={(e) => setCustomItemPrice(e.target.value)}
                                                placeholder="0"
                                                style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid var(--border-medium)', background: 'var(--input-bg)', color: 'var(--text-primary)', fontSize: '12px', boxSizing: 'border-box' }}
                                            />
                                        </div>
                                    </div>

                                    <div style={{ marginBottom: '10px' }}>
                                        <label style={{ fontSize: '11px', fontWeight: 'bold', color: 'var(--text-muted)', display: 'block', marginBottom: '2px' }}>Effect (optional)</label>
                                        <input aria-label="Effect (optional)"
                                            type="text"
                                            value={customItemEffect}
                                            onChange={(e) => setCustomItemEffect(e.target.value)}
                                            placeholder="e.g., Heals 20 HP when used"
                                            style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid var(--border-medium)', background: 'var(--input-bg)', color: 'var(--text-primary)', fontSize: '12px', boxSizing: 'border-box' }}
                                        />
                                    </div>

                                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                    <button
                                        onClick={() => {
                                            handleAddItem(itemSearch, {
                                                type: customItemType,
                                                effect: customItemEffect.trim(),
                                                price: Math.max(0, parseInt(customItemPrice, 10) || 0)
                                            }, addQuantity);
                                            setCustomItemType('misc');
                                            setCustomItemEffect('');
                                            setCustomItemPrice('');
                                        }}
                                        style={{
                                            padding: '6px 14px',
                                            background: '#5a67d8',
                                            color: 'white',
                                            border: 'none',
                                            borderRadius: '6px',
                                            cursor: 'pointer',
                                            fontSize: '13px',
                                            fontWeight: 'bold'
                                        }}
                                    >
                                        +{addQuantity} Custom
                                    </button>
                                    </div>
                                </div>
                            )}

                            {availableItems.length === 0 && (
                                <div className="empty-state" style={{ padding: '24px' }}>
                                    <span className="empty-state-icon" style={{ fontSize: '32px' }}>🔍</span>
                                    <p className="empty-state-title" style={{ fontSize: '14px' }}>
                                        {itemSearch || addItemFilter !== 'all'
                                            ? 'No items match your search'
                                            : 'Search for items'}
                                    </p>
                                    <p className="empty-state-description" style={{ fontSize: '12px' }}>
                                        {itemSearch || addItemFilter !== 'all'
                                            ? 'Try a different search term or change the filter.'
                                            : 'Use the search box or filters above to find items.'}
                                    </p>
                                </div>
                            )}

                            {visibleCatalogCount < availableItems.length && (
                                <button
                                    onClick={() => setVisibleCatalogCount(c => c + PAGE_SIZE)}
                                    style={{
                                        width: '100%', marginTop: '8px', padding: '8px',
                                        borderRadius: '6px', border: '1px solid var(--border-medium)',
                                        background: 'var(--surface-bg)', color: 'var(--text-primary)',
                                        fontSize: '12px', fontWeight: 'bold', cursor: 'pointer'
                                    }}
                                >
                                    Show {Math.min(PAGE_SIZE, availableItems.length - visibleCatalogCount)} more ({availableItems.length - visibleCatalogCount} remaining)
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {/* Inventory List */}
                {filteredInventory.length === 0 ? (
                    <div className="empty-state">
                        <span className="empty-state-icon">{inventory.length === 0 ? '🎒' : '🔍'}</span>
                        <p className="empty-state-title">
                            {inventory.length === 0 ? 'Inventory is empty' : 'No items found'}
                        </p>
                        <p className="empty-state-description">
                            {inventory.length === 0
                                ? 'Add items from the item database to track your supplies.'
                                : 'Try adjusting your search or filter.'}
                        </p>
                        {inventory.length === 0 && (
                            <button
                                className="btn btn-primary"
                                onClick={() => setShowAddItem(true)}
                                style={{ marginTop: '16px' }}
                            >
                                + Add Items
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="detail-tile-grid">
                        {filteredInventory.slice(0, visibleInventoryCount).map((item, index) => {
                            const itemType = (item.type || 'misc').toLowerCase();
                            const showHealPanel = healPanel?.itemName === item.name;
                            const qty = item.quantity || 1;
                            const isLow = qty <= 2;
                            const isEquippable = EQUIPPABLE_TYPES.includes(itemType);
                            const isEquipped = isEquippable && equippedItems.includes(item.name);
                            const typeColor = getTypeColor(itemType);

                            // Collapsed tile — tap to expand into the full editor row below
                            if (expandedItem !== item.name) {
                                return (
                                    <button
                                        key={`${item.name}-${index}`}
                                        className="detail-tile"
                                        onClick={() => setExpandedItem(item.name)}
                                        title={`${item.name} — tap to manage`}
                                        style={{ cursor: 'pointer', borderTop: `3px solid ${typeColor}`, position: 'relative' }}
                                    >
                                        <span style={{
                                            position: 'absolute', top: '6px', right: '6px',
                                            padding: '1px 6px', borderRadius: '8px',
                                            background: typeColor, color: 'white',
                                            fontSize: '9px', fontWeight: 'bold', textTransform: 'capitalize'
                                        }}>
                                            {itemType}
                                        </span>
                                        <div style={{
                                            fontWeight: 'bold', fontSize: '13px', marginTop: '8px', maxWidth: '100%',
                                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                                        }}>
                                            {item.name}
                                        </div>
                                        <div style={{ fontSize: '18px', fontWeight: 'bold', color: isLow ? '#f44336' : 'inherit' }}>
                                            {qty}×
                                        </div>
                                        {isEquipped && (
                                            <span style={{ fontSize: '10px', fontWeight: 'bold', color: 'var(--tone-green-text)' }}>✓ Equipped</span>
                                        )}
                                    </button>
                                );
                            }

                            // Expanded tile — spans the full grid width, shows the full editor row
                            return (
                                <div
                                    key={`${item.name}-${index}`}
                                    className="detail-tile inventory-item-card"
                                    style={{
                                        gridColumn: '1 / -1',
                                        alignItems: 'stretch',
                                        textAlign: 'left',
                                        gap: '8px',
                                        borderTop: `3px solid ${typeColor}`
                                    }}
                                >
                                    {/* Main row: item info + quantity controls */}
                                    <div className="inventory-main-row" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    {/* Item Info */}
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontWeight: 'bold', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                            {item.name}
                                            <span style={{
                                                padding: '2px 6px',
                                                background: typeColor,
                                                color: 'white',
                                                borderRadius: '10px',
                                                fontSize: '10px',
                                                textTransform: 'capitalize'
                                            }}>
                                                {itemType}
                                            </span>
                                            <button
                                                onClick={() => setDetailModal({ show: true, type: 'item', name: item.name, data: { type: item.type, price: item.price, effect: item.effect } })}
                                                title={`View ${item.name} details`}
                                                aria-label={`View details for ${item.name}`}
                                                style={{ background: 'none', border: '1px solid var(--border-medium)', borderRadius: '50%', width: '20px', height: '20px', fontSize: '11px', cursor: 'pointer', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: 0, flexShrink: 0 }}
                                            >ℹ</button>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setExpandedItem(null)}
                                        title="Collapse"
                                        aria-label={`Collapse ${item.name}`}
                                        style={{ background: 'none', border: '1px solid var(--border-medium)', borderRadius: '50%', width: '24px', height: '24px', fontSize: '11px', cursor: 'pointer', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: 0, flexShrink: 0 }}
                                    >▲</button>

                                    {/* Quantity Controls */}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, flexWrap: 'wrap' }}>
                                        <button
                                            onClick={() => handleRemoveItem(item.name)}
                                            className="quantity-btn"
                                            style={{
                                                width: '28px',
                                                height: '28px',
                                                borderRadius: '4px',
                                                cursor: 'pointer',
                                                fontSize: '16px',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center'
                                            }}
                                        >
                                            −
                                        </button>
                                        <input
                                            type="number"
                                            value={item._editing ? '' : (item.quantity || 1)}
                                            onChange={(e) => handleSetQuantity(item.name, e.target.value)}
                                            onBlur={() => handleQuantityBlur(item.name)}
                                            min="1"
                                            max="9999"
                                            aria-label={`Quantity of ${item.name}`}
                                            title={(item.quantity || 1) <= 1 ? 'Last one!' : (item.quantity || 1) <= 2 ? 'Running low' : undefined}
                                            style={{
                                                width: '50px',
                                                textAlign: 'center',
                                                padding: '4px',
                                                border: `1px solid ${(item.quantity || 1) <= 1 ? '#f44336' : (item.quantity || 1) <= 2 ? '#ff9800' : 'var(--border-medium)'}`,
                                                borderRadius: '4px',
                                                fontSize: '14px',
                                                fontWeight: 'bold',
                                                background: 'var(--input-bg)',
                                                color: (item.quantity || 1) <= 1 ? '#f44336' : (item.quantity || 1) <= 2 ? '#ff9800' : 'var(--text-primary)'
                                            }}
                                        />
                                        <button
                                            onClick={() => handleAddItem(item.name, item, 1)}
                                            className="quantity-btn"
                                            style={{
                                                width: '28px',
                                                height: '28px',
                                                borderRadius: '4px',
                                                cursor: 'pointer',
                                                fontSize: '16px',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center'
                                            }}
                                        >
                                            +
                                        </button>
                                        <button
                                            onClick={() => handleUseItem(item.name)}
                                            style={{
                                                padding: '4px 8px',
                                                background: '#ff9800',
                                                color: 'white',
                                                border: 'none',
                                                borderRadius: '4px',
                                                cursor: 'pointer',
                                                fontSize: '13px',
                                                fontWeight: 'bold'
                                            }}
                                            title={`Use one ${item.name}`}
                                        >
                                            Use
                                        </button>
                                        {EQUIPPABLE_TYPES.includes(itemType) && (() => {
                                            const isEquipped = equippedItems.includes(item.name);
                                            return (
                                                <button
                                                    onClick={() => isEquipped ? unequipItem(item.name) : equipItem(item.name)}
                                                    style={{
                                                        padding: '4px 8px',
                                                        background: isEquipped ? '#2e7d32' : '#546e7a',
                                                        color: 'white',
                                                        border: 'none',
                                                        borderRadius: '4px',
                                                        cursor: 'pointer',
                                                        fontSize: '12px',
                                                        fontWeight: 'bold',
                                                        whiteSpace: 'nowrap'
                                                    }}
                                                    title={isEquipped ? 'Click to unequip' : 'Equip this item'}
                                                >
                                                    {isEquipped ? 'Equipped ✓' : 'Equip ↑'}
                                                </button>
                                            );
                                        })()}
                                        <button
                                            onClick={() => handleDeleteItem(item.name)}
                                            style={{
                                                padding: '4px 8px',
                                                background: '#f44336',
                                                color: 'white',
                                                border: 'none',
                                                borderRadius: '4px',
                                                cursor: 'pointer',
                                                fontSize: '13px'
                                            }}
                                        >
                                            ✕
                                        </button>
                                    </div>
                                    </div>{/* end main row */}

                                    {/* Stat boost panel — shown for stat-modifying items */}
                                    {statBoostPanel?.itemName === item.name && (
                                        <div style={{
                                            padding: '10px 12px',
                                            background: 'var(--input-bg)',
                                            borderRadius: '6px',
                                            border: '1px solid #ff9800',
                                            display: 'flex',
                                            flexWrap: 'wrap',
                                            gap: '8px',
                                            alignItems: 'center'
                                        }}>
                                            <select aria-label="Pokémon to boost"
                                                value={boostTargetId}
                                                onChange={(e) => setBoostTargetId(e.target.value)}
                                                style={{
                                                    flex: 1,
                                                    minWidth: '120px',
                                                    padding: '6px 8px',
                                                    borderRadius: '4px',
                                                    border: '1px solid var(--border-medium)',
                                                    background: 'var(--input-bg)',
                                                    color: 'var(--text-primary)',
                                                    fontSize: '13px'
                                                }}
                                            >
                                                <option value="">— Pick Pokémon —</option>
                                                {party.map(p => (
                                                    <option key={p.id} value={String(p.id)}>
                                                        {p.name || p.species}
                                                    </option>
                                                ))}
                                            </select>
                                            <span style={{
                                                padding: '6px 8px',
                                                borderRadius: '4px',
                                                border: '1px solid var(--border-medium)',
                                                background: 'var(--input-bg)',
                                                color: 'var(--text-primary)',
                                                fontSize: '13px',
                                                fontWeight: 'bold',
                                                whiteSpace: 'nowrap'
                                            }}>
                                                {statBoostPanel.stat === 'random'
                                                    ? `Random stat ${statBoostPanel.delta > 0 ? '+' : ''}${statBoostPanel.delta} (temporary)`
                                                    : `${statBoostPanel.stat.toUpperCase()} ${statBoostPanel.delta > 0 ? '+' : ''}${statBoostPanel.delta} (${statBoostPanel.isPermanent ? 'permanent' : 'temporary — removable'})`}
                                            </span>
                                            <button
                                                onClick={handleApplyStatBoost}
                                                style={{
                                                    padding: '6px 12px',
                                                    background: '#ff9800',
                                                    color: 'white',
                                                    border: 'none',
                                                    borderRadius: '4px',
                                                    cursor: 'pointer',
                                                    fontSize: '12px',
                                                    fontWeight: 'bold'
                                                }}
                                            >
                                                Apply
                                            </button>
                                            <button
                                                onClick={() => setStatBoostPanel(null)}
                                                style={{
                                                    padding: '6px 10px',
                                                    background: '#9e9e9e',
                                                    color: 'white',
                                                    border: 'none',
                                                    borderRadius: '4px',
                                                    cursor: 'pointer',
                                                    fontSize: '12px'
                                                }}
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    )}

                                    {/* Heal panel — shown for healing/berry items */}
                                    {showHealPanel && (
                                        <div style={{
                                            padding: '10px 12px',
                                            background: 'var(--input-bg)',
                                            borderRadius: '6px',
                                            border: '1px solid #4caf50',
                                            display: 'flex',
                                            flexWrap: 'wrap',
                                            gap: '8px',
                                            alignItems: 'center'
                                        }}>
                                            <select aria-label="Pokémon to heal"
                                                value={healTargetId}
                                                onChange={(e) => setHealTargetId(e.target.value)}
                                                style={{
                                                    flex: 1,
                                                    minWidth: '120px',
                                                    padding: '6px 8px',
                                                    borderRadius: '4px',
                                                    border: '1px solid var(--border-medium)',
                                                    background: 'var(--input-bg)',
                                                    color: 'var(--text-primary)',
                                                    fontSize: '13px'
                                                }}
                                            >
                                                <option value="">— Pick Pokémon —</option>
                                                {party.map(p => {
                                                    const maxHP = calculatePokemonHP(p);
                                                    const currentHP = Math.max(0, maxHP - (p.currentDamage || 0));
                                                    return (
                                                        <option key={p.id} value={String(p.id)}>
                                                            {p.name || p.species} ({currentHP}/{maxHP} HP)
                                                        </option>
                                                    );
                                                })}
                                            </select>
                                            {(() => {
                                                const invItem = inventory.find(i => i.name.toLowerCase() === healPanel.itemName.toLowerCase());
                                                const formula = parseHealFormula(invItem?.effect || '');
                                                const label = formula.type === 'dice' ? `🎲 ${formula.formula}`
                                                    : formula.type === 'fraction' ? `📊 ${formula.num}/${formula.denom} Max HP`
                                                    : '✨ Status';
                                                return (
                                                    <span style={{
                                                        padding: '6px 8px',
                                                        borderRadius: '4px',
                                                        border: '1px solid var(--border-medium)',
                                                        background: 'var(--input-bg)',
                                                        color: 'var(--text-primary)',
                                                        fontSize: '13px',
                                                        fontWeight: 'bold',
                                                        whiteSpace: 'nowrap'
                                                    }}>
                                                        {label}
                                                    </span>
                                                );
                                            })()}
                                            <button
                                                onClick={handleApplyHeal}
                                                style={{
                                                    padding: '6px 12px',
                                                    background: '#4caf50',
                                                    color: 'white',
                                                    border: 'none',
                                                    borderRadius: '4px',
                                                    cursor: 'pointer',
                                                    fontSize: '12px',
                                                    fontWeight: 'bold'
                                                }}
                                            >
                                                Roll & Apply
                                            </button>
                                            <button
                                                onClick={() => setHealPanel(null)}
                                                style={{
                                                    padding: '6px 10px',
                                                    background: '#9e9e9e',
                                                    color: 'white',
                                                    border: 'none',
                                                    borderRadius: '4px',
                                                    cursor: 'pointer',
                                                    fontSize: '12px'
                                                }}
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}

                {visibleInventoryCount < filteredInventory.length && (
                    <button
                        onClick={() => setVisibleInventoryCount(c => c + PAGE_SIZE)}
                        style={{
                            width: '100%', marginTop: '10px', padding: '10px',
                            borderRadius: '8px', border: '1px solid var(--border-light)',
                            background: 'var(--surface-bg)', color: 'var(--text-primary)',
                            fontSize: '13px', fontWeight: 600, cursor: 'pointer'
                        }}
                    >
                        Show {Math.min(PAGE_SIZE, filteredInventory.length - visibleInventoryCount)} more ({filteredInventory.length - visibleInventoryCount} remaining)
                    </button>
                )}
            </div>
        </div>
    );
};

export default InventoryTab;
