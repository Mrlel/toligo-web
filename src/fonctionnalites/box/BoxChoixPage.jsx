import { useCallback, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Archive, Lock, Luggage, Package } from 'lucide-react';

import {
  Bouton,
  Carte,
  Cascade,
  EncadreInfo,
  EnTete,
  Option,
  Page,
  PiedDAction,
  useMessages,
  useRetour,
  VueVide,
} from '../../composants';
import { Routes } from '../../commun/routes';
import { jourEtHeure, majuscule, prix } from '../../utils/formatage';
import { AttentePaiement, fermerOnglet, ouvrirPagePaiement, preparerOngletPaiement, verifierPaiement } from '../paiement/paiement';
import { libelleDuree, listerLocations, nomCourt, reserverFormat } from './api';
import './box.css';

/**
 * Maquette A-Box-Choix (étape 2 sur 2) : choix du format de box et paiement
 * (14/12/2026). Le client voit les dimensions intérieures et un exemple d'objet
 * de chaque format ; le serveur lui attribue un box libre du format, dont le
 * numéro s'affiche avec la confirmation. La recherche et les formats arrivent
 * de l'écran « Que stockez-vous ? ».
 */
export default function BoxChoixPage() {
  const { state } = useLocation();
  if (!state?.recherche) return <Navigate to={Routes.entrepots} replace />;
  return <ChoixFormat recherche={state.recherche} formats={state.formats ?? []} />;
}

function ChoixFormat({ recherche, formats }) {
  const naviguer = useNavigate();
  const retour = useRetour(Routes.entrepots);
  const { afficherMessage, afficherErreur } = useMessages();

  const [choisie, setChoisie] = useState(formats.find((format) => format.disponible) ?? null);
  const [urlPaiement, setUrlPaiement] = useState(null);
  const [enCours, setEnCours] = useState(false);

  const debut = new Date(recherche.debut);
  const fin = new Date(recherche.fin);
  const heures = Math.round((fin - debut) / 3600000);

  async function payer() {
    const onglet = preparerOngletPaiement();
    setEnCours(true);
    try {
      // Une fois la réservation créée, on garde la même page de paiement.
      const url = urlPaiement ?? (await reserverFormat(recherche, choisie));
      setUrlPaiement(url);
      if (!ouvrirPagePaiement(url, onglet)) {
        afficherMessage("Impossible d'ouvrir la page de paiement. Autorisez les fenêtres pop-up pour ce site.");
      }
    } catch (erreur) {
      fermerOnglet(onglet);
      afficherErreur(erreur);
    } finally {
      setEnCours(false);
    }
  }

  /** Vrai quand la location créée pour ce format et cette période est payée. */
  const estPayee = useCallback(async () => {
    const locations = await listerLocations();
    const location = locations.find(
      (l) => l.formatId === choisie?.id && l.debut && Math.abs(l.debut.getTime() - debut.getTime()) < 60000,
    );
    if (!location) return false;
    if (location.estActive || (await verifierPaiement(location.paiementReference))) {
      naviguer(Routes.boxConfirmee(location.id), { replace: true });
      return true;
    }
    return false;
  }, [choisie, debut.getTime(), naviguer]); // eslint-disable-line react-hooks/exhaustive-deps

  const nombre = formats.length;

  return (
    <Page
      titre="Choisissez votre format"
      entete={<EnTete titre="Choisissez votre format" sousTitre={`${nomCourt(recherche.entrepot.nom)} · étape 2 sur 2`} repli={Routes.entrepots} />}
      pied={
        choisie &&
        !urlPaiement && (
          <PiedDAction>
            <Bouton variante="accent" enCours={enCours} onClick={payer}>
              Payer {prix(choisie.prixTotal)}
            </Bouton>
            <p className="pied__note">Paiement mobile money sécurisé</p>
          </PiedDAction>
        )
      }
    >
      {/* Rappel de l'objet : « Valise cabine · 24 h  Modifier ». */}
      <div className="encadre-info" style={{ alignItems: 'center', color: 'var(--encre)', padding: '6px 4px 6px 12px' }}>
        <Luggage size={18} />
        <span className="extensible" style={{ fontSize: 13.5 }}>
          <strong>{recherche.libelleObjet}</strong> · {libelleDuree(heures)}
        </span>
        {!urlPaiement && (
          <button type="button" className="lien" onClick={retour}>
            Modifier
          </button>
        )}
      </div>

      {nombre === 0 ? (
        <VueVide titre="Aucun box à louer ici" message="Cet entrepôt ne propose pas encore de box. Essayez un autre entrepôt." icone={Package} />
      ) : (
        <>
          <p className="texte-secondaire" style={{ fontSize: 13.5, margin: '14px 0 10px' }}>
            Choisissez le format où votre objet tient.
          </p>
          <Cascade className="pile" style={{ gap: 8 }}>
            {formats.map((format) => (
              <Option
                key={format.id}
                choisie={format.id === choisie?.id}
                indicateur={false}
                desactivee={!format.disponible || (Boolean(urlPaiement) && format.id !== choisie?.id)}
                onClick={() => format.disponible && !urlPaiement && setChoisie(format)}
              >
                <div className="rangee" style={{ gap: 12 }}>
                  {format.image ? (
                    <img className="format-box__image" src={format.image} alt="" />
                  ) : (
                    <span className="lettre-box" aria-hidden="true">
                      <Archive size={20} />
                    </span>
                  )}
                  <div className="extensible">
                    <p style={{ fontSize: 15, fontWeight: 700 }}>{format.libelle}</p>
                    <p className="texte-secondaire" style={{ fontSize: 12.5, marginTop: 2 }}>
                      {[format.dimensions, format.poidsMax !== null ? `${Math.round(format.poidsMax)} kg max` : null, `${prix(format.prixParHeure)}/h`]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {format.exemple && (
                      <p className="format-box__exemple">{format.exemple}</p>
                    )}
                  </div>
                  {format.disponible ? (
                    <span className="titre" style={{ fontSize: 15 }}>
                      {prix(format.prixTotal)}
                    </span>
                  ) : (
                    <span className="format-box__complet">Complet</span>
                  )}
                </div>
              </Option>
            ))}
          </Cascade>

          {choisie && (
            <>
              <Carte style={{ marginTop: 14 }}>
                <div className="rangee" style={{ gap: 12, fontSize: 14, alignItems: 'flex-start' }}>
                  <span className="texte-secondaire">Période</span>
                  <span className="extensible demi-gras" style={{ textAlign: 'right' }}>
                    {majuscule(jourEtHeure(debut))} → {jourEtHeure(fin)}
                  </span>
                </div>
                <div className="rangee" style={{ gap: 12, fontSize: 14, marginTop: 10 }}>
                  <span className="texte-secondaire">Calcul</span>
                  <span className="extensible demi-gras" style={{ textAlign: 'right' }}>
                    {heures} h × {prix(choisie.prixParHeure)}
                  </span>
                </div>
                <hr className="separateur" style={{ margin: '10px 0' }} />
                <div className="total">
                  <h3>Total</h3>
                  <strong>{prix(choisie.prixTotal)}</strong>
                </div>
              </Carte>
              <div style={{ marginTop: 14 }}>
                <EncadreInfo icone={Lock}>
                  Après le paiement, le numéro de votre box et son code d'accès vous sont envoyés par notification et par SMS.
                </EncadreInfo>
              </div>
            </>
          )}

          {urlPaiement && (
            <div style={{ marginTop: 16 }}>
              <AttentePaiement estPaye={estPayee} onPaye={() => {}} onRelancer={payer} />
            </div>
          )}
        </>
      )}
    </Page>
  );
}
