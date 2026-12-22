import type { PartId } from '../geometry/types';
import { getPart } from '../parts/registry';
import { PartView } from '../render/PartView';

/** Ilustrasi satu board utuh untuk kartu galeri; viewBox memberi ruang konektor yang menonjol. */
export function BoardFigure({ partId, viewBox }: { partId: PartId; viewBox: string }) {
  return (
    <svg viewBox={viewBox} role="img" aria-label={`Ilustrasi ${getPart(partId).name}`}>
      <PartView partId={partId} x={0} y={0} showLabels={partId !== 'rpi4-b'} />
    </svg>
  );
}
