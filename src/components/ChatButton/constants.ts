/** The button's size: the `lg` pill's and the Add bar's height. */
export const SIZE = 52;

/** From the safe area's bottom to the button's bottom edge. */
export const LIFT = 16;

/**
 * How far above the safe area's bottom a screen's scroll must end for its last row to come out from
 * under the button: the button's top (68) plus 8 (task 36 step 2). List detail and Sharing, whose last
 * rows hold controls, pad their scroll by it; Account reveals its delete confirm past it. Lists' tall
 * footer already clears it, and the screens ending in `HorizonFooter` may be covered there.
 */
export const CHAT_CLEARANCE = LIFT + SIZE + 8;
