import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Package, Plus } from 'lucide-react';

import {
  BarreProgression,
  BlocGris,
  Bouton,
  BoutonRond,
  Carte,
  Cascade,
  OngletsSegmentes,
  Page,
  Pastille,
  TitreEcran,
  VueDonnees,
  VueVide,
} from '../../composants';
import { Routes } from '../../commun/routes';
import { useDonnees } from '../../utils/useDonnees';
import { etatCommande, listerCommandes } from './api';
import './suivi.css';

const ONGLETS = [
  { cle: 'en_cours', libelle: 'En cours' },
  { cle: 'termines', libelle: 'Terminés' },
  { cle: 'annules', libelle: 'Annulés' },
];

/** Nombre de « terminés récemment » rappelés sous les envois en cours. */
const NB_TERMINES_RECENTS = 3;

/** Ouvre l'écran adapté à un colis : livré ou suivi. */
export function ouvrirColis(naviguer, colis) {
  if (colis.statut === 'livre') naviguer(Routes.colisLivre(colis.codeSuivi));
  else naviguer(Routes.colis(colis.codeSuivi));
}

/** « 3 colis », « 1 colis ». */
export function nombreDeColis(commande) {
  return `${commande.nbColis} colis`;
}

/**
 * Ce que le client doit faire pour une commande, en une ligne ; null si rien
 * n'est attendu. Un seul code de dépôt pour tous les colis de la commande.
 */
export function detailActionCommande(commande) {
  if (commande.statut === 'expiree') return 'Code expiré : réactivez l’envoi';
  if (commande.codeReception) {
    const site = commande.siteDepot?.nom;
    return `Code ${commande.codeReception.code}${site ? ` · à déposer à ${site}` : ''}`;
  }
  return null;
}

/** « 1 livré sur 3 », ou rien tant qu'aucun colis n'est livré. */
function avancement(commande) {
  if (commande.nbColis <= 1 || commande.nbColisLivres === 0) return null;
  return `${commande.nbColisLivres} livré${commande.nbColisLivres > 1 ? 's' : ''} sur ${commande.nbColis}`;
}

/**
 * Maquette A-Envois : mes envois, une ligne par commande (27/11/2026), par
 * onglet (en cours, terminés, annulés). L'onglet « En cours » rappelle aussi
 * les dernières commandes terminées.
 */
export default function EnvoisPage() {
  const naviguer = useNavigate();
  const [onglet, setOnglet] = useState('en_cours');
  const page = useDonnees(() => listerCommandes(onglet), [onglet]);
  const termines = useDonnees(() => (onglet === 'en_cours' ? listerCommandes('termines') : Promise.resolve(null)), [onglet]);

  const compteurs = page.donnees?.compteurs ?? {};
  const recents = onglet === 'en_cours' ? (termines.donnees?.commandes ?? []).slice(0, NB_TERMINES_RECENTS) : [];

  return (
    <Page titre="Mes envois" largeur="moyenne">
      <TitreEcran
        action={<BoutonRond icone={Plus} libelle="Nouvel envoi" apparence="noir" onClick={() => naviguer(Routes.envoi)} />}
      >
        Mes envois
      </TitreEcran>

      <OngletsSegmentes
        onglets={ONGLETS.map((o) => ({
          cle: o.cle,
          libelle: o.cle === 'en_cours' && compteurs.en_cours > 0 ? `${o.libelle} · ${compteurs.en_cours}` : o.libelle,
        }))}
        courant={onglet}
        onChoisir={setOnglet}
      />

      <div style={{ marginTop: 16 }}>
        <VueDonnees etat={page}>
          {(resultat) =>
            resultat.commandes.length === 0 && recents.length === 0 ? (
              <VueVide
                titre={onglet === 'en_cours' ? 'Aucun envoi en cours' : 'Rien à afficher ici'}
                message={onglet === 'en_cours' ? 'Vos envois apparaîtront ici dès votre première commande.' : undefined}
                icone={Package}
                action={
                  onglet === 'en_cours' && (
                    <Bouton compact onClick={() => naviguer(Routes.envoi)}>
                      Envoyer un colis
                    </Bouton>
                  )
                }
              />
            ) : (
              <>
                <Cascade className="grille grille--2">
                  {resultat.commandes.map((commande) =>
                    onglet === 'en_cours' ? (
                      <CarteCommande key={commande.id} commande={commande} />
                    ) : (
                      <LigneCommandeTerminee key={commande.id} commande={commande} onglet={onglet} />
                    ),
                  )}
                </Cascade>
                {recents.length > 0 && (
                  <>
                    <p className="etiquette-section" style={{ margin: '20px 0 10px', fontSize: 13, letterSpacing: 0.6 }}>
                      Terminés récemment
                    </p>
                    <Cascade className="grille grille--2">
                      {recents.map((commande) => (
                        <LigneCommandeTerminee key={commande.id} commande={commande} onglet="termines" />
                      ))}
                    </Cascade>
                  </>
                )}
              </>
            )
          }
        </VueDonnees>
      </div>
    </Page>
  );
}

/**
 * Carte d'une commande en cours : référence, état, destinataire, nombre de
 * colis et code de dépôt, ou l'avancement. Bordée d'orange quand le client
 * doit agir (déposer, réactiver).
 */
function CarteCommande({ commande }) {
  const naviguer = useNavigate();
  const etat = etatCommande(commande);
  const action = detailActionCommande(commande);
  const fait = avancement(commande);

  return (
    <Carte className={`carte-envoi${etat.urgent ? ' carte-envoi--urgente' : ''}`} onClick={() => naviguer(Routes.commande(commande.id))}>
      <div className="rangee" style={{ gap: 8 }}>
        <span className="carte-envoi__code extensible">{commande.reference}</span>
        <Pastille ton={etat.ton}>{etat.libelle}</Pastille>
      </div>
      <p className="carte-envoi__ligne" style={{ marginTop: 12 }}>
        Pour <strong>{commande.destinataireNom}</strong>
        {commande.livraisonCommune ? ` · ${commande.livraisonCommune}` : ''}
      </p>
      <p className="carte-envoi__ligne" style={{ marginTop: 3 }}>
        <strong>{nombreDeColis(commande)}</strong>
        {action ? ` · ${action}` : fait ? ` · ${fait}` : ''}
      </p>
      {!etat.urgent && commande.nbColis > 0 && (
        <div style={{ marginTop: 12 }}>
          <BarreProgression valeur={commande.nbColisLivres / commande.nbColis} />
        </div>
      )}
    </Carte>
  );
}

/** Ligne grise d'une commande terminée ou annulée : « CMD-... · 3 colis / Pour Awa · Cocody ». */
function LigneCommandeTerminee({ commande, onglet }) {
  const naviguer = useNavigate();
  const etat = etatCommande(commande, onglet);

  return (
    <BlocGris className="ligne-termine" onClick={() => naviguer(Routes.commande(commande.id))}>
      <div className="extensible">
        <p style={{ fontSize: 14.5, fontWeight: 700 }}>
          {commande.reference} · {nombreDeColis(commande)}
        </p>
        <p className="texte-secondaire" style={{ fontSize: 13, marginTop: 2 }}>
          Pour {commande.destinataireNom}
          {commande.livraisonCommune ? ` · ${commande.livraisonCommune}` : ''}
        </p>
      </div>
      <Pastille ton={etat.ton}>{etat.libelle}</Pastille>
    </BlocGris>
  );
}
