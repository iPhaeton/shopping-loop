import type { ReactNode } from 'react';

import type { Palette } from '../../theme/types';

export type CelestialGraphicProps = { isDay: boolean; colors: Palette };

export type Props = { ground: string; children?: ReactNode };
