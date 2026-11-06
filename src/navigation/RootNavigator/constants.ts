/** The launch emblem, the same image the native splash shows (`app.json`), one per theme. */
export const EMBLEM = {
  day: require('../../../assets/splash/emblem-day.png'),
  night: require('../../../assets/splash/emblem-night.png'),
};

/** Its width on the splash, `imageWidth` in `app.json` — measured off the launch mockups. */
export const EMBLEM_SIZE = 152;

/** Lets the splash go even if the emblem never reports loading, rather than hold the app closed. */
export const EMBLEM_WAIT_MS = 1500;
