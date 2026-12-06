// Bram's dialogue. He is the game's memory: what he says depends on what Mara
// has already done, and he never repeats a first greeting twice. Each node is
// { speaker, text, choices } — a choice is { label, go, when? } and `go` names
// the next node, or runs a small effect first via `do`.
import { giveItem, say } from './state.js';

/**
 * Open Bram's talk. The root node is picked from the flags, so the first talk,
 * the talk after tea, and the talk after he hands over his kit are all
 * different conversations — and he remembers which one you are in.
 */
export function talkToBram(state) {
  const f = state.flags;
  if (!f.metBram) {
    f.metBram = true;
    say(state, 'Bram', 'Mara. The lamp’s dark and the Meg’s coming in with the tide. Tell me you’ve a plan, girl.', [
      { label: '“The lamp needs oil, a trimmed wick and a clean lens.”', go: 'knows' },
      { label: '“Why won’t you climb up and do it yourself?”', go: 'knees' },
      { label: '“I’ll fix it. I promise.”', go: 'promise' },
    ]);
    return;
  }
  if (f.bramKit) {
    if (!f.askedStorm) {
      say(state, 'Bram', 'Go on, girl. The sea won’t wait — and neither will that boat. Mind the third step; it bites.', [
        { label: '“What was the worst storm you ever saw?”', go: 'storm98' },
        { label: '“I’m going.”', go: null },
      ]);
    } else {
      say(state, 'Bram', 'The lamp, Mara. Oil, wick, lens, match — in that order, or you’ll be striking matches till dawn.', [
        { label: '“Oil, wick, lens, match. Got it.”', go: null },
      ]);
    }
    return;
  }
  if (f.bramTea) {
    say(state, 'Bram', 'Ahh. That’s the stuff. Now — matches, trimmer, and the door key. All yours, girl. Make me proud.', [
      {
        label: 'Take the matches, the trimmer and the key.',
        go: null,
        do: (s) => {
          s.flags.bramKit = true;
          giveItem(s, 'matches');
          giveItem(s, 'trimmer');
          giveItem(s, 'key');
          s.flags.puzzlesSolved += 1;
        },
      },
    ]);
    return;
  }
  say(state, 'Bram', 'Tea first, heroics after. My throat’s like sandpaper and the kettle’s on the stove. There’s a mug on the shelf.', [
    { label: '“One tea, coming up.”', go: null },
    { label: '“The boat is coming in, Bram!”', go: 'boat' },
  ]);
}

/** Advance one node of Bram's tree by id. Returns true when a node was shown. */
export function bramNode(state, id) {
  const f = state.flags;
  const nodes = {
    knows: {
      speaker: 'Bram',
      text: f.readLog
        ? 'So you read my logbook. Good girl — oil, wick, lens, in that order. But first, tea. A keeper thinks on a wet throat.'
        : 'Oil, wick and lens — you’ve been listening after all. But first, tea. A keeper thinks on a wet throat.',
      choices: [
        { label: '“Tea it is, then.”', go: null },
        { label: '“Where’s the oil?”', go: 'oil' },
      ],
    },
    knees: {
      speaker: 'Bram',
      text: 'These knees carried the lamp for forty winters, and they’ve filed their resignation. You’re the keeper tonight, Mara. The sea chose you.',
      choices: [
        { label: '“Then tell me what the lamp needs.”', go: 'knows' },
        { label: '“I won’t let the Meg down.”', go: 'promise' },
      ],
    },
    promise: {
      speaker: 'Bram',
      text: 'That’s my girl. Start with the kettle — tea first, then I’ll hand you the matches, the trimmer and the key. A promise is a fine thing; a lit lamp is finer.',
      choices: [{ label: '“Tea, matches, trimmer, key. On it.”', go: null }],
    },
    boat: {
      speaker: 'Bram',
      text: 'Aye, and she’ll come in blind if that lamp stays dark. Which is why you’ll make the tea quick, and I’ll make you the keeper quick. Kettle. Mug. Go.',
      choices: [{ label: '“Kettle. Mug. Going.”', go: null }],
    },
    oil: {
      speaker: 'Bram',
      text: 'Whale oil, in the drum out on the cliff path. Take the can from the shelf — it’s empty, mind — and fill it at the drum. Mind the gulls. They judge.',
      choices: [{ label: '“Oil can, drum, gulls. Noted.”', go: null }],
    },
    storm98: {
      speaker: 'Bram',
      text: 'The storm of ’98? Took the north rail clean off and threw it at the moon. Your mother held the lamp that night — same yellow coat you’re wearing. She’d be proud, girl. Now go.',
      choices: [{ label: '“I’ll make her proud too.”', go: null }],
    },
  };
  const node = nodes[id];
  if (!node) return false;
  if (id === 'storm98') f.askedStorm = true;
  say(state, node.speaker, node.text, node.choices.map((c) => ({ label: c.label, go: c.go })));
  return true;
}

