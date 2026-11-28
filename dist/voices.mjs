export const speech = typeof window.SpeechSynthesisUtterance === 'function' ? window.speechSynthesis : null;

const knownWomen = /\b(female|hazel|sonia|libby|zira|jenny|aria|ana|samantha|karen|moira|tessa|serena|fiona|catherine|susan|salli|joanna|emma|amy|nicole|victoria|allison|ava|zoe|nicky|kate|kathy)\b|^google (us english|uk english female)$/i;
const knownMen = /\b(male|george|ryan|thomas|guy|davis|david|mark|daniel|james|oliver|lee|aaron|alex|fred|tom|arthur|fredrick|gordon|brian|rishi)\b/i;

export function chooseVoices(partnerGender) {
  const english = (speech?.getVoices() || []).filter(voice => /^en[-_]|^en$/i.test(voice.lang));
  const ranked = english.slice().sort((a,b) => priority(b)-priority(a));
  const men = ranked.filter(voice => knownMen.test(voice.name) && !knownWomen.test(voice.name));
  const women = ranked.filter(voice => knownWomen.test(voice.name));
  const lead = men[0] || ranked.find(voice => !women.includes(voice)) || (partnerGender === 'woman' && women.length > 1 ? women[1] : ranked[0]);
  const options = partnerGender === 'woman' ? women : men;
  const partner = options.find(voice => voice !== lead)
    || (partnerGender === 'woman' ? women[0] : null)
    || ranked.find(voice => voice !== lead && !women.includes(voice) && !men.includes(voice))
    || lead || ranked[0];
  return { lead, partner, fullPair:Boolean(lead && partner && partner !== lead && men.includes(lead) && options.includes(partner)) };
}

function priority(voice) {
  return (/^en[-_]gb$/i.test(voice.lang) ? 2 : 0) + (voice.localService ? 1 : 0);
}
