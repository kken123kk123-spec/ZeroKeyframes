/**
 * 06 · Data story. Two to six towers. Heights start at zero and stay in proportion, so the picture never exaggerates.
 * Use positive numbers you can prove, and always name where they come from.
 */
export default {
  kicker: 'Same phone, different shapes',
  headline: 'How much of the screen do you fill?',
  rows: [ // geometry, not a survey: area of each shape at the same width, compared with 16:9
    { label: '16:9', value: 1.0 },
    { label: '1:1', value: 1.78 },
    { label: '4:5', value: 2.22 },
    { label: '3:4', value: 2.37 },
    { label: '9:16', value: 3.16, highlight: true },
  ],
  prefix: '', unit: '×', decimals: 2,
  takeaway: 'Go tall. Fill three times more.',
  source: 'Area at equal width, 16:9 = 1',

  room: '#2447E8',
  towers: ['#FFFFFF', '#FFC53D', '#FF8FB4', '#7FE0C3', '#C8FF2E', '#FF8A3D'],
  accent: '#FF4D1C', // the room floods with this when the answer lands
};
