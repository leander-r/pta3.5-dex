// ============================================================
// EXPORT UTILITIES
// ============================================================

import { getActualStats, calculatePokemonHP, resolveMonsterDie } from './dataUtils.js';
import { SPECIAL_FORM_INFO, VALID_SPECIAL_FORMS } from '../data/specialForms.js';
import { validateAvatar } from './avatarUtils.js';
import toast from './toast.js';
import { MONSTER_DICE, POKEMON_FILE_TYPE } from '../data/constants.js';

/**
 * Short "✨ Shiny" / "💠 Tera: Fire" / "🔴 Alpha" tags for a Pokémon.
 * Shared by DataContext's text exports and the print sheet so newer PTA3/GMG
 * fields (shiny, Terastallization, special forms) show up everywhere a
 * Pokémon is exported, not just its own card.
 */
export const getPokemonBadges = (poke) => {
    const badges = [];
    if (poke.isShiny) badges.push('✨ Shiny');
    if (poke.teraType) badges.push(`💠 Tera: ${poke.teraType}`);
    if (poke.specialForm && SPECIAL_FORM_INFO[poke.specialForm]) {
        badges.push(`${SPECIAL_FORM_INFO[poke.specialForm].icon} ${SPECIAL_FORM_INFO[poke.specialForm].label}`);
    }
    return badges;
};

/**
 * Copy text to the clipboard, reporting the real outcome to the user.
 * Falls back to execCommand where the async Clipboard API is missing or refused.
 * @returns {Promise<boolean>} whether the text was copied
 */
export const copyToClipboard = async (text, successMessage = 'Copied to clipboard!') => {
    let copied = false;
    try {
        await navigator.clipboard.writeText(text);
        copied = true;
    } catch {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        document.body.appendChild(textArea);
        textArea.select();
        try {
            copied = document.execCommand('copy');
        } catch {}
        document.body.removeChild(textArea);
    }
    if (copied) toast.success(successMessage);
    else toast.error('Could not copy to clipboard.');
    return copied;
};

/**
 * Hand a JSON export to the user: through the share sheet on touch devices that can share
 * the file, as a download everywhere else or if sharing fails.
 * @returns {Promise<boolean>} false if the user closed the share sheet
 */
export const shareOrDownloadJson = async (data, filename, title) => {
    const blob = new Blob([typeof data === 'string' ? data : JSON.stringify(data, null, 2)], { type: 'application/json' });

    // Desktop browsers can share too, but there a download is what people expect
    if (window.matchMedia?.('(pointer: coarse)').matches && navigator.share && navigator.canShare) {
        try {
            const file = new File([blob], filename, { type: blob.type });
            if (navigator.canShare({ files: [file] })) {
                await navigator.share({ files: [file], title });
                return true;
            }
        } catch (err) {
            if (err?.name === 'AbortError') return false;
        }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    return true;
};

/**
 * Download card as image using html2canvas
 * Throws an error with card text attached if export fails, so callers can handle the fallback UX.
 */
export const downloadCardAsImage = async (cardId, filename) => {
    const card = document.getElementById(cardId);
    if (!card) {
        toast.error('Card element not found. Please try again.');
        return;
    }

    try {
        // Bundled with the app and only loaded on first export
        const { default: html2canvas } = await import('html2canvas');
        await captureCard(card, filename, html2canvas);
    } catch (err) {
        console.error('Error loading html2canvas:', err);
        const exportErr = new Error('Image export failed.');
        exportErr.cardText = card.innerText;
        throw exportErr;
    }
};

/**
 * Fetch a cross-origin image as a data URL using the Fetch API.
 * fetch() with cache:'no-store' bypasses any cached non-CORS response.
 * Resolves to null if the request fails (e.g. server blocks CORS).
 */
const imgToDataURL = async (src) => {
    try {
        const resp = await fetch(src, { mode: 'cors', cache: 'no-store' });
        if (!resp.ok) return null;
        const blob = await resp.blob();
        return await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload  = (e) => resolve(e.target.result);
            reader.onerror = ()  => resolve(null);
            reader.readAsDataURL(blob);
        });
    } catch {
        return null; // CORS blocked or network error
    }
};

