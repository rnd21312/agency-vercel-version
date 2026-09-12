/**
 * Attribution for the 3D model.
 *
 * The range is CC-BY-4.0: commercial use is allowed, crediting the author is
 * **not optional**. The licence requires the credit to travel with the work
 * wherever it is shared, which for a website means somewhere a visitor can
 * actually reach - so it is rendered in the footer, not buried in a comment.
 *
 * Adding a model without adding it here is a licence breach. `public/models/`
 * holds the file; the source is Sketchfab.
 */
export type ModelCredit = {
  /** File in `public/models`, so a reviewer can match credit to asset. */
  file: string;
  title: string;
  author: string;
  authorUrl: string;
  sourceUrl: string;
  licence: string;
  licenceUrl: string;
};

export const MODEL_CREDITS: ModelCredit[] = [
  {
    file: "mountain/scene.gltf",
    title: "Snowy Mountain - Terrain",
    author: "artfromheath",
    authorUrl: "https://sketchfab.com/artfromheath",
    sourceUrl:
      "https://sketchfab.com/3d-models/snowy-mountain-terrain-9fa3c56fd32746bcb0e06cd2c4229ca0",
    licence: "CC BY 4.0",
    licenceUrl: "http://creativecommons.org/licenses/by/4.0/",
  },
  {
    file: "blackhole/scene.gltf",
    title: "Black Hole",
    author: "NestaEric",
    authorUrl: "https://sketchfab.com/Nestaeric",
    sourceUrl:
      "https://sketchfab.com/3d-models/black-hole-e410da98b1e5445eae2acafaaa53587d",
    licence: "CC BY 4.0",
    licenceUrl: "http://creativecommons.org/licenses/by/4.0/",
  },
];
