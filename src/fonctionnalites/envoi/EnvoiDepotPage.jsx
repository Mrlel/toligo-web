import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { LocateFixed, MapPin, Search } from 'lucide-react';

import { BarreEtapes, Bouton, EnTete, Page, PetitBouton, PiedDAction, useMessages } from '../../composants';
import { Routes } from '../../commun/routes';
import { ChoixLieu } from '../lieux/ChoixLieu';
import { positionActuelle, positionSiAutorisee } from '../lieux/api';
import { ChoixDepot } from './ChoixDepot';
import { etapesEnvoi, useEnvoi } from './EtatEnvoi';
import './envoi.css';

/**
 * Étape « Dépôt » (§9.1 ; revue du parcours du 14/12/2026) : l'expéditeur
 * choisit l'entrepôt où il apportera ses colis. Le choix est obligatoire : il
 * remplace l'adresse d'expédition, et le serveur en déduit la station qui
 * viendra les y prendre (le client ne voit pas les stations).
 *
 * La liste est triée autour de la position du téléphone, si le client l'a
 * déjà autorisée ou la donne ici, ou autour d'un lieu qu'il cherche.
 */
export default function EnvoiDepotPage() {
  const naviguer = useNavigate();
  const { afficherErreur } = useMessages();
  const { brouillon, choisirDepot, definirPositionDepot } = useEnvoi();
  const [rechercheOuverte, setRechercheOuverte] = useState(false);
  const [localisation, setLocalisation] = useState(false);

  const position = brouillon.positionDepot;

  // Position déjà autorisée : elle sert tout de suite, sans rien demander.
  useEffect(() => {
    if (position) return;
    let actif = true;
    positionSiAutorisee().then((point) => {
      if (actif && point) definirPositionDepot({ nom: 'Autour de vous', ...point });
    });
    return () => {
      actif = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const destinataire = brouillon.destinataires[0];
  if (!destinataire) return <Navigate to={Routes.envoi} replace />;

  async function autourDeMoi() {
    setLocalisation(true);
    try {
      definirPositionDepot({ nom: 'Autour de vous', ...(await positionActuelle()) });
    } catch (erreur) {
      afficherErreur(erreur);
    } finally {
      setLocalisation(false);
    }
  }

  return (
    <Page
      titre="Nouvel envoi"
      entete={<EnTete titre="Nouvel envoi" gris repli={Routes.envoiColis} />}
      pied={
        <PiedDAction arrondi>
          <Bouton disabled={!brouillon.depot?.site} onClick={() => naviguer(Routes.envoiReception)}>
            Continuer
          </Bouton>
        </PiedDAction>
      }
    >
      <BarreEtapes etapes={etapesEnvoi(brouillon)} courante={2} />
      <h2 className="envoi__question" style={{ marginTop: 12 }}>
        Où déposez-vous vos colis ?
      </h2>

      {position ? (
        <div className="position-depot">
          <MapPin size={18} aria-hidden="true" />
          <span className="extensible une-ligne">{position.nom}</span>
          <PetitBouton onClick={() => setRechercheOuverte(true)}>Changer</PetitBouton>
        </div>
      ) : (
        <>
          <div className="position-depot__actions">
            <Bouton variante="contour" compact icone={LocateFixed} enCours={localisation} onClick={autourDeMoi}>
              Autour de moi
            </Bouton>
            <Bouton variante="contour" compact icone={Search} onClick={() => setRechercheOuverte(true)}>
              Chercher un lieu
            </Bouton>
          </div>
        </>
      )}

      {position && <ChoixDepot position={position} choix={brouillon.depot} onChoisir={choisirDepot} />}

      <ChoixLieu
        ouverte={rechercheOuverte}
        onFermer={() => setRechercheOuverte(false)}
        titre="Près de quel lieu ?"
        onChoisir={(lieu) => definirPositionDepot({ nom: lieu.nom, latitude: lieu.latitude, longitude: lieu.longitude })}
      />
    </Page>
  );
}
