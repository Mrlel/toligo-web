import { useCallback, useEffect, useRef, useState } from 'react';
import { Marker } from 'react-leaflet';
import { ArrowUpRight, MapPin, Warehouse } from 'lucide-react';

import { Cascade, Chargement, VueErreur, VueVide } from '../../composants';
import { AjustementTaille, Cadrage, CarteOsm, iconeClient, iconeDepot } from '../../commun/carte';
import { distance } from '../../utils/formatage';
import { entrepotsDeDepot } from './api';

/**
 * Choix du lieu de dépôt (§9.1, révision du 26/11/2026) : les entrepôts Tôligo
 * proches d'une position (celle du téléphone ou un lieu cherché), du plus
 * proche au plus lointain, distances calculées par le serveur. Le client ne
 * voit pas les stations : celle qui ramasse l'entrepôt est déduite par le
 * serveur.
 *
 * Présentation (17/12/2026) : une carte avec la position et les entrepôts
 * numérotés, puis une fiche par entrepôt portant le même numéro. Toucher un
 * repère ou une fiche choisit l'entrepôt ; la fiche choisie propose
 * l'itinéraire.
 *
 * `onChoisir({ site })` est appelé dès qu'un entrepôt est retenu. Depuis le
 * 14/12/2026, le choix est obligatoire : plus de « Laisser Tôligo choisir ».
 */
export function ChoixDepot({ position, choix, onChoisir }) {
  const [sites, setSites] = useState(null);
  const [erreur, setErreur] = useState(null);
  const fiches = useRef({});

  const charger = useCallback(async () => {
    setErreur(null);
    setSites(null);
    try {
      setSites(await entrepotsDeDepot(position));
    } catch (e) {
      setErreur(e);
    }
  }, [position.latitude, position.longitude]);

  useEffect(() => {
    charger();
  }, [charger]);

  if (erreur) return <VueErreur erreur={erreur} onReessayer={charger} />;
  if (sites === null) return <Chargement message="Recherche des entrepôts…" />;
  if (sites.length === 0) {
    return (
      <VueVide
        icone={Warehouse}
        titre="Aucun entrepôt près de ce lieu"
        message="Tôligo n'a pas encore d'entrepôt par ici : cherchez un autre lieu."
      />
    );
  }

  const ici = [position.latitude, position.longitude];
  const situes = sites.filter((site) => site.latitude != null && site.longitude != null);

  // Depuis la carte : choisit l'entrepôt et amène sa fiche à l'écran.
  function choisirDepuisLaCarte(site) {
    onChoisir({ site });
    fiches.current[site.id]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  return (
    <>
      {situes.length > 0 && (
        <div className="carte-depots">
          <CarteOsm centre={ici} zoom={13}>
            <AjustementTaille />
            <Cadrage points={[ici, ...situes.map((site) => [site.latitude, site.longitude])]} marge={36} />
            <Marker position={ici} icon={iconeClient()} interactive={false} />
            {sites.map((site, i) =>
              site.latitude != null && site.longitude != null ? (
                <Marker
                  key={site.id}
                  position={[site.latitude, site.longitude]}
                  icon={iconeDepot(i + 1, choix?.site?.id === site.id)}
                  zIndexOffset={choix?.site?.id === site.id ? 1000 : 0}
                  eventHandlers={{ click: () => choisirDepuisLaCarte(site) }}
                  title={site.nom}
                />
              ) : null,
            )}
          </CarteOsm>
        </div>
      )}

      <div role="radiogroup" aria-label="Entrepôts de dépôt">
        <Cascade className="fiches-depot">
        {sites.map((site, i) => {
          const choisi = choix?.site?.id === site.id;
          const [valeur, unite] = distance(site.distanceKm).split(' ');
          return (
            <div
              key={site.id}
              ref={(element) => {
                fiches.current[site.id] = element;
              }}
              className={`fiche-depot${choisi ? ' fiche-depot--choisie' : ''}`}
            >
              <button type="button" role="radio" aria-checked={choisi} className="fiche-depot__choix" onClick={() => onChoisir({ site })}>
                <span className="fiche-depot__numero" aria-hidden="true">
                  <b>{i + 1}</b>
                </span>
                <span className="fiche-depot__texte">
                  {i === 0 && <span className="fiche-depot__badge">Le plus proche</span>}
                  <span className="fiche-depot__nom">{site.nom}</span>
                  {site.adresse && (
                    <span className="fiche-depot__adresse">
                      <MapPin size={13} aria-hidden="true" />
                      {site.adresse}
                    </span>
                  )}
                </span>
                {valeur && (
                  <span className="fiche-depot__distance">
                    <strong>{valeur}</strong>
                    {unite}
                  </span>
                )}
              </button>
              {choisi && site.latitude != null && site.longitude != null && (
                <a
                  className="fiche-depot__itineraire"
                  href={`https://www.google.com/maps/dir/?api=1&destination=${site.latitude},${site.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Itinéraire jusqu’à l’entrepôt
                  <ArrowUpRight size={16} aria-hidden="true" />
                </a>
              )}
            </div>
          );
        })}
        </Cascade>
      </div>
    </>
  );
}
