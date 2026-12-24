// Every course is a cloth: a dye and a stitch. The stitches are drawn after the eyelets and
// outlines of the kumma, the embroidered Omani cap, and tell courses apart where colour cannot.

/** Neighbours in this list stay far apart on the colour wheel. */
export const dyes = [258, 152, 88, 358, 305, 205, 42, 122, 332, 180];

/** Paths on a 12 by 12 tile. */
const stitches = [
  'M6 1.5L10.5 6L6 10.5L1.5 6zM5.5 6h1', // lozenges
  'M0 4l3-3 3 3 3-3 3 3M0 10l3-3 3 3 3-3 3 3', // zigzag
  'M3 1.4a1.6 1.6 0 1 0 .01 0M9 7.4a1.6 1.6 0 1 0 .01 0', // eyelets
  'M3 1v4M1 3h4M9 7v4M7 9h4', // crosses
  'M0 6L6 0M0 12L12 0M6 12L12 6', // twill
  'M1 5h4L3 1.6zM7 11h4L9 7.6z', // triangles
  'M1 2h4M1 4.5h4M8 1v4M10.5 1v4M2 7v4M4.5 7v4M7 8h4M7 10.5h4', // basket
  'M1.5 1.5h9v9h-9zM4.8 4.8h2.4v2.4H4.8z', // squares
  'M0 5a3 3 0 0 1 6 0a3 3 0 0 1 6 0M-3 11a3 3 0 0 1 6 0a3 3 0 0 1 6 0a3 3 0 0 1 6 0', // scallops
  'M6 1.5v9M1.5 6h9M3 3l6 6M9 3L3 9', // stars
];

const tile = (path: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="none" stroke="#000" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`,
  )}")`;
const tiles = stitches.map(tile);

/** The nth cloth, over again after the last. Use with the `cloth` class. */
export const cloth = (index: number) => ({
  '--dye': dyes[index % dyes.length],
  '--stitch': tiles[index % tiles.length],
});
