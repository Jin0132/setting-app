/**
 * 指揮台を中心に、距離 r を維持して扇形に椅子を並べるロジック
 * 座標系: viewBox "0 -25 100 120"、指揮台 (cx, cy)、y が大きいほど手前
 */

export type ConductorPosition = { x: number; y: number };

/** 指揮台から見て手前（奥＝小さいy）に半円を描く。角度は数学角（0=右、π/2=上＝奥） */
function arcPoint(
  conductor: ConductorPosition,
  r: number,
  angleRad: number
): { x: number; y: number } {
  return {
    x: conductor.x + r * Math.cos(angleRad),
    y: conductor.y - r * Math.sin(angleRad),
  };
}

/**
 * 指揮台との距離 r を維持しつつ、指定角度範囲 [startRad, endRad] に等間隔で count 個の座標を並べる
 * 角度は数学角: 0=右、π/2=奥、π=左
 */
export function placeSeatsInSector(
  conductor: ConductorPosition,
  r: number,
  startRad: number,
  endRad: number,
  count: number
): Array<{ x: number; y: number }> {
  if (count <= 0) return [];
  if (count === 1) {
    const mid = (startRad + endRad) / 2;
    return [arcPoint(conductor, r, mid)];
  }
  const step = (endRad - startRad) / (count - 1);
  return Array.from({ length: count }, (_, i) =>
    arcPoint(conductor, r, startRad + step * i)
  );
}

export type SeatEntry = { id: string; x: number; y: number };

/**
 * 指揮台位置と半径から、弦楽器1列目の椅子8つを
 * 半径 r の半円上（左 π → 右 0）に等間隔で配置
 */
export function buildStringSeats(
  conductor: ConductorPosition,
  radius: number
): SeatEntry[] {
  const count = 8;
  const positions = placeSeatsInSector(conductor, radius, Math.PI, 0, count);
  return positions.map((p, i) => ({
    id: `s-${i + 1}`,
    x: p.x,
    y: p.y,
  }));
}
