import type { DeityId, DialogueNode } from '../core/Types.ts';

export function getScene1TheresaScript(onDone: () => void): DialogueNode[] {
  return [
    {
      id: 'theresa_1',
      speaker: 'SISTER THERESA',
      speakerColor: '#4ade80',
      text: '"Good morning, Max!! Did you sleep well??"',
      choices: [
        { label: "Choice A: \"Yes! I'm feeling fresh.\"", nextId: 'theresa_a' },
        { label: 'Choice B: "No! I had nightmares."', nextId: 'theresa_b' },
      ],
    },
    {
      id: 'theresa_a',
      speaker: 'SISTER THERESA',
      speakerColor: '#4ade80',
      text: '"Oh, that\'s great news! Oh, that reminds me—Wally was looking for you. Head to the common area. He should be waiting there."',
      nextId: null,
      onExit: onDone,
    },
    {
      id: 'theresa_b',
      speaker: 'SISTER THERESA',
      speakerColor: '#4ade80',
      text: '"Oh, that\'s terrible! I hope you feel better... Oh, that reminds me—Wally was looking for you. Head to the common area. He should be waiting there."',
      nextId: null,
      onExit: onDone,
    },
  ];
}

export function getScene2WallyScript(onDone: () => void): DialogueNode[] {
  return [
    {
      id: 'wally_1',
      speaker: 'WALLY',
      speakerColor: '#fbbf24',
      text: '"Max, hear this!! I just heard!! We\'ll soon be invited to the Church to select the village to train in and monster to fight!! Hurrrrayyyyyy!!!"',
      choices: [
        { label: 'Choice 1: "That\'s great news!!"', nextId: 'wally_c1' },
        { label: 'Choice 2: "What are villages and monsters?"', nextId: 'wally_c2' },
      ],
    },
    {
      id: 'wally_c1',
      speaker: 'WALLY',
      speakerColor: '#fbbf24',
      text: '"Isn\'t it!! I knew you would be excited as well!!"',
      nextId: 'wally_end',
    },
    {
      id: 'wally_c2',
      speaker: 'WALLY',
      speakerColor: '#fbbf24',
      text: '"Wait, really? Okay, listen up! When we turn 15, we go to Axiom Church to choose a deity village—Dragon, Phoenix, or Griffin. Then we fight monsters to level up! Did you get it?"',
      choices: [
        { label: 'Yes — I understand.', nextId: 'wally_end' },
        { label: 'No — Explain that again.', nextId: 'wally_reexplain' },
      ],
    },
    {
      id: 'wally_reexplain',
      speaker: 'WALLY',
      speakerColor: '#fbbf24',
      text: '(*Wally sighs and grins*) "Three ancient deity realms: Dragon (Ryu), Phoenix (Agnira), and Griffin (Aerion). The Church sends us to train and fight monsters threatening the realm!"',
      nextId: 'wally_end',
    },
    {
      id: 'wally_end',
      speaker: 'WALLY',
      speakerColor: '#fbbf24',
      text: '"We should freshen up and head to mess for breakfast..."',
      nextId: null,
      onExit: onDone,
    },
  ];
}

export function getScene3BreakfastScript(onDone: () => void): DialogueNode[] {
  return [
    {
      id: 'chef_1',
      speaker: 'HEAD CHEF SISTER',
      speakerColor: '#34d399',
      text: '"How are you today, Max?"',
      choices: [
        { label: 'Choice 1: "Yes, I\'m doing well. How are you?"', nextId: 'chef_c1' },
        { label: 'Choice 2: "No, I had nightmares about monsters..."', nextId: 'chef_c2' },
      ],
    },
    {
      id: 'chef_c1',
      speaker: 'HEAD CHEF SISTER',
      speakerColor: '#34d399',
      text: '"I too am doing well. All by the grace of Goddess... Well, excited about the Selection Ceremony?"',
      choices: [
        { label: 'Choice A: "Yes, I\'m totally excited!"', nextId: 'chef_ex_a' },
        { label: 'Choice B: "No, I\'m a bit nervous..."', nextId: 'chef_ex_b' },
      ],
    },
    {
      id: 'chef_c2',
      speaker: 'HEAD CHEF SISTER',
      speakerColor: '#34d399',
      text: '"Oh, poor child... May Goddess protect you from any harm! Well, excited about the Selection Ceremony?"',
      choices: [
        { label: 'Choice A: "Yes, I\'m totally excited!"', nextId: 'chef_ex_a' },
        { label: 'Choice B: "No, I\'m a bit nervous..."', nextId: 'chef_ex_b' },
      ],
    },
    {
      id: 'chef_ex_a',
      speaker: 'HEAD CHEF SISTER',
      speakerColor: '#34d399',
      text: '"That\'s great!! Now eat up fast..."',
      nextId: 'molly_announce',
    },
    {
      id: 'chef_ex_b',
      speaker: 'HEAD CHEF SISTER',
      speakerColor: '#34d399',
      text: '"Why\'s that, little Max?"',
      choices: [
        { label: '"What if I don\'t survive the Village?"', nextId: 'chef_reassure' },
        { label: '"How will the village environment be?"', nextId: 'chef_reassure' },
      ],
    },
    {
      id: 'chef_reassure',
      speaker: 'HEAD CHEF SISTER',
      speakerColor: '#34d399',
      text: '"Don\'t worry child... Goddess Hella is always protecting us!! Make sure to always pray to her. Now go on and eat your breakfast."',
      nextId: 'molly_announce',
    },
    {
      id: 'molly_announce',
      speaker: 'SISTER MOLLY',
      speakerColor: '#f87171',
      text: '"Everyone!! Finish your breakfast and head to the common area. We\'ll be visiting Church today for Selection Ceremony."',
      nextId: 'wally_gate_call',
    },
    {
      id: 'wally_gate_call',
      speaker: 'WALLY',
      speakerColor: '#fbbf24',
      text: '"So it\'s finally time!! I\'ll meet you in common area Max!!"',
      nextId: null,
      onExit: onDone,
    },
  ];
}

