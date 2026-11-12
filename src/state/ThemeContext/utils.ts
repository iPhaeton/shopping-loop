import { deviceTimeZone } from '../../lib/deviceTimeZone';

export function readClock() {
  return { now: new Date(), zone: deviceTimeZone() };
}
