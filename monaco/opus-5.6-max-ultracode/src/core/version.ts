declare const __V__: string;
/** build stamp for files that change together with the code (simulation, sound): a new build never uses an old copy from the browser's cache */
export const VER = typeof __V__ === 'string' ? '?v=' + __V__ : '';
