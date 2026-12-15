// TEST / DEV ONLY — five fictional New York players for development.
// Photos live in public/players/<slug>/ : avatar.png, court-1.jpg, court-2.jpg
// Any missing photo falls back to the SVG avatar below.

const photos = (slug) => ({
  photo: `players/${slug}/avatar.jpg`,
  courtPhotos: [`players/${slug}/court-1.jpg`, `players/${slug}/court-2.jpg`],
});

export const TEST_PLAYERS = [
  {
    id: 101, slug: 'dante-rivera', isTest: true,
    name: "Dante 'D-Train' Rivera", handle: '@dtrain_bx',
    location: 'Bronx County', homeCourt: 'Mullaly Park', borough: 'The Bronx',
    position: 'Point Guard', height: "6'0\"", weight: '175 lbs', age: 26,
    bio: 'Downhill guard who lives in the paint. Runs the 8 a.m. Saturday run at Mullaly.',
    winPct: 79, tokens: 980, ppg: 19.4, apg: 7.8, rpg: 3.2,
    attributes: { Aura: 84, Speed: 95, 'Ball Handling': 91, Shooting: 78, Defense: 74, Leadership: 88 },
    avatar: { bg: '#ef4444', skinTone: '#b45309', hair: 'fade', hairColor: '#0f172a', jersey: '#0f172a' },
    ...photos('dante-rivera'),
  },
  {
    id: 102, slug: 'keisha-monroe', isTest: true,
    name: "Keisha 'Glass' Monroe", handle: '@keisha_glass',
    location: 'Kings County', homeCourt: 'Pier 2, Brooklyn Bridge Park', borough: 'Brooklyn',
    position: 'Power Forward', height: "6'1\"", weight: '170 lbs', age: 24,
    bio: 'Former D-II forward. Owns the boards and talks the whole game.',
    winPct: 74, tokens: 760, ppg: 15.1, apg: 2.9, rpg: 11.6,
    attributes: { Aura: 89, Speed: 76, 'Ball Handling': 70, Shooting: 72, Defense: 90, 'Trash Talking': 93 },
    avatar: { bg: '#a855f7', skinTone: '#78350f', hair: 'headband', hairColor: '#ffffff', jersey: '#ffffff' },
    ...photos('keisha-monroe'),
  },
  {
    id: 103, slug: 'malik-okafor', isTest: true,
    name: "Malik 'Silk' Okafor", handle: '@silk_okafor',
    location: 'New York County', homeCourt: 'Rucker Park', borough: 'Harlem, Manhattan',
    position: 'Small Forward', height: "6'6\"", weight: '210 lbs', age: 29,
    bio: 'Smooth mid-range scorer. Rucker summer league regular.',
    winPct: 83, tokens: 1310, ppg: 24.2, apg: 4.1, rpg: 6.8,
    attributes: { Aura: 96, Speed: 82, 'Ball Handling': 85, Shooting: 92, Defense: 80, Dunking: 90 },
    avatar: { bg: '#22c55e', skinTone: '#451a03', hair: 'bald', hairColor: '#0f172a', jersey: '#22c55e' },
    ...photos('malik-okafor'),
  },
  {
    id: 104, slug: 'tommy-nguyen', isTest: true,
    name: "Tommy 'Two-Way' Nguyen", handle: '@twoway_tommy',
    location: 'Queens County', homeCourt: 'Baisley Pond Park', borough: 'Queens',
    position: 'Shooting Guard', height: "5'11\"", weight: '165 lbs', age: 22,
    bio: 'Catch-and-shoot sniper who guards the other team’s best scorer.',
    winPct: 70, tokens: 610, ppg: 16.8, apg: 3.0, rpg: 2.7,
    attributes: { Aura: 72, Speed: 88, 'Ball Handling': 80, Shooting: 94, Defense: 87, Professionalism: 91 },
    avatar: { bg: '#3b82f6', skinTone: '#fca5a5', hair: 'fade', hairColor: '#0f172a', jersey: '#eab308' },
    ...photos('tommy-nguyen'),
  },
  {
    id: 105, slug: 'andre-kowalski', isTest: true,
    name: "Andre 'Big Dre' Kowalski", handle: '@bigdre_nyc',
    location: 'New York County', homeCourt: 'West 4th Street Courts', borough: 'Greenwich Village, Manhattan',
    position: 'Center', height: "6'9\"", weight: '250 lbs', age: 31,
    bio: 'Back-to-the-basket big. Sets screens you feel the next morning.',
    winPct: 66, tokens: 520, ppg: 14.3, apg: 2.2, rpg: 12.9,
    attributes: { Aura: 80, Speed: 60, 'Ball Handling': 58, Shooting: 66, Defense: 88, Dunking: 85 },
    avatar: { bg: '#f97316', skinTone: '#fecaca', hair: 'afro', hairColor: '#64748b', jersey: '#ef4444' },
    ...photos('andre-kowalski'),
  },
];

export const findTestPlayer = (handle) => TEST_PLAYERS.find(p => p.handle === handle);
