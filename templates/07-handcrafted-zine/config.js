/**
 * 07 · Cut paper. One day in a paper landscape: morning, noon, dusk, night. The sun grows into each new sky.
 * Add your own pictures: photo: 'my-photo.jpg' tapes a print above the note.
 */
export default {
  stamp: 'Notes from today',
  title: 'Make something by hand again.',

  cards: [
    { tag: 'Noon', text: 'Go outside before you open the laptop.', photo: '' },
    { tag: 'Dusk', text: 'Keep the wobbly line. It is yours.', photo: '' },
  ],

  quote: 'Craft is care you can see.',
  author: 'ZeroKeyframes',

  // sky, sun, then hills from far to near
  morning: ['#F9E3C0', '#F2542D', '#F4A698', '#E8735A', '#2F7F6D', '#17463F'],
  noon: ['#FFC83D', '#FFF6E3', '#8CCFC0', '#2FA08C', '#F2542D', '#5E1F3D'],
  dusk: ['#F2542D', '#FFD36B', '#E03A62', '#A3245B', '#5A1D5C', '#2A1140'],
  night: ['#1C2A6B', '#FBEFD2', '#3E4FA8', '#2B3787', '#1F8A83', '#0F1640'],
};