/**
 * Helper function to capture card as image
 */
const captureCard = async (card, filename, html2canvas) => {
    // Pre-convert any external <img> srcs to data URLs before html2canvas runs.
    // html2canvas cannot read cross-origin images (e.g. Pokémon Showdown sprites)
    // due to browser CORS restrictions, so we do the fetch ourselves first.
    const externalImgs = Array.from(card.querySelectorAll('img[src]'))
        .filter(img => img.src && !img.src.startsWith('data:'));

    const swapped = [];
    await Promise.all(externalImgs.map(async (img) => {
        let dataUrl = await imgToDataURL(img.src);
        if (!dataUrl) {
            // Pokémon Showdown CDN has no CORS headers.
            // Extract the species slug from the Showdown URL and look up the sprite
            // via the PokeAPI REST endpoint (by name, so IDs never mismatch).
            const slug = img.src.match(/play\.pokemonshowdown\.com\/sprites\/gen5\/([^.]+)\.png/)?.[1];
            if (slug) {
                try {
                    const apiResp = await fetch(`https://pokeapi.co/api/v2/pokemon/${slug}`, { cache: 'no-store' });
                    if (apiResp.ok) {
                        const apiData = await apiResp.json();
                        const spriteSrc = apiData.sprites?.front_default;
                        if (spriteSrc) dataUrl = await imgToDataURL(spriteSrc);
                    }
                } catch { /* ignore — custom/homebrew species won't be in PokeAPI */ }
            }
        }
        if (dataUrl) {
            swapped.push({ img, original: img.src });
            img.src = dataUrl;
        }
    }));

    // Yield two animation frames so the browser repaints with the swapped data-URL srcs
    // before html2canvas clones the DOM for capture.
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

    try {
        const canvas = await html2canvas(card, {
            backgroundColor: '#ffffff',
            scale: 2,
            useCORS: false,   // not needed — all imgs are now data URLs
            allowTaint: false,
            logging: false,
            onclone: (clonedDoc) => {
                const clonedCard = clonedDoc.getElementById(card.id);
                if (clonedCard) {
                    clonedCard.style.fontFamily = 'Segoe UI, Arial, sans-serif';
                }
            }
        });

        const link = document.createElement('a');
        link.download = `${filename}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
    } catch (err) {
        console.error('Error capturing card:', err);
        toast.error('Error creating image. Try right-clicking the card and using "Save image as..." or take a screenshot.');
    } finally {
        // Restore original srcs so the modal preview still shows sprites
        for (const { img, original } of swapped) {
            img.src = original;
        }
    }
};

/** True when an export carries this app's own file type, so can't be from pta-dex or pta3-dex. */
export const isOwnPokemonExport = (json) => {
    try { return JSON.parse(json)?.type === POKEMON_FILE_TYPE; } catch { return false; }
};

/**
 * Export single Pokemon as JSON for trading/sharing
 */
export const exportSinglePokemon = (pokemon) => {
    // Create a clean export without the id (will be regenerated on import)
    const { id, ...pokemonData } = pokemon;

    const exportData = {
        type: POKEMON_FILE_TYPE,
        pokemon: {
            ...pokemonData,
            // Ensure all important fields are included
            name: pokemon.name || pokemon.species || 'Unknown',
            species: pokemon.species || 'Unknown',

            types: pokemon.types || ['Normal'],
            nature: pokemon.nature || 'Hardy',
            abilities: pokemon.abilities || [],
            moves: pokemon.moves || [],
            baseStats: pokemon.baseStats || { hp: 10, atk: 10, def: 10, satk: 10, sdef: 10, spd: 10 },
            statBonuses: pokemon.statBonuses || { atk: 0, def: 0, satk: 0, sdef: 0, spd: 0 },
            currentDamage: pokemon.currentDamage || 0,
            gender: pokemon.gender || '',
            avatar: pokemon.avatar || ''
        },
        exportedAt: new Date().toISOString(),
        version: '1.0',
        _m: { c: 'leander_rsr', h: '6c65616e6465725f727372' }
    };

    const dataStr = JSON.stringify(exportData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const pokeName = (pokemon.name || pokemon.species || 'pokemon').replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
    a.download = `pokemon-${pokeName}.json`;
    a.click();
    URL.revokeObjectURL(url);
};

// ============================================================
// SECURITY UTILITIES FOR IMPORT
// ============================================================

/**
 * Maximum allowed sizes for import security
 */
const IMPORT_LIMITS = {
    MAX_FILE_SIZE: 100 * 1024, // 100KB max file size
    MAX_STRING_LENGTH: 200, // Max length for name, species, etc.
    MAX_NOTES_LENGTH: 2000, // Max length for notes field
    MAX_AVATAR_LENGTH: 50 * 1024, // 50KB max for avatar data URL
    MAX_MOVES: 6, // Max moves a Pokemon can have (PTA3: 6-move cap)
    MAX_ABILITIES: 5, // Max abilities
    MAX_SKILLS: 20, // Max Pokemon skills

    // PTA3 gives species a fixed stat block straight from the Pokédex rather than
    // a small 1-14 allocation, so ATK/DEF/SATK/SDEF/SPD and HP need very different
    // ceilings: non-HP stats top out in the low 20s (pokedex.min.json p99 ≈ 16),
    // while HP legitimately reaches the thousands for raid-boss/Titan-tier entries.
    MAX_STAT: 30, // Max ATK/DEF/SATK/SDEF/SPD value
    MAX_HP_STAT: 5000, // Max HP value
};

/**
 * Valid genders (strict - no homebrew needed for genders)
 */
const VALID_GENDERS = ['', 'male', 'female', 'genderless'];

/**
 * Sanitize a string by removing HTML tags and limiting length
 */
const sanitizeString = (str, maxLength = IMPORT_LIMITS.MAX_STRING_LENGTH) => {
    if (typeof str !== 'string') return '';
    // Remove HTML tags
    let clean = str.replace(/<[^>]*>/g, '');
    // Remove potential script injection patterns
    clean = clean.replace(/javascript:/gi, '');
    clean = clean.replace(/on\w+=/gi, '');
    // Trim and limit length
    return clean.trim().substring(0, maxLength);
};

/**
 * Sanitize a type string - allows homebrew types but sanitizes them
 */
const sanitizeType = (type) => {
    if (typeof type !== 'string') return 'Normal';
    const sanitized = sanitizeString(type, 30);
    return sanitized || 'Normal';
};

/**
 * Sanitize a nature string - allows homebrew natures but sanitizes them
 */
const sanitizeNature = (nature) => {
    if (typeof nature !== 'string') return 'Hardy';
    const sanitized = sanitizeString(nature, 30);
    return sanitized || 'Hardy';
};

/**
 * Validate and clamp a number within a range
 */
const clampNumber = (value, min, max, defaultValue = min) => {
    if (typeof value !== 'number' || isNaN(value)) return defaultValue;
    return Math.max(min, Math.min(max, Math.floor(value)));
};

/**
 * Validate a stats object. HP is clamped against its own (much higher) ceiling
 * since PTA3 species HP is a fixed Pokédex value, not a small allocated stat.
 */
const validateStats = (stats, maxValue, maxHp = maxValue) => {
    const defaultStats = { hp: 10, atk: 10, def: 10, satk: 10, sdef: 10, spd: 10 };
    if (!stats || typeof stats !== 'object') return defaultStats;

    return {
        hp: clampNumber(stats.hp, 1, maxHp, 10),
        atk: clampNumber(stats.atk, 1, maxValue, 10),
        def: clampNumber(stats.def, 1, maxValue, 10),
        satk: clampNumber(stats.satk, 1, maxValue, 10),
        sdef: clampNumber(stats.sdef, 1, maxValue, 10),
        spd: clampNumber(stats.spd, 1, maxValue, 10)
    };
};

/**
 * Validate a permanent stat bonus object (e.g. Breeder's Natural Edge, Evolver's Peak Form).
 * Never includes HP — those features don't touch it.
 */
const validateStatBonuses = (bonuses) => {
    const defaults = { atk: 0, def: 0, satk: 0, sdef: 0, spd: 0 };
    if (!bonuses || typeof bonuses !== 'object') return defaults;

    return {
        atk: clampNumber(bonuses.atk, -10, 10, 0),
        def: clampNumber(bonuses.def, -10, 10, 0),
        satk: clampNumber(bonuses.satk, -10, 10, 0),
        sdef: clampNumber(bonuses.sdef, -10, 10, 0),
        spd: clampNumber(bonuses.spd, -10, 10, 0)
    };
};

/**
 * Validate and sanitize a move object
 * Allows homebrew moves with custom types/categories while sanitizing all text
 */
const validateMove = (move) => {
    if (!move || typeof move !== 'object') return null;

    // For category, prefer standard values but allow homebrew
    let category = sanitizeString(move.category || '', 30);
    if (!category || !['Physical', 'Special', 'Status', 'Style'].includes(category)) {
        // If it's a non-standard category, keep it (homebrew) but sanitize
        category = category || 'Physical';
    }

    // Normalize frequency to PTA3 values
    const rawFreq = sanitizeString(move.frequency || '', 30);
    let frequency = rawFreq;
    if (rawFreq && !['At-Will', '3/day', '1/day'].includes(rawFreq)) {
        // Map legacy strings to PTA3
        if (/at.will/i.test(rawFreq)) frequency = 'At-Will';
        else if (/battle.+2|2.+battle|3.+day/i.test(rawFreq)) frequency = '3/day';
        else if (/battle.+1|1.+battle|1.+day/i.test(rawFreq)) frequency = '1/day';
        // else keep as-is (homebrew frequency)
    }

    return {
        name: sanitizeString(move.name || 'Unknown Move', 50),
        type: sanitizeType(move.type), // Allows homebrew types
        category,
        damage: sanitizeString(move.damage || '', 30),
        frequency,
        range: sanitizeString(move.range || '', 50),
        effect: sanitizeString(move.effect || '', 1000),
        description: sanitizeString(move.description || '', 1000), // Allow move descriptions
    };
};

/**
 * Validate and sanitize a Pokemon skill object
 */
const validatePokemonSkill = (skill) => {
    if (!skill || typeof skill !== 'object') return null;

    return {
        name: sanitizeString(skill.name || 'Unknown', 50),
        value: clampNumber(skill.value, 1, 10, 2)
    };
};

/**
 * Import single Pokemon from JSON data with full validation
 * Returns the Pokemon object if valid, null otherwise
 */
export const importSinglePokemon = (jsonData) => {
    try {
        // Check raw data size before parsing
        if (typeof jsonData === 'string') {
            if (jsonData.length > IMPORT_LIMITS.MAX_FILE_SIZE) {
                throw new Error('File too large. Maximum size is 100KB.');
            }
        }

        let data;
        if (typeof jsonData === 'string') {
            data = JSON.parse(jsonData);
        } else {
            data = jsonData;
        }

        // Validate that this is a Pokemon export
        if (!data || typeof data !== 'object') {
            throw new Error('Invalid data format');
        }

        // 'pta-pokemon' is what this app used to write, and what pta-dex and pta3-dex still write
        if (data.type !== POKEMON_FILE_TYPE && data.type !== 'pta-pokemon') {
            throw new Error('Invalid Pokemon file format. Expected a PTA3.5 Dex Pokemon export.');
        }

        if (!data.pokemon || typeof data.pokemon !== 'object') {
            throw new Error('Missing or invalid Pokemon data');
        }

        const pokemon = data.pokemon;

        // Validate and sanitize types array (allows homebrew types)
        let types = ['Normal'];
        if (Array.isArray(pokemon.types)) {
            types = pokemon.types
                .map(t => sanitizeType(t))
                .filter(t => t && t.length > 0)
                .slice(0, 3); // Allow up to 3 types for homebrew
            if (types.length === 0) types = ['Normal'];
        }

        // Validate and sanitize abilities array
        let abilities = [];
        if (Array.isArray(pokemon.abilities)) {
            abilities = pokemon.abilities
                .filter(a => typeof a === 'string')
                .map(a => sanitizeString(a, 50))
                .filter(a => a.length > 0)
                .slice(0, IMPORT_LIMITS.MAX_ABILITIES);
        }

        // Validate and sanitize moves array
        let moves = [];
        if (Array.isArray(pokemon.moves)) {
            moves = pokemon.moves
                .map(validateMove)
                .filter(m => m !== null)
                .slice(0, IMPORT_LIMITS.MAX_MOVES);
        }

        // Validate and sanitize Pokemon skills
        let pokemonSkills = [];
        if (Array.isArray(pokemon.pokemonSkills)) {
            pokemonSkills = pokemon.pokemonSkills
                .map(validatePokemonSkill)
                .filter(s => s !== null)
                .slice(0, IMPORT_LIMITS.MAX_SKILLS);
        }

        // Validate gender
        const gender = VALID_GENDERS.includes(pokemon.gender) ? pokemon.gender : '';

        // Validate nature (allows homebrew natures)
        const nature = sanitizeNature(pokemon.nature);

        // Validate special form (Alpha/Totem/Titan/Shadow/Purified) against the known list —
        // this drives game logic (stat/damage adjustments), so no homebrew passthrough here.
        const specialForm = VALID_SPECIAL_FORMS.includes(pokemon.specialForm) ? pokemon.specialForm : null;
        const specialFormDefStat = ['def', 'sdef'].includes(pokemon.specialFormDefStat) ? pokemon.specialFormDefStat : 'def';

        // Create a new Pokemon with sanitized data and a fresh ID
        const importedPokemon = {
            id: Date.now() + Math.random(),
            name: sanitizeString(pokemon.name || pokemon.species || 'Unknown'),
            species: sanitizeString(pokemon.species || 'Unknown'),

            types,
            nature,
            abilities,
            ability: sanitizeString(pokemon.ability || '', 50),
            ability2: sanitizeString(pokemon.ability2 || '', 50),
            ability3: sanitizeString(pokemon.ability3 || '', 50),
            moves,
            baseStats: validateStats(pokemon.baseStats, IMPORT_LIMITS.MAX_STAT, IMPORT_LIMITS.MAX_HP_STAT),
            monsterDie: MONSTER_DICE.includes(pokemon.monsterDie) ? pokemon.monsterDie : null,
            accuracyMods: pokemon.accuracyMods && typeof pokemon.accuracyMods === 'object'
                ? Object.fromEntries(['atk', 'satk', 'eff'].map(k => [k, clampNumber(pokemon.accuracyMods[k], -20, 20, 0)]))
                : null,
            passives: (Array.isArray(pokemon.passives) ? pokemon.passives : [])
                .filter(p => typeof p === 'string').map(p => sanitizeString(p, 50)).filter(Boolean).slice(0, 20),
            statBonuses: validateStatBonuses(pokemon.statBonuses),
            currentDamage: clampNumber(pokemon.currentDamage, 0, 9999, 0),
            gender,
            avatar: validateAvatar(pokemon.avatar, IMPORT_LIMITS.MAX_AVATAR_LENGTH),
            pokemonSkills,
            regionalForm: pokemon.regionalForm ? sanitizeString(String(pokemon.regionalForm), 30) : null,
            heldItem: sanitizeString(pokemon.heldItem || '', 50),
            notes: sanitizeString(pokemon.notes || '', IMPORT_LIMITS.MAX_NOTES_LENGTH),
            isShiny: pokemon.isShiny === true,
            teraType: pokemon.teraType ? sanitizeType(pokemon.teraType) : '',
            specialForm,
            specialFormDefStat,
            // These will be regenerated based on species data
            availableAbilities: [],
            availableLevelUpMoves: []
        };

        return importedPokemon;
    } catch (error) {
        console.error('Error importing Pokemon:', error);
        toast.error(`Import failed: ${error.message}`);
        return null;
    }
};

// The print sheet is built as an HTML string and written into a same-origin window, so
// anything interpolated into it must be escaped (text) or coerced to a number (stats).
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const safeNum = (value, fallback = 0) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
};

/**
 * Generate a printable character sheet as a standalone HTML string.
 * Contains no script: the opener calls print(), because the new window inherits the
 * app's Content-Security-Policy, which blocks inline scripts.
 */
export const generatePrintSheetHTML = (trainer, party) => {
    const genderSymbol = trainer.gender === 'male' ? '♂' : trainer.gender === 'female' ? '♀' : '';
    const classesDisplay = trainer.classes?.length > 0 ? escapeHtml(trainer.classes.join(' / ')) : 'Trainer';
    // PTA3: trainer HP = 20 base + sum of 1d4 milestone rolls
    const maxHP = safeNum(trainer.maxHp, 20) + (trainer.hpRolls || []).reduce((s, v) => s + safeNum(v), 0);

    // PTA3: trainers have 5 stats (no HP stat)
    const statTable = (stats) => `
        <table class="stat-table">
            <thead><tr><th>ATK</th><th>DEF</th><th>SATK</th><th>SDEF</th><th>SPD</th></tr></thead>
            <tbody><tr>
                <td>${safeNum(stats?.atk)}</td><td>${safeNum(stats?.def)}</td>
                <td>${safeNum(stats?.satk)}</td><td>${safeNum(stats?.sdef)}</td><td>${safeNum(stats?.spd)}</td>
            </tr></tbody>
        </table>`;

    const skillsList = (() => {
        if (!trainer.skills) return '';
        if (Array.isArray(trainer.skills)) return escapeHtml(trainer.skills.join(', ')) || '—';
        return escapeHtml(Object.entries(trainer.skills)
            .filter(([, rank]) => rank > 0)
            .map(([name, rank]) => rank === 2 ? `${name} (★★)` : name)
            .join(', ')) || '—';
    })();

    const featuresList = escapeHtml((trainer.features || [])
        .map(f => (typeof f === 'object' ? f.name || 'Unknown' : f))
        .filter(Boolean).join(', ')) || '—';

    const badgeCount = trainer.badges?.length || 0;
    const honors = safeNum(trainer.honors);
    const equippedList = escapeHtml((trainer.equippedItems || []).join(', ')) || '—';

    const partyCards = (party || []).map(poke => {
        const sp = poke.species && poke.species !== poke.name ? ` (${escapeHtml(poke.species)})` : '';
        const types = escapeHtml((poke.types || []).join(' / ')) || '—';
        const pokeMaxHP = safeNum(calculatePokemonHP(poke));
        const abilities = escapeHtml([poke.ability, poke.ability2, poke.ability3].filter(Boolean).join(', ')) || '—';
        const movesRows = (poke.moves || []).map(m =>
            `<tr><td>${escapeHtml(m.name || '?')}</td><td>${escapeHtml(m.type || '?')}</td><td>${escapeHtml(m.category || '?')}</td><td>${escapeHtml(resolveMonsterDie(m.damage, poke.monsterDie) || '—')}</td><td>${escapeHtml(m.frequency || '—')}</td></tr>`
        ).join('') || '<tr><td colspan="5" style="color:#999;">No moves</td></tr>';
        const badges = getPokemonBadges(poke);
        const badgesHtml = badges.length > 0
            ? `<span class="poke-badges">${badges.map(b => `<span class="badge-pill">${escapeHtml(b)}</span>`).join('')}</span>`
            : '';

        return `
        <div class="poke-card">
            <div class="poke-header">
                <strong>${escapeHtml(poke.name || poke.species || 'Unknown')}${sp}</strong>
                <span>${types} · Max HP: ${pokeMaxHP}${badgesHtml}</span>
            </div>
            <p style="margin:4px 0;font-size:12px;"><strong>Nature:</strong> ${escapeHtml(poke.nature || 'Hardy')} &nbsp; <strong>Abilities:</strong> ${abilities}</p>
            ${statTable({ ...getActualStats(poke), hp: pokeMaxHP })}
            <table class="move-table">
                <thead><tr><th>Move</th><th>Type</th><th>Cat.</th><th>Damage</th><th>Frequency</th></tr></thead>
                <tbody>${movesRows}</tbody>
            </table>
        </div>`;
    }).join('');

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(trainer.name || 'Trainer')} — PTA Character Sheet</title>
<style>
    *, *::before, *::after { box-sizing: border-box; }
    body {
        font-family: 'Segoe UI', Arial, sans-serif;
        font-size: 13px;
        line-height: 1.4;
        color: #1a1a2e;
        background: #fff;
        margin: 0;
        padding: 0;
    }
    .page {
        max-width: 800px;
        margin: 0 auto;
        padding: 15mm;
    }
    h1 { font-size: 22px; margin: 0 0 4px; }
    /* Browsers leave out background colours when printing, which made the white table headers invisible */
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    h2 { font-size: 16px; margin: 14px 0 6px; border-bottom: 2px solid #f5a623; padding-bottom: 3px; color: #333; }
    h3 { font-size: 14px; margin: 0 0 4px; }
    p { margin: 4px 0; }
    .trainer-header { margin-bottom: 12px; }
    .trainer-meta { color: #555; font-size: 12px; margin-top: 2px; }
    .stat-table, .move-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 12px;
        margin: 6px 0;
    }
    .stat-table th, .stat-table td,
    .move-table th, .move-table td {
        border: 1px solid #ccc;
        padding: 4px 7px;
        text-align: center;
    }
    .stat-table th, .move-table th {
        background: #f5a623;
        color: #fff;
        font-weight: 700;
    }
    .move-table td:first-child { text-align: left; }
    .info-row { display: flex; gap: 20px; flex-wrap: wrap; margin: 6px 0; font-size: 12px; }
    .info-row span { white-space: nowrap; }
    .poke-card {
        border: 1px solid #ddd;
        border-radius: 8px;
        padding: 12px 14px;
        margin-bottom: 12px;
        page-break-inside: avoid;
    }
    .poke-header {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        flex-wrap: wrap;
        gap: 6px;
        margin-bottom: 6px;
    }
    .poke-header strong { font-size: 15px; }
    .poke-header span { font-size: 12px; color: #555; }
    .badge-count { display: inline-block; background: #f5a623; color: #fff; border-radius: 12px; padding: 1px 10px; font-weight: 700; font-size: 12px; }
    .poke-badges { display: inline-flex; gap: 4px; margin-left: 6px; }
    .badge-pill { display: inline-block; background: #eee; border: 1px solid #ccc; border-radius: 10px; padding: 1px 8px; font-size: 11px; font-weight: 600; color: #333; white-space: nowrap; }
    @media print {
        body { font-size: 12px; }
        .page { padding: 10mm; max-width: 100%; }
        .poke-card { page-break-inside: avoid; }
        h2 { color: #000; border-bottom-color: #ccc; }
    }
</style>
</head>
<body>
<div class="page">

    <div class="trainer-header">
        <h1>${escapeHtml(trainer.name || 'Unnamed')} ${genderSymbol}</h1>
        <div class="trainer-meta">Level ${safeNum(trainer.level)} ${classesDisplay} · ${honors} Honors</div>
    </div>

    <h2>Trainer Stats</h2>
    <p style="font-size:12px;margin-bottom:6px;">Max HP: <strong>${maxHP}</strong></p>
    ${statTable(trainer.stats)}

    <div class="info-row">
        <span><strong>Money:</strong> ₽${safeNum(trainer.money).toLocaleString()}</span>
        <span><strong>Badges:</strong> <span class="badge-count">${badgeCount}</span></span>
        ${trainer.age ? `<span><strong>Age:</strong> ${escapeHtml(trainer.age)}</span>` : ''}
    </div>

    <h2>Features</h2>
    <p>${featuresList}</p>

    <h2>Skills</h2>
    <p>${skillsList}</p>

    <h2>Equipped Items</h2>
    <p>${equippedList}</p>

    <h2>Party (${(party || []).length}/6)</h2>
    ${partyCards || '<p style="color:#999;">No Pokémon in party.</p>'}

    <p style="text-align:center;font-size:11px;color:#aaa;margin-top:20px;">
        Generated by PTA3.5 Dex · ${new Date().toLocaleDateString()}
    </p>
</div>
</body>
</html>`;
};

/**
 * Copy Pokemon data to clipboard for easy sharing
 */
export const copyPokemonToClipboard = (pokemon) => {
    // Create a clean export without the id
    const { id, ...pokemonData } = pokemon;

    const exportData = {
        type: POKEMON_FILE_TYPE,
        pokemon: pokemonData,
        exportedAt: new Date().toISOString(),
        version: '1.0'
    };

    return copyToClipboard(JSON.stringify(exportData), `${pokemon.name || pokemon.species || 'Pokemon'} copied to clipboard!`);
};
