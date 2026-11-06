import { useWindowDimensions } from 'react-native';

import { Sky } from '../Sky';

/**
 * The whole screen's sky, stars and all, for a `Backdrop` — Account's, which scrolls its cards and
 * `HorizonFooter` over it.
 */
export function ScreenSky() {
  const { width, height } = useWindowDimensions();
  return <Sky height={height} width={width} />;
}
