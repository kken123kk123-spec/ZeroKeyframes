/**
 * 04 · One line explains it. A single pen line runs through five sheets of paper and draws each idea on the way.
 * drawing: 'bubble', 'cards', 'play', 'heart' or 'question'. Or give a step its own photo: 'my-photo.jpg'.
 */
export default {
  kicker: 'In three steps',
  question: 'How do I make a video that',
  highlight: 'actually moves?', // gets the marker

  steps: [
    { title: 'Say it in one sentence.', desc: 'What should people feel when it ends?', drawing: 'bubble', photo: '' },
    { title: 'Pick one look.', desc: 'Eight styles. Choose the one that sounds like you.', drawing: 'cards', photo: '' },
    { title: 'Press play.', desc: 'Picture and sound arrive together.', drawing: 'play', photo: '' },
  ],

  closing: 'Your turn.',
  brand: 'ZeroKeyframes',

  ink: '#17151C',
  accent: '#2447E8',
  marker: '#FFD84A',
  papers: ['#FBF5E6', '#FFD84A', '#2447E8', '#FF7F5C', '#BFE8D2'], // question, step 1, step 2, step 3, closing
};
