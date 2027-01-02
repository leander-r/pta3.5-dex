// ============================================================
// REGIONAL FORM NAMES
// ============================================================
// pta-dex stored a regional Pokémon as species + regionalForm ("Raichu", "Alolan"). The PTA3
// and PTA3.5 books give each one a name of its own ("Raichu (Island)"). Saves copied from
// pta-dex still have the old pair, so this finds the entry they mean.

const PLACES = {
    Alolan: {
        'Island': ['Raichu', 'Exeggutor', 'Rattata', 'Raticate'],
        'Volcanic': ['Marowak', 'Diglett', 'Dugtrio'],
        'Tropical Climate': ['Meowth', 'Persian'],
        'Icy Mountain': ['Sandshrew', 'Sandslash', 'Vulpix', 'Ninetales'],
        'Iron-rich': ['Geodude', 'Graveler', 'Golem'],
        'Oil Polluted': ['Grimer', 'Muk'],
    },
    Galarian: {
        'Cold Climate': ['Meowth'],
        'Urban': ['Zigzagoon', 'Linoone'],
        'Massive Leeks': ["Farfetch'd"],
        'Dead Seas': ['Corsola'],
        'Stone Ruins': ['Yamask'],
        'Iron-rich': ['Stunfisk'],
        'Icy Mountain': ['Mr. Mime', 'Darumaka', 'Darmanitan'],
        'Heavy Pollution': ['Weezing'],
        'Spice Diet': ['Slowpoke', 'Slowbro', 'Slowking'],
        'Forest Glade': ['Ponyta', 'Rapidash'],
        'Remote Isles': ['Articuno', 'Zapdos', 'Moltres'],
    },
    Hisuian: {
        'Antique': ['Voltorb', 'Electrode'],
        'Dark Waters': ['Qwilfish'],
        'Badlands': ['Sneasel'],
        'Ancient': ['Growlithe', 'Arcanine'],
        'High Mountain': ['Lilligant'],
        'Mountainous': ['Avalugg'],
        'Icy Mountain': ['Zorua', 'Zoroark'],
        'Tundra': ['Braviary'],
        'Iron-rich': ['Sliggoo', 'Goodra'],
        'Legend': ['Decidueye', 'Typhlosion', 'Samurott'],
    },
    Paldean: { 'High Ground': ['Wooper'] },
    Night: { 'Night': ['Lycanroc'] },
    Dusk: { 'Dusk': ['Lycanroc'] },
};

const NAMES = {};
Object.entries(PLACES).forEach(([form, places]) => Object.entries(places).forEach(([place, species]) =>
    species.forEach(name => { NAMES[`${form}|${name}`.toLowerCase()] = `${name} (${place})`; })));
// The plain name meant the day form there
NAMES['|lycanroc'] = 'Lycanroc (Day)';

/** All names this table can return; the tests check them against the Pokédex. */
export const REGIONAL_SPECIES_NAMES = Object.values(NAMES);

/** The Pokédex name for a saved Pokémon: "Raichu" + "Alolan" → "Raichu (Island)". */
export const getBookSpecies = (pokemon) =>
    NAMES[`${pokemon?.regionalForm || ''}|${pokemon?.species || ''}`.toLowerCase()] || pokemon?.species || '';
