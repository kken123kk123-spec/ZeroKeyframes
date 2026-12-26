/**
 * 08 · Showreel. Six tiles, six moving pictures. The ball picks one, the room turns into it.
 * art: 'glass', 'type', 'stage', 'line', 'bars' or 'paper'. Or show your own work: photo: 'my-shot.jpg'.
 */
export default {
  brand: 'ZeroKeyframes',
  hook: 'One idea. Six worlds.',
  finale: 'Which one is yours?',

  tiles: [ // bg floods the room, accent is the side of the tile
    { name: 'Liquid glass', art: 'glass', photo: '', bg: '#FF5A1F', fg: '#FFFFFF', accent: '#FFE9DC' },
    { name: 'Street type', art: 'type', photo: '', bg: '#C8FF2E', fg: '#0D0C10', accent: '#FF2BD6' },
    { name: 'Dark stage', art: 'stage', photo: '', bg: '#1A1030', fg: '#FF6A1F', accent: '#7A3CFF' },
    { name: 'One line', art: 'line', photo: '', bg: '#FFD84A', fg: '#17151C', accent: '#2447E8' },
    { name: 'Data story', art: 'bars', photo: '', bg: '#2447E8', fg: '#FFFFFF', accent: '#FF8FB4' },
    { name: 'Cut paper', art: 'paper', photo: '', bg: '#1F7A66', fg: '#F9E3C0', accent: '#F2542D' },
  ],

  room: '#F3E9DB',
  ball: '#FF4D1C',
};
