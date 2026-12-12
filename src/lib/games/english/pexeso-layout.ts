/**
 * How many columns the Pexeso board gets so its 3:4 cards are as large as the
 * space allows: `width` and `height` are the room for the board (the window
 * minus the header, the progress and the margins). From 3 to 8 columns; on a
 * tie the fewer columns win.
 */
export function pexesoLayout(
  cards: number,
  width: number,
  height: number,
  gap: number,
): { columns: number; cardWidth: number } {
  let best = { columns: 3, cardWidth: -Infinity };
  for (let columns = 3; columns <= 8; columns++) {
    const rows = Math.ceil(cards / columns);
    const byWidth = (width - (columns - 1) * gap) / columns;
    const byHeight = ((height - (rows - 1) * gap) / rows) * (3 / 4);
    const cardWidth = Math.min(byWidth, byHeight);
    if (cardWidth > best.cardWidth + 0.5) best = { columns, cardWidth };
  }
  return { columns: best.columns, cardWidth: Math.max(0, Math.floor(best.cardWidth)) };
}
