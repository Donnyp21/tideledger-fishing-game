// species.js — the 48-species almanac of TIDELEDGER.
// 20 common, 12 uncommon, 8 rare, 4 epic, 4 legendary. Each row:
// name | rarity | base value (coins) | min cm | max cm | depth layer 0/1/2 | hue | body shape 0..3
// Depth layers: 0 = sunlit shallows, 1 = mid-water, 2 = the deep dark.

export const RARITIES = [
  { name: 'Common', color: '#b8c7ce', weight: 100 },
  { name: 'Uncommon', color: '#7fd08a', weight: 42 },
  { name: 'Rare', color: '#5ab0e6', weight: 15 },
  { name: 'Epic', color: '#c07fe0', weight: 4.5 },
  { name: 'Legendary', color: '#ffc94d', weight: 1.1 },
];

const TABLE = `
Sun Perch|0|9|12|26|0|42|0
Mud Minnow|0|6|8|18|1|32|1
Reed Dace|0|8|11|24|0|95|1
Pond Guppy|0|5|6|14|0|190|0
Sand Goby|0|7|9|20|2|38|2
Canal Carp|0|14|22|48|1|28|0
Brook Troutling|0|12|16|34|0|150|1
Dockside Sprat|0|6|9|19|0|205|1
Weed Pickerel|0|15|24|52|0|110|3
Stone Loach|0|8|10|22|2|24|2
Marsh Bream|0|13|20|44|1|48|0
Puddle Catfish|0|16|25|55|2|260|2
Shore Roach|0|9|13|28|0|16|0
Algae Tetra|0|5|7|15|0|140|0
Gravel Chub|0|11|17|36|1|36|1
Foam Herring|0|10|15|32|0|200|1
Root Tench|0|14|21|46|2|80|0
Drift Smelt|0|7|10|21|1|180|1
Lantern Fry|0|9|9|18|2|52|0
Tidepool Blenny|0|8|11|23|0|170|2
Copper Koi|1|34|28|62|0|24|0
Velvet Eel|1|40|40|95|2|275|3
Glass Pike|1|46|38|88|1|195|3
Amber Sturgeon|1|58|45|110|2|40|2
Moonlit Mullet|1|32|26|58|0|220|1
Coral Drum|1|38|30|66|1|8|0
Silt Ray|1|52|42|98|2|250|2
Ember Tetra Prime|1|30|18|40|0|14|0
Frost Salmon|1|55|40|92|1|205|1
Jade Arowana|1|64|44|104|0|155|3
Brine Barracuda|1|49|42|100|1|190|3
Honey Gourami|1|36|24|54|0|45|0
Opal Marlin|2|150|90|210|1|265|3
Crimson Arowana|2|185|70|160|0|352|3
Ghost Koi|2|170|55|130|1|210|0
Storm Tuna|2|165|85|200|1|215|1
Golden Tench|2|140|48|115|2|48|0
Abyss Lanternfish|2|195|35|85|2|280|2
Scarlet Stingray|2|175|75|175|2|358|2
Prism Trout|2|155|50|120|0|300|1
Elder Sturgeon|3|520|140|320|2|36|2
Aurora Salmon|3|610|110|260|1|160|1
Obsidian Eel|3|560|130|300|2|262|3
Crown Koi|3|680|95|220|0|44|0
Mother of Tides|4|2400|180|420|1|190|0
The Ninth Bell Eel|4|2650|200|460|2|270|3
Glass Leviathan|4|2900|220|520|2|200|2
Kingfisher's Ghost|4|2250|120|280|0|175|3
`;

export const SPECIES = TABLE.trim().split('\n').map((line, id) => {
  const [name, rarity, value, minCm, maxCm, depth, hue, shape] = line.split('|');
  return {
    id, name,
    rarity: +rarity, value: +value, minCm: +minCm, maxCm: +maxCm,
    depth: +depth, hue: +hue, shape: +shape,
    // Fighting strength scales with rarity and size; legendaries surge hard.
    strength: 0.55 + (+rarity) * 0.42,
  };
});

export const speciesById = (id) => SPECIES[id];

/** Coin value of one caught fish: size curve on top of the species base. */
export function catchValue(sp, cm, valueBonus = 1) {
  const t = (cm - sp.minCm) / Math.max(1, sp.maxCm - sp.minCm); // 0..1 within species
  return Math.max(1, Math.round(sp.value * (0.55 + 1.15 * t * t) * valueBonus));
}

/** Weight in kg from length, rough cube law per body shape. */
export function catchWeightKg(sp, cm) {
  const k = [1.15, 0.72, 1.5, 0.55][sp.shape];
  return Math.round(k * Math.pow(cm / 100, 3) * 100) / 100;
}
