// Aircraft stations in metres along the fuselage. Each interior assembly
// works in its own local coordinates. Windows, seat numbers, listener
// position and the outer skin all use these same attachment points.
export const windowPitch=.641;
export const windowOrigin=-6.4;
export const firstWindow=-7,lastWindow=28;
export const cabinOffset=-3*windowPitch;
export const foreStation=firstWindow+3,aftStation=lastWindow+3;
export const firstRow=-3,lastRow=24;
export const frontDivider=-11.521-cabinOffset;
export const unoccupied=new Set(['-3:1','3:4','8:1','12:4','19:2','23:4']);
