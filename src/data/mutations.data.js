// Core mutations: recipes, timing and everything they say.
// The bodies and powers live in subjects/mutations/<id>.js.
//
// needs    ingredients the virus must contain (checked in this order; all matching mutations grow,
//          up to 3 on one subject)
// consumes symptoms from subjects/infections.js that this mutation takes over
export const STAGES = ['warning', 'buildup', 'emergence', 'final form', 'personality change'];

export const MUTATIONS = {
  doubleHead: {
    id: 'doubleHead', code: 'M01', name: 'Double Head', needs: ['twinCell'], consumes: ['twinCell'],
    hint: 'Two opinions, one neck hole', counter: 'One snack for each head',
    discovered: 'One head always tells the truth. The other never does.',
  },
  glitchSpider: {
    id: 'glitchSpider', code: 'M02', name: 'Glitch Spider', needs: ['spiderExtract', 'glitchGoo'], consumes: ['spiderExtract', 'glitchGoo'],
    hint: 'A spider that isn\'t entirely there', counter: 'Bright light freezes it. Rebooting the power calms it',
    discovered: 'Walks on walls and ceilings. Walks through glass. Please hold a flashlight.',
  },
};
export const TOTAL_CORE_MUTATIONS = 18;

// ==================================================================== DOUBLE HEAD
// second = the new head. talk = [who ('a' original, 'b' new), line, emotion]
export const DOUBLE_HEAD = {
  bruno: {
    second: { name: 'Onurb', style: 'onurb', hair: 0xc23a22, iris: 0x8a8f96, pitch: 1.5, mood: 'annoyed' },
    grow: ['My collar is getting tight. And warm. And... chewing?', 'It\'s doing a big one! It\'s doing a BIG one!'],
    intro: [['b', 'Finally. Some intelligence up here.', 'annoyed'], ['a', 'You look like me! But cross!', 'happy'], ['b', 'I have your memories. All nine of them.', 'smirk'], ['a', 'We\'re going to be best friends.', 'happy']],
    argue: [
      [['a', 'I want to sit down.', 'neutral'], ['b', 'We sat yesterday. I want to overthrow the Director.', 'angry'], ['a', 'Can we sit while we do it?', 'happy']],
      [['b', 'Stop humming.', 'annoyed'], ['a', 'That\'s not me. That\'s our stomach.', 'neutral'], ['b', 'Then stop our stomach.', 'angry']],
      [['a', 'Who gets the left arm?', 'worried'], ['b', 'I do. I have a plan for it.', 'smirk'], ['a', 'But that\'s my waving arm!', 'sad']],
      [['b', 'I am the older head.', 'annoyed'], ['a', 'You\'re four minutes old.', 'neutral'], ['b', 'Four very educational minutes.', 'smirk']],
      [['a', 'Knock knock!', 'happy'], ['b', 'No.', 'annoyed'], ['a', 'Who\'s there? ...No. No who?', 'happy']],
    ],
    steer: [['a', 'Left! The ball is left!'], ['b', 'RIGHT, you walnut!'], ['a', 'Other left!'], ['b', 'These are MY legs too!']],
    blame: [['a', 'You did that.'], ['b', 'YOU did that.']],
    interject: ['What he means is: we are suffering.', 'I do not agree with any of that.', 'Ignore him. I try to.', 'Speak for yourself. Oh wait, you can\'t.'],
    truce: [['a', 'One for me AND one for you!', 'happy'], ['b', 'Hm. This is... acceptable. You may hum.', 'smirk']],
    oneFed: { a: 'Mine was so good. Where\'s yours?', b: 'I ate. He didn\'t. Let us never speak of it.' },
    bye: [['b', 'I can feel myself becoming a shoulder again.', 'worried'], ['a', 'I\'ll miss you, grumpy me.', 'sad']],
  },
  vera: {
    second: { name: 'Arev', style: 'arev', hair: 0xff7fb0, iris: 0x4a86d8, pitch: 1.35, mood: 'happy' },
    grow: ['No. No, no. There is something in my collar and it has a PULSE.', 'It\'s inflating. Why is it INFLATING?'],
    intro: [['b', 'HI! Oh my gosh, HI! We have a ROOM!', 'happy'], ['a', 'No. Put it back.', 'scared'], ['b', 'I love your glasses! I love our elbows!', 'happy'], ['a', 'I used to be alone with my thoughts.', 'annoyed']],
    argue: [
      [['b', 'Let\'s wave at the scientists!', 'happy'], ['a', 'Let\'s remember their faces for the trial.', 'annoyed'], ['b', 'Ooh, like a scrapbook!', 'happy']],
      [['a', 'Stop smiling. It pulls on my cheek.', 'annoyed'], ['b', 'That\'s OUR cheek!', 'happy'], ['a', 'It was mine first.', 'angry']],
      [['b', 'I think Bruno is lovely.', 'happy'], ['a', 'We are not discussing this in front of him.', 'worried'], ['b', 'BRUNO! SHE THINKS YOU\'RE LOVELY!', 'laughing']],
      [['b', 'The padding is so soft! Best room ever!', 'happy'], ['a', 'It\'s a cell.', 'annoyed'], ['b', 'Best CELL ever!', 'happy']],
      [['a', 'I was having a silent moment.', 'annoyed'], ['b', 'Me too! Wasn\'t it great?', 'happy']],
    ],
    steer: [['b', 'This way! There\'s a WALL this way!'], ['a', 'No. Other way. Stop steering!'], ['b', 'Wheee!'], ['a', 'I will be sick in both mouths.']],
    blame: [['a', 'I hate this.'], ['b', 'Again! Again!']],
    interject: ['She says that because she cares!', 'What a lovely thing to say!', 'We\'re having the best time!', 'She\'s smiling on the inside. I checked.'],
    truce: [['b', 'We\'re having a PICNIC!', 'happy'], ['a', '...Fine. It\'s a nice picnic.', 'smirk']],
    oneFed: { a: 'Good. Now feed the loud one.', b: 'Yum! Do her next, she\'s cranky!' },
    bye: [['b', 'Aw, I\'m getting sleepy. Tell the elbows I said bye!', 'sad'], ['a', 'It\'s quiet. Why is it so quiet.', 'worried']],
  },
  // what the heads say about the mix currently loaded in the Virus Machine
  advice: {
    boom: ['That mix is going to explode.', 'Boom. That one goes boom.', 'Stand back from that. Far back.'],
    risky: ['It will get very hot, but it will hold.', 'Close to the limit. It will just survive.'],
    safe: ['That mix is safe.', 'Nothing to worry about. It\'s fine.', 'Calm as soup, that one.'],
  },
};