export function getScene4DepartureScript(onDepart: () => void, onStay: () => void): DialogueNode[] {
  return [
    {
      id: 'gate_1',
      speaker: 'WALLY',
      speakerColor: '#fbbf24',
      text: '"I hope I get selected as a Shining Knight... hehe!! Well, are you ready to go?"',
      choices: [
        { label: 'Yes — Proceed to Axiom Church', nextId: null, onSelect: onDepart },
        { label: 'No — Explore the orphanage a little longer', nextId: null, onSelect: onStay },
      ],
    },
  ];
}

export function getScene5CeremonyScript(
  onSelectDeity: (deity: DeityId) => void
): DialogueNode[] {
  return [
    {
      id: 'priest_1',
      speaker: 'HIGH PRIEST OF AXIOM',
      speakerColor: '#fb7185',
      text: '"Welcome, children of Hella. At age fifteen, tradition demands you select a deity path and journey to their training village. Choose wisely—your path determines your strength!"',
      choices: [
        {
          label: '1. DRAGON [Ryu] → Physical Strength & Aggressive Combat (+3 Offence)',
          nextId: 'sep_dragon',
          onSelect: () => onSelectDeity('dragon'),
        },
        {
          label: '2. PHOENIX [Agnira] → Fire Magic & Burst Spells (+3 Magic)',
          nextId: 'sep_other',
          onSelect: () => onSelectDeity('phoenix'),
        },
        {
          label: '3. GRIFFIN [Aerion] → Defense, Shielding & Vitality (+3 Defence)',
          nextId: 'sep_other',
          onSelect: () => onSelectDeity('griffin'),
        },
      ],
    },
    {
      id: 'sep_dragon',
      speaker: 'HIGH PRIEST OF AXIOM',
      speakerColor: '#fb7185',
      text: '"The Dragon Crest answers your spirit, Max! Your fate lies atop SHENLONG PEAK. As for Wally... the Phoenix Altar claims him for Agnira Sanctuary!"',
      nextId: 'wally_farewell',
    },
    {
      id: 'sep_other',
      speaker: 'HIGH PRIEST OF AXIOM',
      speakerColor: '#fb7185',
      text: '"Curious... Though your affinity leans there, the Sacred Scales of Axiom assign you to SHENLONG PEAK—domain of the Dragon Emperor! Wally shall journey to the second realm alone."',
      nextId: 'wally_farewell',
    },
    {
      id: 'wally_farewell',
      speaker: 'WALLY',
      speakerColor: '#fbbf24',
      text: '"We\'re being sent to different villages?! Promise you\'ll survive and grow strong, Max! When we meet again, we\'ll uncover everything these realms hold!"',
      nextId: null,
    },
  ];
}

