import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BellRing, ChevronRight } from 'lucide-react';

import {
  Bouton,
  Carte,
  cliquable,
  EnTete,
  IconeBox,
  LigneInfo,
  Page,
  Pastille,
  useMessages,
  VueDonnees,
} from '../../composants';
import { Routes } from '../../commun/routes';
import { jourEtHeure, prix } from '../../utils/formatage';
import { useDonnees } from '../../utils/useDonnees';
import { CodeReception } from '../envoi/CodeReception';
import { fourchetteLisible } from '../envoi/ColisCommun';
import { detailCommande, libelleModeReception, reactiverCommande } from '../envoi/api';
import { etatCommande, libelleStatutColis, tonStatutColis } from './api';
import { nombreDeColis, ouvrirColis } from './EnvoisPage';
import './suivi.css';

/** Qui paie, et quand. */
const REGLEMENTS = {
  sur_place: 'Par vous, au dépôt',
  a_la_livraison: 'Par le destinataire, à la livraison',
};

const STATUTS_PAIEMENT = {
  en_attente: 'À régler au dépôt',
  paye: 'Payé',
  a_payer_livraison: 'À payer à la livraison',
};

/**
 * Détail d'une commande de « Mes envois » (27/11/2026) : état, code de dépôt
 * (un seul pour tous les colis), colis, destinataire, expédition et paiement.
 * Un colis s'ouvre sur son suivi.
 */
export default function CommandePage() {
  const { id } = useParams();
  const [version, setVersion] = useState(0);
  const commande = useDonnees(() => detailCommande(id), [id, version]);

  return (
    <Page titre="Détail de l'envoi" largeur="moyenne" entete={<EnTete titre="Détail de l'envoi" repli={Routes.envois} />}>
      <VueDonnees etat={commande}>{(donnees) => <DetailCommande commande={donnees} onReactivee={() => setVersion((v) => v + 1)} />}</VueDonnees>
    </Page>
  );
}

function DetailCommande({ commande, onReactivee }) {
  const naviguer = useNavigate();
  const { afficherMessage, afficherErreur } = useMessages();
  const [reactivation, setReactivation] = useState(false);
  const etat = etatCommande(commande);
  const domicile = commande.modeReception === 'livraison_domicile';
  const code = commande.codeReception;

  async function reactiver() {
    setReactivation(true);
    try {
      await reactiverCommande(commande.id);
      afficherMessage('Envoi réactivé : voici votre nouveau code de dépôt.');
      onReactivee();
    } catch (erreur) {
      afficherErreur(erreur);
    } finally {
      setReactivation(false);
    }
  }

  return (
    <div className="detail-commande">
      <div className="rangee" style={{ gap: 10 }}>
        <div className="extensible">
          <p className="detail-commande__reference">{commande.reference}</p>
          {commande.creeLe && <p className="texte-secondaire" style={{ fontSize: 13, marginTop: 2 }}>Créé le {jourEtHeure(commande.creeLe)}</p>}
        </div>
        <Pastille ton={etat.ton}>{etat.libelle}</Pastille>
      </div>

      {commande.statut === 'expiree' && (
        <Carte className="carte-envoi carte-envoi--urgente" style={{ marginTop: 16 }}>
          <p className="demi-gras">Code de dépôt expiré</p>
          <p className="texte-secondaire" style={{ fontSize: 13.5, marginTop: 4 }}>
            Réactivez l’envoi pour obtenir un nouveau code.
          </p>
          <div style={{ marginTop: 12 }}>
            <Bouton variante="accent" icone={BellRing} enCours={reactivation} onClick={reactiver}>
              Réactiver l’envoi
            </Bouton>
          </div>
        </Carte>
      )}
      {code && (
        <div style={{ marginTop: 16 }}>
          <CodeReception code={code.code} expireLe={code.expireLe} site={commande.siteDepot} />
        </div>
      )}

      <Section titre={nombreDeColis(commande)}>
        {commande.colis.map((colis, i) => (
          <div key={colis.id} className="ligne-colis-commande" {...cliquable(() => ouvrirColis(naviguer, colis))}>
            <span className="rond-icone">
              <IconeBox size={19} />
            </span>
            <div className="extensible">
              <p className="demi-gras" style={{ fontSize: 14.5 }}>
                Colis {i + 1}
                {colis.format && <span className="texte-secondaire"> · {colis.format.libelle}</span>}
              </p>
              <p className="texte-secondaire" style={{ fontSize: 12.5, marginTop: 2 }}>
                {colis.codeSuivi}
              </p>
            </div>
            <Pastille ton={tonStatutColis(colis.statut)}>{libelleStatutColis(colis.statut)}</Pastille>
            <ChevronRight size={18} className="texte-secondaire" aria-hidden="true" />
          </div>
        ))}
      </Section>

      <Section titre="Destinataire">
        <LigneInfo libelle="Nom" valeur={commande.destinataireNom} />
        {commande.destinataireTelephone && (
          <LigneInfo
            libelle="Téléphone"
            valeur={<a href={`tel:${commande.destinataireTelephone}`}>{commande.destinataireTelephone}</a>}
          />
        )}
        <LigneInfo libelle="Réception" valeur={libelleModeReception(commande.modeReception) || '—'} />
        {domicile ? (
          <LigneInfo
            libelle="Adresse"
            valeur={[commande.livraisonAdresse, commande.livraisonCommune].filter(Boolean).join(', ') || '—'}
          />
        ) : (
          commande.stationArrivee && <LigneInfo libelle="Station" valeur={commande.stationArrivee.nom} />
        )}
      </Section>

      <Section titre="Expédition">
        {commande.expediteurNom && <LigneInfo libelle="Expéditeur" valeur={commande.expediteurNom} />}
        {!code && commande.siteDepot && <LigneInfo libelle="Dépôt" valeur={commande.siteDepot.nom} />}
        {commande.stationDepart && <LigneInfo libelle="Station de départ" valeur={commande.stationDepart.nom} />}
        {commande.recueLe && <LigneInfo libelle="Déposé le" valeur={jourEtHeure(commande.recueLe)} />}
      </Section>

      <Section titre="Paiement">
        <LigneInfo
          libelle={commande.montantDefinitif || !commande.estimation ? 'Montant' : 'Estimation'}
          valeur={commande.montantDefinitif || !commande.estimation ? prix(commande.montantTotal) : fourchetteLisible(commande.estimation)}
        />
        {commande.modeReglement && <LigneInfo libelle="Règlement" valeur={REGLEMENTS[commande.modeReglement] ?? commande.modeReglement} />}
        {commande.statutPaiement && (
          <LigneInfo libelle="Statut" valeur={STATUTS_PAIEMENT[commande.statutPaiement] ?? commande.statutPaiement} />
        )}
      </Section>
    </div>
  );
}

function Section({ titre, children }) {
  return (
    <section style={{ marginTop: 20 }}>
      <p className="etiquette-section" style={{ margin: '0 0 8px', fontSize: 13, letterSpacing: 0.6 }}>
        {titre}
      </p>
      <Carte style={{ padding: 4 }}>{children}</Carte>
    </section>
  );
}
