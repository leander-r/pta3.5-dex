// ============================================================
// EVOLUTION DATA
// ============================================================
// From the "Evolution:" lines of the PTA3.5 Pokédex, using this app's species names.
//
// One family branch per line: "A > B > [method] C". Without brackets a species evolves
// naturally. In brackets, a name ending in "Stone" is an item that is used up; anything else is
// a condition the table checks. Repeat the parent to start another branch.
//
// Every name must exist in pokedex.min.json (src/utils/__tests__/evolutionLine.test.js checks).
const FAMILIES = `
Bulbasaur > Ivysaur > Venusaur
Chikorita > Bayleef > Meganium
Treecko > Grovyle > Sceptile
Turtwig > Grotle > Torterra
Snivy > Servine > Serperior
Chespin > Quilladin > Chesnaught
Rowlet > Dartrix > Decidueye
Dartrix > [Mysterious Circumstances] Decidueye (Legend)
Grookey > Thwackey > Rillaboom
Sprigatito > Floragato > Meowscarada
Charmander > Charmeleon > Charizard
Cyndaquil > Quilava > Typhlosion
Quilava > [Mysterious Circumstances] Typhlosion (Legend)
Torchic > Combusken > Blaziken
Chimchar > Monferno > Infernape
Tepig > Pignite > Emboar
Fennekin > Braixen > Delphox
Litten > Torracat > Incineroar
Scorbunny > Raboot > Cinderace
Fuecoco > Crocalor > Skeledirge
Squirtle > Wartortle > Blastoise
Totodile > Croconaw > Feraligatr
Mudkip > Marshtomp > Swampert
Piplup > Prinplup > Empoleon
Oshawott > Dewott > Samurott
Dewott > [Mysterious Circumstances] Samurott (Legend)
Froakie > Frogadier > Greninja
Popplio > Brionne > Primarina
Sobble > Drizzile > Inteleon
Quaxly > Quaxwell > Quaquaval

Pichu > Pikachu > [Thunder Stone] Raichu
Pikachu > [Thunder Stone; From Island Habitat] Raichu (Island)
Eevee > [Water Stone] Vaporeon
Eevee > [Thunder Stone] Jolteon
Eevee > [Fire Stone] Flareon
Eevee > [Shiny Stone] Espeon
Eevee > [Dusk Stone] Umbreon
Eevee > [Leaf Stone] Leafeon
Eevee > [Ice Stone] Glaceon
Eevee > [Dawn Stone] Sylveon

Blipbug > Dottler > Orbeetle
Caterpie > Metapod > Butterfree
Grubbin > Charjabug > [Thunder Stone] Vikavolt
Scatterbug > Spewpa > Vivillon
Sewaddle > Swadloon > Leavanny
Venipede > Whirlipede > Scolipede
Weedle > Kakuna > Beedrill
Wurmple > Silcoon > Beautifly
Wurmple > Cascoon > Dustox
Combee > [Female] Vespiquen
Cutiefly > Ribombee
Dwebble > Crustle
Joltik > Galvantula
Karrablast > [Interact With a Shelmet] Escavalier
Kricketot > Kricketune
Larvesta > Volcarona
Ledyba > Ledian
Nymble > Lokix
Paras > Parasect
Pineco > Forretress
Rellor > Rabsca
Shelmet > [Interact With a Karrablast] Accelgor
Spinarak > Ariados
Surskit > Masquerain
Tarountula > Spidops
Venonat > Venomoth
Wimpod > Golisopod
Yanma > Yanmega
Burmy > [Female, in Forest or Grassland] Wormadam (Plant Cloak)
Burmy > [Female, in Desert, Mountain or Beach] Wormadam (Sandy Cloak)
Burmy > [Female, in Urban] Wormadam (Trash Cloak)
Burmy > [Male] Mothim
Nincada > Ninjask
Nincada > [Husk Sometimes Left by Evolving to Ninjask] Shedinja
Scyther > [In Urban] Scizor
Scyther > [In Mountainous] Kleavor

Deino > Zweilous > Hydreigon
Impidimp > Morgrem > Grimmsnarl
Pawniard > Bisharp > Kingambit
Zigzagoon (Urban) > Linoone (Urban) > [Night] Obstagoon
Inkay > Malamar
Houndour > Houndoom
Maschiff > Mabosstiff
Meowth (Tropical Climate) > Persian (Tropical Climate)
Murkrow > [Dusk Stone] Honchkrow
Nickit > Thievul
Poochyena > Mightyena
Purrloin > Liepard
Qwilfish (Dark Waters) > Overqwil
Rattata (Island) > [Night] Raticate (Island)
Sneasel > [Night] Weavile
Scraggy > Scrafty
Vullaby > Mandibuzz
Zorua > Zoroark

Axew > Fraxure > Haxorus
Bagon > Shelgon > Salamence
Dratini > Dragonair > Dragonite
Dreepy > Drakloak > Dragapult
Frigibax > Arctibax > Baxcalibur
Gible > Gabite > Garchomp
Goomy > Sliggoo > Goodra
Goomy > [From Iron-rich Wetlands] Sliggoo (Iron-rich) > Goodra (Iron-rich)
Jangmo-o > Hakamo-o > Kommo-o
Swablu > Altaria

Elekid > Electabuzz > Electivire
Magnemite > Magneton > [Thunder Stone] Magnezone
Mareep > Flaaffy > Ampharos
Pawmi > Pawmo > Pawmot
Shinx > Luxio > Luxray
Tynamo > Eelektrik > [Thunder Stone] Eelektross
Blitzle > Zebstrika
Electrike > Manectric
Tadbulb > [Thunder Stone] Bellibolt
Helioptile > [Sun Stone] Heliolisk
Toxel > Toxtricity
Voltorb > Electrode
Voltorb (Antique) > [Leaf Stone] Electrode (Antique)
Wattrel > Kilowattrel
Yamper > Boltund

Cleffa > Clefairy > [Moon Stone] Clefable
Flabébé > Floette > [Shiny Stone] Florges
Tinkatink > Tinkatuff > Tinkaton
Togepi > Togetic > [Shiny Stone] Togekiss
Milcery > Alcremie
Fidough > Dachsbun
Snubbull > Granbull
Spritzee > Aromatisse
Swirlix > Slurpuff

Machop > Machoke > Machamp
Mankey > Primeape > Annihilape
Timburr > Gurdurr > Conkeldurr
Clobbopus > Grapploct
Crabrawler > [Ice Stone] Crabominable
Makuhita > Hariyama
Farfetch'd (Massive Leeks) > Sirfetch'd
Meditite > Medicham
Mienfoo > Mienshao
Riolu > [Day] Lucario
Pancham > Pangoro
Sneasel (Badlands) > [Day] Sneasler
Tyrogue > [Attack > Defense] Hitmonlee
Tyrogue > [Defense > Attack] Hitmonchan
Tyrogue > [Attack = Defense] Hitmontop

Fletchling > Fletchinder > Talonflame
Magby > Magmar > Magmortar
Cubone > Marowak
Cubone > [Night, Raised in Volcanic] Marowak (Volcanic)
Darumaka > Darmanitan
Growlithe > [Fire Stone] Arcanine
Growlithe (Ancient) > [Fire Stone] Arcanine (Ancient)
Numel > Camerupt
Litleo > Pyroar
Pansear > [Fire Stone] Simisear
Ponyta > Rapidash
Sizzlipede > Centiskorch
Slugma > Magcargo
Vulpix > [Fire Stone] Ninetales
Charcadet > [Special Attack > Attack] Armarouge
Charcadet > [Attack > Special Attack] Ceruledge

Rookidee > Corvisquire > Corviknight
Noibat > Noivern

Duskull > Dusclops > Dusknoir
Gastly > Haunter > Gengar
Litwick > Lampent > [Dusk Stone] Chandelure
Corsola (Dead Seas) > Cursola
Drifloon > Drifblim
Greavard > [Night] Houndstone
Misdreavus > [Dusk Stone] Mismagius
Pumpkaboo (Small) > Gourgeist (Small)
Pumpkaboo (Medium) > Gourgeist (Medium)
Pumpkaboo (Large) > Gourgeist (Large)
Phantump > Trevenant
Sandygast > Palossand
Shuppet > Banette
Sinistea > Polteageist
Yamask > Cofagrigus

Bellsprout > Weepinbell > [Leaf Stone] Victreebel
Bounsweet > Steenee > Tsareena
Budew > [Day] Roselia > [Shiny Stone] Roserade
Hoppip > Skiploom > Jumpluff
Seedot > Nuzleaf > [Leaf Stone] Shiftry
Smoliv > Dolliv > Arboliva
Oddish > Gloom > [Leaf Stone] Vileplume
Gloom > [Sun Stone] Bellossom
Bramblin > Brambleghast
Cacnea > Cacturne
Capsakid > [Fire Stone] Scovillain
Cherubi > Cherrim
Cottonee > [Sun Stone] Whimsicott
Ferroseed > Ferrothorn
Fomantis > [Day] Lurantis
Foongus > Amoonguss
Gossifleur > Eldegoss
Morelull > Shiinotic
Pansage > [Leaf Stone] Simisage
Poltchageist > Sinistcha
Shroomish > Breloom
Skiddo > Gogoat
Snover > Abomasnow
Sunkern > [Sun Stone] Sunflora
Tangela > Tangrowth
Applin > [Attack > Special Attack] Flapple
Applin > [Special Attack > Attack] Appletun
Applin > [Attack = Special Attack] Dipplin > Hydrapple
Exeggcute > [Leaf Stone] Exeggutor
Exeggcute > [Leaf Stone; From Island Habitat] Exeggutor (Island)
Petilil > [Sun Stone] Lilligant
Petilil > [Sun Stone; From Mountain Habitat] Lilligant (High Mountain)

Rhyhorn > Rhydon > Rhyperior
Sandile > Krokorok > Krookodile
Trapinch > Vibrava > Flygon
Baltoy > Claydol
Diglett > Dugtrio
Diglett (Volcanic) > Dugtrio (Volcanic)
Drilbur > Excadrill
Gligar > [Night] Gliscor
Golett > Golurk
Hippopotas > Hippowdon
Mudbray > Mudsdale
Phanpy > Donphan
Sandshrew > Sandslash
Silicobra > Sandaconda
Toedscool > Toedscruel
Yamask (Stone Ruins) > Runerigus

Mime Jr. > Mr. Mime
Mime Jr. > [Raised in Icy Mountains] Mr. Mime (Icy Mountain) > Mr. Rime
Spheal > Sealeo > Walrein
Swinub > Piloswine > Mamoswine
Vanillite > Vanillish > Vanilluxe
Cetoddle > [Ice Stone] Cetitan
Cubchoo > Beartic
Darumaka (Icy Mountain) > [Ice Stone] Darmanitan (Icy Mountain)
Sandshrew (Icy Mountain) > [Ice Stone] Sandslash (Icy Mountain)
Smoochum > Jynx
Snom > [Night] Frosmoth
Vulpix (Icy Mountain) > [Ice Stone] Ninetales (Icy Mountain)
Bergmite > Avalugg
Bergmite > [Raised in Mountains] Avalugg (Mountainous)
Snorunt > Glalie
Snorunt > [Dawn Stone; Female] Froslass

Happiny > [Day] Chansey > Blissey
Igglybuff > Jigglypuff > [Moon Stone] Wigglytuff
Lillipup > Herdier > Stoutland
Pidgey > Pidgeotto > Pidgeot
Pidove > Tranquill > Unfezant
Pikipek > Trumbeak > Toucannon
Porygon > Porygon 2 > Porygon-Z
Slakoth > Vigoroth > Slaking
Starly > Staravia > Staraptor
Teddiursa > Ursaring > [Night] Ursaluna
Ursaring > [Night, Unusual Moon] Ursaluna (Blood Moon)
Whismur > Loudred > Exploud
Aipom > Ambipom
Bidoof > Bibarel
Buneary > Lopunny
Bunnelby > Diggersby
Deerling > Sawsbuck
Doduo > Dodrio
Dunsparce > Dudunsparce
Girafarig > Farigiraf
Glameow > Purugly
Hoothoot > Noctowl
Lechonk > Oinkologne
Lechonk > [Female] Oinkologne (Female)
Lickitung > Lickilicky
Meowth > Persian
Minccino > [Shiny Stone] Cinccino
Munchlax > Snorlax
Patrat > Watchog
Rattata > Raticate
Rufflet > Braviary
Rufflet > [From Tundra] Braviary (Tundra)
Sentret > Furret
Skitty > [Moon Stone] Delcatty
Skwovet > Greedent
Spearow > Fearow
Stantler > Wyrdeer
Stufful > Bewear
Taillow > Swellow
Tandemaus > Maushold
Wooloo > Dubwool
Yungoos > [Day] Gumshoos
Zigzagoon > Linoone
Zorua (Icy Mountain) > Zoroark (Icy Mountain)

Nidoran♀ > Nidorina > [Moon Stone] Nidoqueen
Nidoran♂ > Nidorino > [Moon Stone] Nidoking
Zubat > Golbat > Crobat
Croagunk > Toxicroak
Ekans > Arbok
Grimer > Muk
Grimer (Oil Polluted) > Muk (Oil Polluted)
Gulpin > Swalot
Mareanie > Toxapex
Salandit > [Female] Salazzle
Shroodle > Grafaiai
Skorupi > Drapion
Skrelp > Dragalge
Stunky > Skuntank
Trubbish > Garbodor
Wooper (High Ground) > Clodsire
Koffing > Weezing
Koffing > [From Smog-Covered Urban] Weezing (Heavy Pollution)
Slowpoke (Spice Diet) > [Defense > Special Defense] Slowbro (Spice Diet)
Slowpoke (Spice Diet) > [Special Defense > Defense] Slowking (Spice Diet)

Abra > Kadabra > Alakazam
Gothita > Gothorita > Gothitelle
Hatenna > Hattrem > Hatterene
Solosis > Duosion > Reuniclus
Ralts > Kirlia > Gardevoir
Kirlia > [Dawn Stone; Male] Gallade
Chingling > [Night] Chimecho
Drowzee > Hypno
Flittle > Espathra
Elgyem > Beheeyem
Munna > [Moon Stone] Musharna
Natu > Xatu
Ponyta (Forest Glade) > Rapidash (Forest Glade)
Spoink > Grumpig
Woobat > Swoobat
Wynaut > Wobbuffet
Espurr > Meowstic

Geodude > Graveler > Golem
Geodude (Iron-rich) > Graveler (Iron-rich) > Golem (Iron-rich)
Larvitar > Pupitar > Tyranitar
Nacli > Naclstack > Garganacl
Roggenrola > Boldore > Gigalith
Rolycoly > Carkol > Coalossal
Amaura > [Night] Aurorus
Anorith > Armaldo
Archen > Archeops
Binacle > Barbaracle
Bonsly > Sudowoodo
Cranidos > Rampardos
Glimmet > Glimmora
Kabuto > Kabutops
Lileep > Cradily
Nosepass > [Thunder Stone] Probopass
Omanyte > Omastar
Shieldon > Bastiodon
Tyrunt > [Day] Tyrantrum
Rockruff > [Day] Lycanroc (Day)
Rockruff > [Dawn or Dusk] Lycanroc (Dusk)
Rockruff > [Night] Lycanroc (Night)

Aron > Lairon > Aggron
Beldum > Metang > Metagross
Honedge > Doublade > [Dusk Stone] Aegislash (Shield)
Klink > Klang > Klinklang
Bronzor > Bronzong
Cufant > Copperajah
Duraludon > Archaludon
Gimmighoul (Chest) > Gholdengo
Gimmighoul (Roaming) > Gholdengo
Meowth (Cold Climate) > Perrserker
Onix > Steelix
Varoom > Revavroom

Azurill > Marill > Azumarill
Horsea > Seadra > Kingdra
Lotad > Lombre > [Water Stone] Ludicolo
Tympole > Palpitoad > Seismitoad
Poliwag > Poliwhirl > [Water Stone] Poliwrath
Poliwhirl > [Dawn Stone] Politoed
Arrokuda > Barraskewda
Barboach > Whiscash
Basculin > [White-striped Only] Basculegion
Basculin > [White-striped Only, Female] Basculegion (Female)
Buizel > Floatzel
Carvanha > Sharpedo
Chewtle > Drednaw
Clauncher > Clawitzer
Chinchou > Lanturn
Dewpider > Araquanid
Corphish > Crawdaunt
Ducklett > Swanna
Feebas > Milotic
Finizen > Palafin (Zero)
Finneon > Lumineon
Frillish > Jellicent
Goldeen > Seaking
Krabby > Kingler
Magikarp > Gyarados
Mantyke > Mantine
Panpour > [Water Stone] Simipour
Psyduck > Golduck
Remoraid > Octillery
Seel > Dewgong
Shellder > [Water Stone] Cloyster
Shellos > Gastrodon
Staryu > [Water Stone] Starmie
Tirtouga > Carracosta
Tentacool > Tentacruel
Wailmer > Wailord
Wiglett > Wugtrio
Wingull > Pelipper
Wooper > Quagsire
Clamperl > [Attack > Special Attack] Huntail
Clamperl > [Special Attack > Attack] Gorebyss
Slowpoke > [Defense > Special Defense] Slowbro
Slowpoke > [Special Defense > Defense] Slowking

Type: Null > Silvally
Cosmog > Cosmoem > [Sun] Solgaleo
Cosmoem > [Moon] Lunala
Kubfu > [Tower of Darkness] Urshifu Single Strike
Kubfu > [Tower of Waters] Urshifu Rapid Strike
`;
// The last five lines (after the blank one) are not in the 3.5 Pokédex; they are PTA3 entries this app still carries.