// ==================================================================== GLITCH SPIDER
export const GLITCH_SPIDER = {
  bruno: {
    grow: ['My back is doing popcorn.', 'Something just... was there. And then it wasn\'t.', 'I think I\'m taller. I think I\'m TALLER!'],
    intro: ['I have so many knees.', 'Ohhh. I can see the top of everything.'],
    ceiling: ['Vera! VERA! I\'m the lamp!', 'The floor is the ceiling now. I decided.', 'Snacks look smaller from here.'],
    web: ['I made a scarf! For the window!', 'It came out of my ELBOW.'],
    phase: ['HELLO SCIENCE ROOM!', 'Hi! I can smell your sandwiches!'],
    back: ['Aw, it put me back.', 'Your side is cold.'],
    drop: ['Legs! LEGS! Where did-', 'Ow. They forgot to load.'],
    lit: 'Ooh. Bright. Can\'t. Move. Tickles.',
    calm: ['Ahh. The buzzing stopped.', 'My knees agree with each other now.'],
    bye: ['My legs are logging off.', 'Back to two. Two is a good number.'],
  },
  vera: {
    grow: ['My spine just buffered.', 'There was a leg. A LEG. Did you see the leg?', 'Put me down. WHO IS HOLDING ME UP?'],
    intro: ['Oh. Oh, this changes things.', 'I can see the edges of the room. They\'re not finished.'],
    ceiling: ['From up here I can see your passwords.', 'I was a nervous person yesterday.', 'Don\'t look up. Oh, you looked.'],
    web: ['Now the window is MY side.', 'A little privacy, at last.'],
    phase: ['Nice lab. Shame about the glass.', 'You left a gap between the frames.'],
    back: ['Two seconds. Next time, three.', 'I\'ve seen your whiteboard now.'],
    drop: ['No, no, not NOW-', 'We do not speak of this.'],
    lit: 'Turn. That. OFF.',
    calm: ['Quiet. The static is quiet.', 'I can feel my own two legs again. Dull.'],
    bye: ['Wait. I was just getting good at this.', 'Two legs. How did I ever manage.'],
  },
};
