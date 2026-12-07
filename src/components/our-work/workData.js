export const LAYOUTS = {
  desktop: { columns: 21, minWidth: 1280 },
  tablet: { columns: 13, minWidth: 768 },
  mobile: { columns: 8, minWidth: 0 },
};
const SWEET = '/work/sample-sweet.jpg';
const CRAVE = '/work/sample-crave.jpg';
const SWEET_VIDEO = '/videos/dessert.mp4';
export const WORK_TILES = [
  {
    id: 'sweet-on-strangers',
    kind: 'video',
    media: { src: SWEET_VIDEO, poster: SWEET },
    client: 'Marigold Confections',
    title: 'Sweet on Strangers',
    category: 'Brand anthem',
    place: { desktop: [1, 13, 1, 13], tablet: [1, 8, 1, 8], mobile: [1, 8, 1, 8] },
  },
  {
    id: 'crave-manifesto',
    kind: 'image',
    media: { src: CRAVE, alt: 'Bruschetta topped with roasted tomatoes and herbs (placeholder still)' },
    client: 'Solano Hot Sauce',
    title: 'The Crave Manifesto',
    category: 'Advertisement',
    place: { desktop: [14, 8, 1, 8], tablet: [9, 5, 1, 5], mobile: [1, 5, 9, 5] },
  },
  {
    id: 'talk-is-cheap-01',
    kind: 'slide',
    slide: { eyebrow: 'Talk Is Cheap', number: '01', text: 'Talk is cheap.', tone: 'red' },
    client: 'Adilicious',
    title: 'Talk Is Cheap',
    category: 'Campaign · slide 01',
    place: { desktop: [17, 5, 9, 5], tablet: [11, 3, 6, 3] },
  },
  {
    id: 'lights-or-whatever',
    kind: 'image',
    media: { src: SWEET, alt: 'Golden sweets piled in a bowl, softly lit (placeholder still)' },
    client: 'Bayside Studios',
    title: 'Lights, Or Whatever',
    category: 'Series identity',
    place: { desktop: [14, 3, 11, 3], tablet: [9, 2, 6, 3], mobile: [6, 3, 9, 5] },
  },
  {
    id: 'talk-is-cheap-02',
    kind: 'slide',
    slide: { eyebrow: 'Talk Is Cheap', number: '02', text: 'Taste isn’t.', tone: 'cream' },
    client: 'Adilicious',
    title: 'Talk Is Cheap',
    category: 'Campaign · slide 02',
    place: { desktop: [14, 3, 9, 2] },
  },
  {
    id: 'hexa-spec',
    kind: 'image',
    media: { src: CRAVE, alt: 'Bruschetta topped with roasted tomatoes and herbs (placeholder still)' },
    client: 'Hexa',
    title: 'Pour Decisions',
    category: 'Spec work',
    place: { desktop: [1, 8, 14, 8] },
  },
  {
    id: 'folio-spec',
    kind: 'image',
    media: { src: SWEET, alt: 'Golden sweets piled in a bowl, softly lit (placeholder still)' },
    client: 'Folio',
    title: 'Slow Cooked',
    category: 'Spec campaign',
    place: { desktop: [9, 13, 14, 8], tablet: [1, 13, 9, 8], mobile: [1, 8, 14, 5] },
  },
];
export function imageSizes(place) {
  const pct = (layout) => Math.ceil((place[layout][1] / LAYOUTS[layout].columns) * 100);
  const parts = [];
  if (place.desktop) parts.push(`(min-width: ${LAYOUTS.desktop.minWidth}px) min(${pct('desktop')}vw, ${Math.ceil(14.8 * pct('desktop'))}px)`);
  if (place.tablet) parts.push(`(min-width: ${LAYOUTS.tablet.minWidth}px) ${pct('tablet')}vw`);
  parts.push(place.mobile ? `${pct('mobile')}vw` : '50vw');
  return parts.join(', ');
} 