import { useNavigate } from 'react-router-dom';
import { CircleCheck, House } from 'lucide-react';

import {
  AvatarInitiales,
  BarreEtapes,
  Bouton,
  BoutonAjout,
  Carte,
  Champ,
  EnTete,
  Page,
  PetitBouton,
  PiedDAction,
  useConfirmation,
  useRetour,
} from '../../composants';
import { Routes } from '../../commun/routes';
import { useSession } from '../../session/Session';
import { afficher as afficherTelephone } from '../../utils/telephone';
import { etapesEnvoi, useEnvoi } from './EtatEnvoi';
import './envoi.css';

/**
 * Maquette A-Envoi-Adresses (étape 1) : l'expéditeur et le destinataire (un
 * seul par commande, workflow V3.3).
 *
 * Revue du 14/12/2026 : l'expéditeur est le titulaire du compte et apporte
 * lui-même ses colis ; il n'a plus d'adresse à choisir. L'entrepôt de dépôt
 * se choisit à l'étape « Dépôt ».
 */
export default function EnvoiAdressesPage() {
  const naviguer = useNavigate();
  const retour = useRetour();
  const confirmer = useConfirmation();
  const { profil } = useSession();
  const { brouillon, definirInstructions, reinitialiser } = useEnvoi();
  const { destinataires } = brouillon;

  async function quitter() {
    if (destinataires.length > 0) {
      const abandonner = await confirmer({
        titre: 'Abandonner cet envoi ?',
        texte: 'Les informations saisies seront perdues.',
        accepter: 'Abandonner',
        refuser: "Continuer l'envoi",
        danger: true,
      });
      if (!abandonner) return;
    }
    reinitialiser();
    retour();
  }

  return (
    <Page
      titre="Nouvel envoi"
      entete={<EnTete titre="Nouvel envoi" fermer gris onRetour={quitter} />}
      pied={
        <PiedDAction arrondi>
          <Bouton disabled={destinataires.length === 0} onClick={() => naviguer(Routes.envoiDepot)}>
            Continuer
          </Bouton>
        </PiedDAction>
      }
    >
      <BarreEtapes etapes={etapesEnvoi(brouillon)} courante={0} />
      <h2 className="envoi__question">Qui reçoit vos colis ?</h2>

      {/* Le trajet : l'expéditeur, puis le destinataire, reliés par un pointillé. */}
      <Carte sansMarge className="trajet-envoi">
        {destinataires.length > 0 && <span className="trajet-envoi__pointille" aria-hidden="true" />}
        <Arret
          rond={
            <span style={{ background: 'var(--encre)', color: 'var(--blanc)' }}>
              <House size={19} />
            </span>
          }
          etiquette="Expéditeur"
          titre={profil?.nomComplet ?? 'Vous'}
          lignes={[
            ...(profil?.telephone ? [afficherTelephone(profil.telephone)] : []),
            'Vous déposez vos colis dans un entrepôt Tôligo',
          ]}
        />
        {destinataires.map((destinataire, i) => (
          <Arret
            key={destinataire.cle}
            rond={<AvatarInitiales nom={destinataire.nom} rang={i} taille={42} />}
            etiquette="Destinataire"
            titre={destinataire.nom}
            lignes={[destinataire.adresse, afficherTelephone(destinataire.telephone)]}
            adresseValidee
            action="Modifier"
            onAction={() => naviguer(Routes.modifierDestinataire(i))}
          />
        ))}
      </Carte>

      {/* Un seul destinataire par commande : pour un autre, une autre commande. */}
      {destinataires.length === 0 && (
        <div style={{ marginTop: 10 }}>
          <BoutonAjout onClick={() => naviguer(Routes.envoiDestinataire)}>Ajouter le destinataire</BoutonAjout>
        </div>
      )}

      <div style={{ marginTop: 14 }}>
        <Champ
          libelle="Instructions pour la livraison"
          facultatif
          multiligne
          lignes={2}
          placeholder="Portail bleu, sonner deux fois."
          value={brouillon.instructions}
          onChange={(e) => definirInstructions(e.target.value)}
        />
      </div>
    </Page>
  );
}

/** Un arrêt du trajet : rond, étiquette (« EXPÉDITEUR »), nom, adresse, bouton. */
function Arret({ rond, etiquette, titre, lignes, action, onAction, adresseValidee = false }) {
  return (
    <div className="arret">
      <span className="arret__rond">{rond}</span>
      <div className="extensible">
        <p className="arret__etiquette">{etiquette}</p>
        <p className="arret__titre">{titre}</p>
        {lignes.map((ligne, i) =>
          i === 0 && adresseValidee ? (
            <p key={i} className="arret__ligne rangee" style={{ gap: 5 }}>
              <span className="une-ligne">{ligne}</span>
              <CircleCheck size={14} className="coche-verte" aria-label="Adresse validée" />
            </p>
          ) : (
            <p key={i} className="arret__ligne">
              {ligne}
            </p>
          ),
        )}
      </div>
      {action && <PetitBouton onClick={onAction}>{action}</PetitBouton>}
    </div>
  );
}
