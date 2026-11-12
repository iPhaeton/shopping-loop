import { smooth } from '../Landscape/utils';
import { FOOTER_H } from './constants';

export function land(edge: readonly (readonly [number, number])[], sx: number, dy: number, width: number) {
  return `${smooth(edge, sx, dy)} L${width},${FOOTER_H} L0,${FOOTER_H} Z`;
}
