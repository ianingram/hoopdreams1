/* ==== training: five drills at every cage, each worth up to three stars
   The stars add up to a career rank. The drills change one rule of the ordinary round each: which target counts,
   where you stand, how long you have, or what is scored. */
export const DRILLS = [
  { id: 'warm', name: 'Warm up', blurb: 'Ten balls. Score as much as you can.', type: 'score', stars: [8, 14, 20] },
  { id: 'call', name: 'Call the target', blurb: 'One target lights up for each ball. Only that one counts.', type: 'call', stars: [3, 5, 7],
    alt: { basketball: { name: 'Swish only', blurb: 'Nothing but net. A ball off the rim or board does not count.' },
           baseball: { name: 'Paint the middle', blurb: 'Only the heart of the zone counts.' } } },
  { id: 'back', name: 'Step back', blurb: 'From five feet further back.', type: 'score', back: 1.524, stars: [6, 12, 18] },
  { id: 'clock', name: 'Beat the clock', blurb: 'Four seconds to take each ball.', type: 'score', clock: 4, stars: [8, 14, 20] },
  { id: 'hot', name: 'Hot hand', blurb: 'Your longest run of hits in ten balls.', type: 'streak', stars: [3, 5, 7] },
];
export const drillName = (d, k) => (d.alt && d.alt[k] ? d.alt[k].name : d.name);
export const drillBlurb = (d, k) => (d.alt && d.alt[k] ? d.alt[k].blurb : d.blurb);
export const RANKS = [[0, 'Rookie'], [10, 'Varsity'], [25, 'Pro'], [45, 'All-Star'], [65, 'Legend']];
export function rankOf(stars) { let r = RANKS[0][1], next = null; for (const [n, name] of RANKS) { if (stars >= n) r = name; else { next = [n, name]; break; } } return { name: r, next }; }
export function starsFor(d, value) { return d.stars.filter(s => value >= s).length; }
export function totalStars(p) { let n = 0; for (const k in (p.drills || {})) for (const id in p.drills[k]) n += p.drills[k][id].stars || 0; return n; }
