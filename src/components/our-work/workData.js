// "Our Work" — hardcoded for now (not in Sanity yet; see the privacy notes before moving it).
// Media is temporarily reused across tiles so the layout and animations can be judged.
// Replace `media` entries with real assets in /public/work/ when they're ready.
//
// Each slide is one category of work and one composition (see spiral.js):
//   layout  'spiral' | 'mirror' | 'flip'   which way the golden rectangle is cut
//   items   1–5, largest first (item 1 gets the 13×13 square, item 2 the 8×8, …).
//           Fewer items = fewer, larger tiles. On narrow phones only the first four show.
//
// Item kinds:
//   image  { src, alt }                  next/image, cropped to fill the tile
//   video  { src, poster }               muted loop, plays only while visible
//   slide  { eyebrow, number, text, tone: 'red' | 'cream' | 'blue' }   a campaign slide set in type

const SWEET = '/work/sample-sweet.jpg';
const CRAVE = '/work/sample-crave.jpg';
const SWEET_VIDEO = '/videos/dessert.mp4';

const SWEET_ALT = 'Golden sweets piled in a bowl, softly lit (placeholder still)';
const CRAVE_ALT = 'Bruschetta topped with roasted tomatoes and herbs (placeholder still)';

export const SLIDES = [
  {
    id: 'client-work',
    label: 'Client work',
    blurb: 'Advertisements and campaigns made for brands we love.',
    layout: 'spiral',
    items: [
      { id: 'sweet-on-strangers', kind: 'video', media: { src: SWEET_VIDEO, poster: SWEET }, client: 'Marigold Confections', title: 'Sweet on Strangers', category: 'Brand anthem' },
      { id: 'crave-manifesto', kind: 'image', media: { src: CRAVE, alt: CRAVE_ALT }, client: 'Solano Hot Sauce', title: 'The Crave Manifesto', category: 'Advertisement' },
      { id: 'lights-or-whatever', kind: 'image', media: { src: SWEET, alt: SWEET_ALT }, client: 'Bayside Studios', title: 'Lights, Or Whatever', category: 'Series identity' },
      { id: 'pour-decisions', kind: 'image', media: { src: CRAVE, alt: CRAVE_ALT }, client: 'Hexa', title: 'Pour Decisions', category: 'Print' },
      { id: 'slow-cooked', kind: 'image', media: { src: SWEET, alt: SWEET_ALT }, client: 'Folio', title: 'Slow Cooked', category: 'Social' },
    ],
  },
  {
    id: 'talk-is-cheap',
    label: 'Talk Is Cheap',
    blurb: 'Our latest campaign: a handful of slides and the film that started it.',
    layout: 'flip',
    items: [
      { id: 'tic-01', kind: 'slide', slide: { eyebrow: 'Talk Is Cheap', number: '01', text: 'Talk is cheap.', tone: 'red' }, client: 'Adilicious', title: 'Talk Is Cheap', category: 'Campaign · slide 01' },
      { id: 'tic-film', kind: 'video', media: { src: SWEET_VIDEO, poster: SWEET }, client: 'Adilicious', title: 'The Film', category: 'Campaign film' },
      { id: 'tic-02', kind: 'slide', slide: { eyebrow: 'Talk Is Cheap', number: '02', text: 'Taste isn’t.', tone: 'cream' }, client: 'Adilicious', title: 'Talk Is Cheap', category: 'Campaign · slide 02' },
      { id: 'tic-still', kind: 'image', media: { src: CRAVE, alt: CRAVE_ALT }, client: 'Adilicious', title: 'On Set', category: 'Campaign still' },
      { id: 'tic-03', kind: 'slide', slide: { eyebrow: 'Talk Is Cheap', number: '03', text: 'Come hungry.', tone: 'blue' }, client: 'Adilicious', title: 'Talk Is Cheap', category: 'Campaign · slide 03' },
    ],
  },
  {
    id: 'other-work',
    label: 'Other work',
    blurb: 'Experiments, spec work and formats we couldn’t resist.',
    layout: 'mirror',
    items: [
      { id: 'pour-decisions-spec', kind: 'image', media: { src: CRAVE, alt: CRAVE_ALT }, client: 'Hexa', title: 'Pour Decisions', category: 'Spec work' },
      { id: 'slow-cooked-spec', kind: 'video', media: { src: SWEET_VIDEO, poster: SWEET }, client: 'Folio', title: 'Slow Cooked', category: 'Spec campaign' },
      { id: 'kitchen-type', kind: 'slide', slide: { eyebrow: 'Experiment', number: '04', text: 'Hot off the pass.', tone: 'red' }, client: 'Studio', title: 'Hot off the Pass', category: 'Type experiment' },
      { id: 'table-for-two', kind: 'image', media: { src: SWEET, alt: SWEET_ALT }, client: 'Studio', title: 'Table for Two', category: 'Photography' },
    ],
  },
];