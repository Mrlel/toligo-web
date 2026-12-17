import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Check, Info, Minus, Plus } from 'lucide-react';

import { BarreEtapes, Bouton, EnTete, Illustration, Page, PiedDAction, useMessages } from '../../composants';
import { Routes } from '../../commun/routes';
import { prenom } from '../../utils/formatage';
import { MODES_RECEPTION, refusDuLieuDeDepot } from './api';
import { etapesEnvoi, NB_MAX_COLIS, useEnvoi } from './EtatEnvoi';
import './envoi.css';

// Illustrations 3D de public/illustrations, une par mode de remise.
const ILLUSTRATIONS = {
  retrait_station: 'etagere',
  livraison_domicile: 'camion',
  box_stockage: 'coffre',
};

/**
 * Étape « Colis » (parcours en 4 étapes, 17/12/2026) : le nombre de colis et
 * la façon dont le destinataire les reçoit, sur un seul écran (anciennes
 * étapes « Colis » et « Remise »).
 *
 * Le client annonce seulement le nombre de colis : le gestionnaire de
 * l'entrepôt les pèse et les mesure au dépôt, ce qui fixe le format et le prix
 * réel. La grille indicative des prix est montrée au récapitulatif.
 *
 * En continuant, le brouillon est créé (ou remplacé) sur le serveur, qui
 * choisit la station d'arrivée et calcule l'estimation. S'il refuse le mode
 * (adresse trop loin, tarif pas encore fixé), son message s'affiche ici ; un
 * refus qui porte sur le lieu de dépôt renvoie à l'étape « Dépôt ».
 */
export default function EnvoiColisPage() {
  const naviguer = useNavigate();
  const { afficherErreur } = useMessages();
  const { brouillon, definirNbColis, choisirModeReception, enregistrerBrouillon } = useEnvoi();
  const [enCours, setEnCours] = useState(false);

  const destinataire = brouillon.destinataires[0];
  if (!destinataire) return <Navigate to={Routes.envoi} replace />;
  // L'entrepôt de dépôt est obligatoire (revue du 14/12/2026).
  if (!brouillon.depot?.site) return <Navigate to={Routes.envoiDepot} replace />;

  const { nbColis } = brouillon;
  const modeChoisi = MODES_RECEPTION.find((mode) => mode.code === brouillon.modeReception);

  async function continuer() {
    setEnCours(true);
    try {
      await enregistrerBrouillon();
      naviguer(Routes.envoiRecap);
    } catch (erreur) {
      afficherErreur(erreur);
      // §9.1 : station hors zone, site détaché… se corrige à l'étape « Dépôt ».
      if (refusDuLieuDeDepot(erreur)) naviguer(Routes.envoiDepot);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <Page
      titre="Nouvel envoi"
      entete={<EnTete titre="Nouvel envoi" gris repli={Routes.envoiDepot} />}
      pied={
        <PiedDAction arrondi>
          <Bouton enCours={enCours} onClick={continuer}>
            Continuer
          </Bouton>
        </PiedDAction>
      }
    >
      <BarreEtapes etapes={etapesEnvoi(brouillon)} courante={2} />
      <h2 className="envoi__question" style={{ marginTop: 12 }}>
        Combien de colis envoyez-vous ?
      </h2>
      <p className="envoi__sous-titre">Pour {prenom(destinataire.nom)}</p>

      <div className="compteur-colis" style={{ marginTop: 16 }}>
        <button
          type="button"
          className="compteur-colis__bouton"
          onClick={() => definirNbColis(nbColis - 1)}
          disabled={nbColis <= 1}
          aria-label="Un colis de moins"
        >
          <Minus size={22} />
        </button>
        <label className="compteur-colis__centre">
          <input
            className="compteur-colis__valeur"
            type="number"
            inputMode="numeric"
            min={1}
            max={NB_MAX_COLIS}
            value={nbColis}
            onChange={(e) => definirNbColis(Number(e.target.value))}
            aria-label="Nombre de colis"
          />
          <span className="compteur-colis__unite">colis</span>
        </label>
        <button
          type="button"
          className="compteur-colis__bouton"
          onClick={() => definirNbColis(nbColis + 1)}
          disabled={nbColis >= NB_MAX_COLIS}
          aria-label="Un colis de plus"
        >
          <Plus size={22} />
        </button>
      </div>
      <p className="envoi__note">Format et prix final fixés à la pesée, au dépôt.</p>

      <h2 className="envoi__question" style={{ marginTop: 26 }}>
        Comment {prenom(destinataire.nom)} reçoit-il ses colis ?
      </h2>
      <div className="tuiles-choix" role="radiogroup" aria-label="Mode de remise">
        {MODES_RECEPTION.map((mode) => {
          const choisi = brouillon.modeReception === mode.code;
          return (
            <button
              key={mode.code}
              type="button"
              role="radio"
              aria-checked={choisi}
              className={`tuile-choix${choisi ? ' tuile-choix--choisie' : ''}`}
              onClick={() => choisirModeReception(mode.code)}
            >
              <span className="tuile-choix__image">
                <Illustration nom={ILLUSTRATIONS[mode.code]} taille={58} />
              </span>
              <span className="tuile-choix__libelle">{mode.libelle}</span>
              {choisi && (
                <span className="tuile-choix__coche" aria-hidden="true">
                  <Check size={13} strokeWidth={3} />
                </span>
              )}
            </button>
          );
        })}
      </div>
      {modeChoisi && (
        <p className="tuile-choix-detail" aria-live="polite">
          <Info size={16} aria-hidden="true" />
          <span>
            <strong>{modeChoisi.libelle}</strong> · {modeChoisi.detail}
          </span>
        </p>
      )}
    </Page>
  );
}