export function getRyujinScript(onDone: () => void): DialogueNode[] {
  return [
    {
      id: 'ryujin_1',
      speaker: 'RYUJIN (DRAGON EMPEROR)',
      speakerColor: '#f59e0b',
      text: '"So the Church of AXIOM sends another fifteen-year-old orphan up my mountain. Welcome to Shenlong Peak, Max. I am Ryujin, chief of this village."',
      nextId: 'ryujin_2',
    },
    {
      id: 'ryujin_2',
      speaker: 'RYUJIN (DRAGON EMPEROR)',
      speakerColor: '#f59e0b',
      text: '"Before you face the Shadow Stalkers on the ridge—or dare challenge Ryu at the Summit—you must temper three pillars: Offence [J / Click], Magic [K], and Defence [L / Guard]."',
      nextId: 'ryujin_3',
    },
    {
      id: 'ryujin_3',
      speaker: 'RYUJIN (DRAGON EMPEROR)',
      speakerColor: '#f59e0b',
      text: '"Train at the Courtyard Dummies, attune at the Arcane Lantern, and test your guard at the Ward Pillar. And keep your eyes open... the Church\'s truths are thinner than mountain mist."',
      nextId: null,
      onExit: onDone,
    },
  ];
}

export function getElderRyuScript(onDone: () => void): DialogueNode[] {
  return [
    {
      id: 'elder_1',
      speaker: 'VILLAGE ELDER RYU',
      speakerColor: '#38bdf8',
      text: '"Why do you strike our dragon guardians with such venom, boy? Who taught you that the Three Deities are evil?"',
      nextId: 'elder_2',
    },
    {
      id: 'elder_2',
      speaker: 'MAX',
      speakerColor: '#60a5fa',
      text: '"The Church told us! The Deities are monsters threatening the realm!"',
      nextId: 'elder_3',
    },
    {
      id: 'elder_3',
      speaker: 'VILLAGE ELDER RYU',
      speakerColor: '#38bdf8',
      text: '"Lies! Ryu, Agnira, and Aerion are the ancient protectors of the Four Realms! It is the Church\'s \'Goddess Hella\' who drains our lands of life!"',
      nextId: 'elder_4',
    },
    {
      id: 'elder_4',
      speaker: 'MAX',
      speakerColor: '#60a5fa',
      text: '"Drains the lands...? Then what are those corrupted beasts prowling the ridge? And why did the Sisters raise us to worship Hella?"',
      nextId: 'elder_5',
    },
    {
      id: 'elder_5',
      speaker: 'VILLAGE ELDER RYU',
      speakerColor: '#38bdf8',
      text: '"Seek the ancient stone inscriptions hidden near the ridge and ruins. Then climb to the Dragon Summit—Ryu himself awaits those bold enough to question the lie."',
      nextId: null,
      onExit: onDone,
    },
  ];
}

export function getRyuRiddleScript(
  onBlessingStart: () => void,
  onFinished: () => void
): DialogueNode[] {
  return [
    {
      id: 'ryu_riddle_1',
      speaker: 'RYU — THE SOVEREIGN DRAGON',
      speakerColor: '#ef4444',
      text: '"ENOUGH, CHILD OF AXIOM. YOU STRIKE WITH THE FEROCITY THEY DRILLED INTO YOU... YET YOUR HEART HESITATES."',
      nextId: 'ryu_riddle_2',
    },
    {
      id: 'ryu_riddle_2',
      speaker: 'RYU — THE SOVEREIGN DRAGON',
      speakerColor: '#ef4444',
      text: '"ANSWER MY RIDDLE, LITTLE ORPHAN: If a shepherd feeds the flock only to harvest their golden wool at winter\'s edge—is the shepherd a savior, or a parasite?"',
      choices: [
        { label: '"A parasite... hiding behind mercy."', nextId: 'ryu_ans_1' },
        { label: '"Why does the Church call you a monster, Ryu?"', nextId: 'ryu_ans_2' },
      ],
    },
    {
      id: 'ryu_ans_1',
      speaker: 'RYU — THE SOVEREIGN DRAGON',
      speakerColor: '#ef4444',
      text: '"Clever boy. Look at your own blade—your bloodline was never meant to serve \'Goddess Hella\'. Beneath the Cathedral\'s roots sleeps Yggdrasil, draining all Three Deity Realms."',
      nextId: 'ryu_riddle_3',
    },
    {
      id: 'ryu_ans_2',
      speaker: 'RYU — THE SOVEREIGN DRAGON',
      speakerColor: '#ef4444',
      text: '"Because the thief always names the guardian a beast! The Church of AXIOM binds Dragon, Phoenix, and Griffin through fear—while \'Goddess Hella\' feasts on the realms!"',
      nextId: 'ryu_riddle_3',
    },
    {
      id: 'ryu_riddle_3',
      speaker: 'RYU — THE SOVEREIGN DRAGON',
      speakerColor: '#ef4444',
      text: '"Take my ember—my Dragon\'s Blessing. Remember your friend Wally in the distant flame. When the roots of Axiom break open... we shall meet again, Royal Heir!"',
      onEnter: onBlessingStart,
      nextId: null,
      onExit: onFinished,
    },
  ];
}
