// shop.js — 96 tackle upgrades across 5 benches: 24 rods, 20 reels, 20 lines,
// 20 lures, 12 boats. Every tier has a real stat effect; the best owned piece
// in each bench is the one you fish with.

const BENCHES = [
  { cat: 'Rod', icon: '🎣', count: 24, base: 35, growth: 1.24, stat: 'cast', unit: '% cast reach',
    names: ['Willow Switch', 'Bamboo Cane', 'Cork Grip', 'Fibreglass', 'River Runner', 'Graphite Lite', 'Carbon Weave', 'Tidecaller', 'Estuary Pro', 'Mangrove Flex', 'Channel Master', 'Storm Carbon', 'Koi Whisper', 'Bellringer', 'Leviathan X', 'Aurora Carbon', 'Obsidian Rod', 'Crownwood', 'Mother-of-Pearl', 'Ninth Bell Rod', 'Glassfibre Ghost', 'Kingfisher Wing', 'Tideledger Elite', 'The Final Ledger'] },
  { cat: 'Reel', icon: '🌀', count: 20, base: 30, growth: 1.26, stat: 'reel', unit: '% reel speed',
    names: ['Wooden Spool', 'Brass Clicker', 'Tin Spinner', 'Bail Arm', 'Drag Washer', 'Smooth Bearing', 'Saltproof', 'Drag King', 'Carbon Drag', 'Tournament', 'Deep Retrieve', 'Storm Drag', 'Aurora Spool', 'Obsidian Drag', 'Crown Drag', 'Pearl Bearing', 'Bell Drag', 'Ghost Retrieve', 'Kingfisher Reel', 'Ledger Reel'] },
  { cat: 'Line', icon: '🧵', count: 20, base: 22, growth: 1.26, stat: 'tension', unit: '% line strength',
    names: ['Twine', 'Cotton Cord', 'Nylon 4lb', 'Nylon 8lb', 'Mono Clear', 'Fluoro Ghost', 'Braid 12lb', 'Braid 20lb', 'Kevlar Core', 'Spider Silk', 'Storm Braid', 'Aurora Thread', 'Obsidian Braid', 'Crown Line', 'Pearl Thread', 'Bell Wire', 'Ghost Line', 'Kingfisher Silk', 'Tide Thread', 'Ledger Line'] },
  { cat: 'Lure', icon: '🪱', count: 20, base: 26, growth: 1.27, stat: 'rare', unit: '% rare lure',
    names: ['Bread Crumb', 'Garden Worm', 'Sweet Corn', 'Maggot Tin', 'Shrimp Paste', 'Silver Spoon', 'Copper Spinner', 'Frog Popper', 'Glow Grub', 'Firefly Jig', 'Storm Shad', 'Aurora Minnow', 'Obsidian Leech', 'Crown Fly', 'Pearl Diver', 'Bell Chime Lure', 'Ghost Shrimp', 'Kingfisher Feather', 'Tide Pearl', 'Ledger Lure'] },
  { cat: 'Boat', icon: '⛵', count: 12, base: 200, growth: 1.32, stat: 'casts', unit: ' extra casts/day',
    names: ['Leaky Bucket', 'Rowboat', 'Canoe', 'Skiff', 'Dinghy', 'Sail Dinghy', 'Fishing Smack', 'Tide Runner', 'Estuary Yacht', 'Bell Barge', 'Kingfisher Launch', 'The Ledger Ship'] },
];

export const SHOP_ITEMS = [];
for (const bench of BENCHES) {
  bench.names.forEach((name, tier) => {
    SHOP_ITEMS.push({
      id: SHOP_ITEMS.length, cat: bench.cat, icon: bench.icon, name, tier: tier + 1,
      price: Math.round(bench.base * Math.pow(bench.growth, tier) / 5) * 5,
      stat: bench.stat,
      // Boats add whole casts; other benches add a percentage that stacks by best-owned.
      power: bench.stat === 'casts' ? Math.floor(tier / 2) + (tier > 0 ? 1 : 0) : Math.round(6 + tier * 7.5),
      unit: bench.unit,
    });
  });
}
export const CATEGORIES = BENCHES.map((b) => ({ cat: b.cat, icon: b.icon, count: b.count }));

/** Aggregate fishing stats from the set of owned item ids (best piece per bench). */
export function statsFor(owned) {
  const best = { cast: 0, reel: 0, tension: 0, rare: 0, casts: 0 };
  for (const id of owned) {
    const item = SHOP_ITEMS[id];
    if (item) best[item.stat] = Math.max(best[item.stat], item.power);
  }
  return {
    castReach: 1 + best.cast / 100,          // multiplier on cast distance
    reelSpeed: 1 + best.reel / 100,          // multiplier on retrieve
    tensionCap: 100 + best.tension,          // line snaps above this
    rareBonus: 1 + best.rare / 100,          // multiplier on rare+ weights
    biteRate: 1 + best.rare / 220,           // lures also draw bites faster
    castsPerDay: 10 + best.casts,
    best,
  };
}
