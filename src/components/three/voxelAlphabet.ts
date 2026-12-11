// 5-row x 3-col (or 4-col for M/W) crisp pixel-block font for 3D extruded voxel letters
const GLYPHS: Record<string, string[]> = {
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  G: ['011', '100', '101', '101', '011'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '010'],
  K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  M: ['10001', '11011', '10101', '10001', '10001'],
  N: ['1001', '1101', '1011', '1001', '1001'],
  O: ['010', '101', '101', '101', '010'],
  P: ['110', '101', '110', '100', '100'],
  R: ['110', '101', '110', '101', '101'],
  S: ['011', '100', '010', '001', '110'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '101', '010'],
  W: ['10001', '10001', '10101', '11011', '10001'],
  X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'],
  ' ': ['00', '00', '00', '00', '00'],
};

export interface VoxelBlockPos {
  x: number;
  y: number;
  z: number;
}

export function buildVoxelTextPositions(
  text: string,
  voxelSize = 0.18,
): { blocks: VoxelBlockPos[]; totalWidth: number } {
  const upper = text.toUpperCase();
  const blocks: VoxelBlockPos[] = [];
  let cursorX = 0;

  for (let i = 0; i < upper.length; i++) {
    const ch = upper[i];
    const grid = GLYPHS[ch] ?? GLYPHS[' '];
    const cols = grid[0].length;
    const rows = grid.length;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c] === '1') {
          blocks.push({
            x: (cursorX + c) * voxelSize,
            y: (rows - 1 - r) * voxelSize,
            z: 0,
          });
        }
      }
    }
    cursorX += cols + 1;
  }

  const totalWidth = Math.max(0, (cursorX - 1) * voxelSize);
  // Center horizontally around X = 0
  for (const b of blocks) {
    b.x -= totalWidth / 2;
  }

  return { blocks, totalWidth };
}
