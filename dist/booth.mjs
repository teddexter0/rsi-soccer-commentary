import { clubName, historicalStats } from './fixture.mjs';

export const lead = { name:'Alex Mercer', gender:'man', rate:1, pitch:.99 };
export const partners = {
  man:{ name:'Daniel Shaw', gender:'man', rate:.94, pitch:.86 },
  woman:{ name:'Maya Cole', gender:'woman', rate:.96, pitch:1.13 },
};

const history = historicalStats();
const fixtureFact = `Across the last ${history.count} meetings, they’ve won ${history.wins.H} apiece with ${history.draws} draw. Bennett scored twice for Northbridge the last time these two met.`;
const goalCount = (player, count) => `${player} has ${count} goals in this fixture, counting today and the previous five meetings.`;

export function boothCall(line, match, { partner='man', before, table }) {
  const { event, followup, pattern } = line;
  const { side, minute, type } = event;
  const scorer = event.player || line.player;
  const analyst = partners[partner];
  const titleShift = before.leader !== table.leader;
  const rivalChanged = before.rival.E !== table.rival.E || before.rival.S !== table.rival.S;
  const addedQualifier = table.qualifiers.find(club => !before.qualifiers.includes(club));
  const titleCall = `As things stand, ${clubName(table.leader)} lead the league and ${clubName(table.qualifiers[1])} take the other qualification spot.`;
  const dramatic = type === 'goal' && minute >= 90 && titleShift && table.leader === side && followup && pattern === 'Late comeback lead';
  let primary = line.phrase;
  let analysis = followup;

  if (type === 'kickoff') analysis = fixtureFact;
  else if (type === 'full') {
    analysis = [followup, `${clubName(table.leader)} are champions. ${clubName(table.qualifiers[1])} take the second qualification spot.`].filter(Boolean).join(' ');
  } else if (type === 'half') analysis = titleCall;
  else if (dramatic) {
    primary = `${scorer}! Right at the death! Imagine waiting all season for a finish like that!`;
    analysis = `${followup} ${titleCall}`;
  } else if (type === 'goal') {
    const today = match.goals.filter(goal => goal.side === side && (goal.player || goal.role) === (event.player || event.role)).length;
    const record = history.scorers[scorer] ? goalCount(scorer,history.scorers[scorer]+today) : '';
    analysis = [followup, titleShift ? titleCall : addedQualifier ? `${clubName(addedQualifier)} move into the qualification places.` : record].filter(Boolean).join(' ');
  } else if (rivalChanged) {
    analysis = `A score update from the other game. Eastport ${table.rival.E}, Stonebridge ${table.rival.S}. ${titleCall}`;
  } else if (titleShift || addedQualifier) analysis = titleCall;
  else if (!analysis && line.family === 'analysis' && (type === 'build' || type === 'wide')) {
    analysis = type === 'wide' ? 'Spacing matters here. That width gives the player inside another passing lane.' : 'The tempo is coming from the player in possession. Watch how the runners time their movement.';
  }

  const leadTurn = { speaker:lead, text:primary, rate:line.rate*lead.rate, pitch:line.pitch*lead.pitch };
  const analystTurn = { speaker:analyst, text:analysis, rate:line.rate*analyst.rate, pitch:line.pitch*analyst.pitch };
  return { ...line, text:[primary,analysis].filter(Boolean).join(' '), turns:analysis ? [leadTurn,analystTurn] : [leadTurn], famousCall:dramatic };
}
