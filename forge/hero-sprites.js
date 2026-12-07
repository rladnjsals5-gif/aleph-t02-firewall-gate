// The original two eight-row pose sets retain their indexes. Extra rows show the lift and return between them.
export const heroSwapRows = {
  mini:   [0, 16, 17, 7, 18, 19, 8],
  cannon: [8, 20, 21, 15, 22, 23, 0],
};
export const heroReunionRows = [0, 24, 25];

export function heroSwapRow(weapon, remaining, duration) {
  const rows = heroSwapRows[weapon === "cannon" ? "cannon" : "mini"];
  const progress = Math.max(0, Math.min(1, 1-remaining/duration));
  return rows[Math.round(progress*(rows.length-1))];
}

// Leave headroom for the raised barrel, keeping each frame's feet on the same world point.
export function heroSpriteAnchor(row) {
  if (row < 7 || row >= heroReunionRows[1]) return .68;
  return row >= 8 && row <= 14 ? .81 : .74;
}
