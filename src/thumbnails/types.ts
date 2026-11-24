/** A frame's place on a sprite sheet, in pixels. */
export type Tile = { x: number; y: number; width: number; height: number };

/** The size of a sprite sheet and where each frame goes on it, as sprite() lays them out. */
export type Sprite = { width: number; height: number; tiles: Tile[] };