// "[Thunder Stone; From Island Habitat] Raichu (Island)" → species, item and condition
const parseStep = (text) => {
    const [, brackets = '', species] = text.match(/^(?:\[(.*?)\]\s*)?(.+)$/);
    const parts = brackets.split(';').map(p => p.trim()).filter(Boolean);
    const stone = parts.find(p => p.endsWith(' Stone'));
    const condition = parts.filter(p => p !== stone).join(', ');
    return {
        species,
        method: stone ? 'stone' : condition ? 'other' : 'natural',
        requirement: stone || condition || 'Natural',
        ...(stone && condition ? { note: condition } : {}),
    };
};

/** { species: { evolvesTo: [{ species, method, requirement, note? }], evolvesFrom: { … } } } */
export const EVOLUTION_CHAINS = {};

FAMILIES.split('\n').filter(Boolean).forEach(line => {
    // " > " also appears inside brackets ("[Attack > Defense]"), so only split outside them
    const steps = line.split(/ > (?![^[]*\])/).map(parseStep);
    steps.slice(1).forEach((step, i) => {
        const from = steps[i].species;
        const { species, ...how } = step;
        (EVOLUTION_CHAINS[from] ??= {}).evolvesTo ??= [];
        EVOLUTION_CHAINS[from].evolvesTo.push(step);
        (EVOLUTION_CHAINS[species] ??= {}).evolvesFrom ??= { species: from, ...how };
    });
});