/** Pick a choice from the open dialogue. Runs its effect, then its next node. */
export function chooseDialogue(state, index) {
  const d = state.dialogue;
  if (!d || !d.choices || !d.choices[index]) return;
  const choice = d.choices[index];
  if (choice.do) choice.do(state);
  state.dialogue = null;
  if (choice.go) bramNode(state, choice.go);
}

/** Mara's own lines — feedback when a use does not work, and look-lines. */
export const MARA_LINES = {
  lampDry: 'The lamp coughs up a thread of smoke and dies. It’s thirsty — whale oil, not wishes.',
  lampWick: 'The flame catches, gutters, and drowns in the blackened wick. Trim it first, or every match is wasted.',
  lampLens: 'The lamp burns — but the lens is filmed with salt, and the beam dies three feet out. It needs a wipe.',
  lampReady: 'Oil, wick, lens — all done. One match, and the dark loses.',
  lampNoMatch: 'Everything is ready. But a lamp without a match is just a handsome ornament.',
  noCan: 'A drum of whale oil, full to the brim. Mara has nothing to carry it in — the can is on the cottage shelf.',
  doorLocked: 'Locked tight. Bram keeps the key — and Bram wants his tea first. The old fox.',
  needMug: 'The kettle steams on the stove. Mara needs something to pour it into. A mug, maybe — there’s one on the shelf.',
  clothOnLamp: 'The lens is up there in its brass cage — wipe the lens, not the lamp.',
  trimmerOnLens: 'The trimmer is for the wick, not the glass. Brass scissors on a Fresnel lens would end in tears.',
  oilOnLens: 'Oil on the lens would only fog it worse. The lens wants a cloth, not a can.',
  matchOnWrong: 'A match here would light nothing but trouble. The lamp is where the flame belongs.',
  gull: 'The gull watches Mara with one yellow eye. It has seen a hundred keepers come and go, and it is not impressed.',
  signpost: '“GULL ROCK — KEEPERS ONLY. THE SEA DOES NOT READ SIGNS.” Fair enough.',
  telescope: 'Through the glass: the Merry Meg, a scatter of lights on black water, coming in fast. She needs the light.',
  windowCottage: 'Rain hammers the glass. Out past the cliff the lighthouse stands dark — and somewhere beyond it, the Meg.',
  windowLamp: 'From up here the whole black sea is a held breath. The Meg’s lights crawl closer with every wave.',
  fire: 'The fire pops and sighs. For one warm second the storm feels far away. Then the wind reminds her.',
  logbook: 'Bram’s log, in a careful hand: “Lamp drinks whale oil. Wick must be trimmed square. Lens must be wiped clean, or the beam is a candle in a jar.”',
  crate: 'A supply crate, stencilled KEEPERS. Inside, folded neat: a lens cloth, soft as a sigh.',
  drum: 'Whale oil, thick and gold. One can of this and the lamp will burn like a small sun.',
  stairs: 'The spiral stair winds down into the dark. Mara’s feet know it by heart.',
  wickLook: 'The wick is a blackened stump, curled like a burnt match. The trimmer will set it square.',
  lensLook: 'The great Fresnel lens, rings of glass like a frozen wave — filmed white with salt. A cloth will bring it back.',
  lampLook: 'The great lamp: brass, glass and one dark wick, waiting. It has lit this coast for forty winters. Tonight it waits on Mara.',
  bramLook: 'Old Bram by the fire, blanket over his knees, pipe gone cold. Forty winters a keeper, and still the best nose for weather on the rock.',
  oilcanLook: 'The oil can, dented and honest. Empty — the drum on the cliff path will fix that.',
  mugLook: 'Bram’s chipped mug. Tea goes in here, and then — if the old fox keeps his word — matches come out.',
  kettleLook: 'The kettle sings softly on the stove. One mug of tea stands between Mara and the matches.',
};
