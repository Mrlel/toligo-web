import { prix } from '../../utils/formatage';

/** Morceau de l'écran « Récapitulatif » : fourchette de prix. */

/** « 1 500 – 4 500 F », ou un seul montant quand les deux bornes sont égales. */
export function fourchetteLisible({ min, max }) {
  if (min === max) return prix(min);
  // prix() se termine par « F » : on ne l'écrit qu'une fois.
  return `${prix(min).replace(/\s*F$/, '')} – ${prix(max)}`;
}
