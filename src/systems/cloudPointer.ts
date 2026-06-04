/** Map pointer to tile grid in cloud-local space (undo wind scroll offset). */
export function cloudHoverTile(
  worldX: number,
  worldY: number,
  layerOffsetX: number,
  layerOffsetY: number,
  screenToTile: (x: number, y: number) => { x: number; y: number }
): { x: number; y: number } {
  return screenToTile(worldX - layerOffsetX, worldY - layerOffsetY);
}
