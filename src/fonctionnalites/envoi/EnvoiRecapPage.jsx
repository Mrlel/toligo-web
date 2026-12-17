import { useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Check, HandCoins, Info, Package, Store, Truck, Warehouse } from 'lucide-react';

import { BarreEtapes, Bouton, Carte, EnTete, Page, PiedDAction, useMessages } from '../../composants';
import { Routes } from '../../commun/routes';
import { useSession } from '../../session/Session';
import { prenom } from '../../utils/formatage';
import { libelleModeReception } from './api';
import { etapesEnvoi, useEnvoi } from './EtatEnvoi';
import './envoi.css';

/**
 * Dernière étape (mise à jour du 26/11/2026) : récapitulatif, choix du mode
 * de paiement, puis confirmation de l'envoi. Ni estimation ni prix par format
 * depuis le 17/12/2026 : le prix n'est annoncé qu'au dépôt.
 *
 * Plus de paiement en ligne ni de photo : le prix réel est fixé au comptoir de
 * l'entrepôt, après la pesée et la mesure de chaque colis, et l'expéditeur
 * l'accepte au comptoir. Il paie alors sur place, ou c'est le
 * destinataire qui paie à la livraison.
 *
 * La confirmation émet le code de dépôt (48 h), affiché à l'écran suivant.
 */
export default function EnvoiRecapPage() {
  const naviguer = useNavigate();
  const { profil } = useSession();
  const { afficherErreur } = useMessages();
  const { brouillon, choisirModeReglement, confirmer, reinitialiser } = useEnvoi();
  const [enCours, setEnCours] = useState(false);
  // Vrai une fois la commande confirmée : le brouillon est alors vidé, et
  // l'écran ne doit pas renvoyer au début du parcours pendant qu'on le quitte.
  const termine = useRef(false);

  const commande = brouillon.commande;
  if (!commande) return termine.current ? null : <Navigate to={Routes.envoi} replace />;

  const devis = brouillon.devis;
  const surPlace = brouillon.modeReglement !== 'a_la_livraison';
  const aLaLivraisonPossible = profil?.paiementALaLivraison ?? false;
  const etapes = etapesEnvoi(brouillon);
  const nbColis = devis?.nbColis || commande.nbColisDeclares || commande.colis.length;
  const site = commande.siteDepot ?? brouillon.depot?.site ?? null;

  async function valider() {
    setEnCours(true);
    try {
      const confirmee = await confirmer();
      termine.current = true;
      naviguer(Routes.commandeConfirmee(confirmee.id), { replace: true });
      reinitialiser();
    } catch (erreur) {
      afficherErreur(erreur);
      setEnCours(false);
    }
  }

  return (
    <Page
      titre="Nouvel envoi"
      entete={<EnTete titre="Nouvel envoi" gris repli={Routes.envoiColis} />}
      pied={
        <PiedDAction arrondi>
          <Bouton enCours={enCours} onClick={valider}>
            Confirmer l’envoi
          </Bouton>
        </PiedDAction>
      }
    >
      <BarreEtapes etapes={etapes} courante={etapes.length - 1} />

      <Carte style={{ padding: 16, marginTop: 14 }}>
        <ArretRecap
          repere={<span className="repere-collecte" />}
          etiquette="Expéditeur · dépôt"
          titre={commande.expediteurNom ?? profil?.nomComplet ?? ''}
          detail={site ? `${site.nom}${site.adresse ? `, ${site.adresse}` : ''}` : ''}
        />
        <ArretRecap
          repere={<span className="repere-livraison" />}
          etiquette="Destinataire"
          titre={commande.destinataireNom}
          detail={commande.livraisonCommune ? `${commande.livraisonCommune}, ${commande.livraisonAdresse}` : commande.livraisonAdresse}
          dernier
        />

        <div className="recap-lignes">
          <LigneRecap icone={Warehouse} libelle="Dépôt" valeur={site?.nom ?? '—'} />
          <LigneRecap icone={Truck} libelle="Remise" valeur={libelleModeReception(commande.modeReception)} />
          <LigneRecap icone={Package} libelle="Colis" valeur={`${nbColis} colis`} />
        </div>
      </Carte>

      <p className="envoi__note">Le prix est fixé au dépôt, après la pesée de vos colis.</p>

      <h2 style={{ fontSize: 16, margin: '18px 0 10px' }}>Qui paie ?</h2>
      <div className="tuiles-choix tuiles-choix--deux" role="radiogroup" aria-label="Qui paie">
        <TuileReglement
          icone={Store}
          titre="Je paie au dépôt"
          detail="Espèces ou Mobile Money"
          choisie={surPlace}
          onClick={() => choisirModeReglement('sur_place')}
        />
        <TuileReglement
          icone={HandCoins}
          titre="À la livraison"
          detail={aLaLivraisonPossible ? `${prenom(commande.destinataireNom)} paie à la remise` : 'Indisponible'}
          choisie={!surPlace}
          desactivee={!aLaLivraisonPossible}
          onClick={() => choisirModeReglement('a_la_livraison')}
        />
      </div>
      {!aLaLivraisonPossible && (
        <p className="tuile-choix-detail">
          <Info size={16} aria-hidden="true" />
          <span>{profil?.motifPaiementALaLivraison ?? 'Le paiement à la livraison n’est pas disponible pour votre compte.'}</span>
        </p>
      )}
      {!surPlace && <p className="envoi__note">Après 2 refus de payer, le colis vous revient (frais de retour à votre charge).</p>}
      <p className="envoi__note">Vous pourrez encore changer d’avis au dépôt, une fois le prix réel annoncé.</p>
    </Page>
  );
}

/** Ligne du récapitulatif : icône, libellé, valeur. */
function LigneRecap({ icone: Icone, libelle, valeur }) {
  return (
    <div className="recap-ligne">
      <Icone size={18} aria-hidden="true" />
      <span className="recap-ligne__libelle">{libelle}</span>
      <span className="recap-ligne__valeur une-ligne">{valeur}</span>
    </div>
  );
}

/** Un arrêt du récapitulatif, relié au suivant par un pointillé. */
function ArretRecap({ repere, etiquette, titre, detail, dernier }) {
  return (
    <div className={`arret-recap${dernier ? ' arret-recap--dernier' : ''}`}>
      <span className="arret-recap__repere">{repere}</span>
      <div className="arret-recap__contenu">
        <div className="extensible">
          <p className="texte-secondaire" style={{ fontSize: 12.5 }}>
            {etiquette}
          </p>
          <p className="demi-gras" style={{ fontSize: 14.5 }}>
            {titre}
          </p>
          <p className="texte-secondaire une-ligne" style={{ fontSize: 12.5 }}>
            {detail}
          </p>
        </div>
      </div>
    </div>
  );
}

/** Tuile « Je paie au dépôt » / « À la livraison ». */
function TuileReglement({ icone: Icone, titre, detail, choisie, desactivee = false, onClick }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={choisie}
      disabled={desactivee}
      className={`tuile-choix${choisie ? ' tuile-choix--choisie' : ''}`}
      onClick={onClick}
    >
      <span className="tuile-choix__image">
        <Icone strokeWidth={1.6} aria-hidden="true" />
      </span>
      <span className="tuile-choix__libelle">{titre}</span>
      <span className="tuile-choix__detail">{detail}</span>
      {choisie && (
        <span className="tuile-choix__coche" aria-hidden="true">
          <Check size={13} strokeWidth={3} />
        </span>
      )}
    </button>
  );
}
