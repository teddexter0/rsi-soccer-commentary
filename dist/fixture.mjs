export const clubs = [
  { id:'H', name:'Harbour Athletic', short:'HBR', played:37, points:76, gf:68, ga:40 },
  { id:'E', name:'Eastport City', short:'EAS', played:37, points:77, gf:67, ga:40 },
  { id:'A', name:'Northbridge FC', short:'NBR', played:37, points:75, gf:64, ga:38 },
  { id:'S', name:'Stonebridge United', short:'STB', played:37, points:74, gf:62, ga:41 },
];

// Completed fictional league meetings, oldest first. Each entry lists the goals in order.
const meetings = [
  { label:'2023/24 · October', host:'H', goals:[['H','Mwangi'],['A','Bennett'],['H','Silva']] },
  { label:'2023/24 · March', host:'A', goals:[['A','Bennett'],['H','Mwangi']] },
  { label:'2024/25 · September', host:'H', goals:[['A','Santos']] },
  { label:'2024/25 · February', host:'A', goals:[['H','Mwangi'],['H','Vale']] },
  { label:'2025/26 · December', host:'A', goals:[['A','Santos'],['A','Bennett'],['H','Silva'],['A','Bennett']] },
];

export const fixtureHistory = meetings.map(({ label, host, goals }) => {
  const visitor = host === 'H' ? 'A' : 'H';
  const score = { H:0, A:0 };
  for (const [side] of goals) score[side]++;
  return { label, host, visitor, goals, score };
});

export function historicalStats() {
  const wins = { H:0, A:0 };
  const scorers = {};
  let draws = 0;
  for (const { goals, score } of fixtureHistory) {
    if (score.H === score.A) draws++;
    else wins[score.H > score.A ? 'H' : 'A']++;
    for (const [, player] of goals) scorers[player] = (scorers[player] || 0) + 1;
  }
  return { wins, draws, scorers, count:fixtureHistory.length };
}

// Minute and cumulative score in the simultaneous closing-day fixture.
const rivalTimeline = {
  comeback:[[22,0,1],[68,1,1]],
  stalemate:[[25,1,0],[83,1,1]],
  chaos:[[17,1,0],[41,1,1],[79,1,2]],
};

export function matchSchedule(scenario, matchEvents) {
  const rivalEvents = rivalTimeline[scenario].map(([minute]) => ({ minute, type:'rival', side:'H', role:'mid', lane:'centre' }));
  return [...matchEvents, ...rivalEvents].sort((a,b) => a.minute-b.minute);
}

function order(rows) {
  return rows.sort((a,b) => b.points-a.points || b.gd-a.gd || b.gf-a.gf || a.name.localeCompare(b.name));
}

const baseline = order(clubs.map(club => ({...club, gd:club.gf-club.ga})));
export const clubName = id => clubs.find(club => club.id === id).name;
const pointsFor = (scored, conceded) => scored > conceded ? 3 : scored === conceded ? 1 : 0;

export function standings(scenario, minute, matchScore) {
  const [,eastport,stonebridge] = rivalTimeline[scenario].findLast(([change]) => change <= minute) || [0,0,0];
  const scores = { H:[matchScore.H,matchScore.A], A:[matchScore.A,matchScore.H], E:[eastport,stonebridge], S:[stonebridge,eastport] };
  const rows = order(clubs.map(club => {
    const [scored,conceded] = scores[club.id];
    return { ...club, played:club.played+(minute > 0 ? 1 : 0), points:club.points+(minute > 0 ? pointsFor(scored,conceded) : 0), gf:club.gf+scored, gd:club.gf+scored-club.ga-conceded };
  })).map((club,index) => ({ ...club, position:index+1, movement:baseline.findIndex(row => row.id === club.id)-index }));
  return { rows, rival:{ E:eastport,S:stonebridge }, leader:rows[0].id, qualifiers:rows.slice(0,2).map(club => club.id) };
}
