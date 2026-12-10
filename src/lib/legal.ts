/**
 * Informations juridiques de l'éditeur.
 * À COMPLÉTER par l'éditeur avant toute mise en service commerciale :
 * tant qu'un champ est vide, la page affiche « à compléter ».
 */
export const EDITEUR = {
  denomination: '',
  formeJuridique: '',
  capital: '',
  siege: '',
  immatriculation: '',
  ifu: '',
  directeurPublication: '',
  contact: '',
  hebergeur: 'Supabase (base de données) et l’hébergeur du serveur applicatif choisi par l’éditeur',
  droitApplicable: '',
  autoriteProtection: '',
};

export const VERSION_CGU = '2026-12';

export interface SectionLegale {
  titre: string;
  paragraphes: string[];
}

export const CGU: SectionLegale[] = [
  {
    titre: '1. Objet',
    paragraphes: [
      'Les présentes conditions encadrent l’utilisation du logiciel COMPTA+, un logiciel de comptabilité conforme aux référentiels SYSCOHADA révisé et SYSCEBNL, mis à disposition en ligne par l’éditeur.',
      'La création d’un compte vaut acceptation pleine et entière des présentes conditions.',
    ],
  },
  {
    titre: '2. Compte et accès',
    paragraphes: [
      'Le titulaire du compte d’administration est responsable de la confidentialité de ses identifiants et des accès qu’il accorde à ses collaborateurs et inspecteurs. Toute action réalisée avec ces accès lui est imputée.',
      'Les informations fournies à l’inscription doivent être exactes et tenues à jour.',
    ],
  },
  {
    titre: '3. Nature du service',
    paragraphes: [
      'COMPTA+ est un outil d’aide à la tenue de la comptabilité et à la production d’états financiers. Il ne remplace ni un expert-comptable, ni un commissaire aux comptes, ni un conseil fiscal.',
      'Les états financiers et la liasse e-bilan produits par le logiciel doivent être relus et validés par l’utilisateur ou son conseil avant tout dépôt. Le fichier e-bilan est une copie remplie du modèle officiel : le dépôt, le contrôle et la génération du fichier XML à destination de l’administration fiscale restent de la responsabilité de l’utilisateur.',
      'Les plans comptables, barèmes et modèles évoluent avec la réglementation ; l’éditeur s’efforce de les tenir à jour sans garantir leur exhaustivité à une date donnée.',
    ],
  },
  {
    titre: '4. Données de l’utilisateur',
    paragraphes: [
      'L’utilisateur reste propriétaire de l’ensemble des données qu’il saisit ou importe. L’éditeur ne les utilise que pour fournir le service.',
      'Les données peuvent être exportées à tout moment (FEC, CSV, PDF, Excel). À la fermeture du compte, elles sont supprimées dans le délai indiqué dans la politique de confidentialité.',
    ],
  },
  {
    titre: '5. Tarifs et paiement',
    paragraphes: [
      'Les offres, tarifs et conditions de renouvellement sont ceux affichés dans le logiciel au moment de la souscription. Toute période commencée est due. Les changements de tarif sont notifiés à l’avance.',
    ],
  },
  {
    titre: '6. Disponibilité et sauvegardes',
    paragraphes: [
      'L’éditeur met en œuvre des moyens raisonnables pour assurer la disponibilité du service et la sauvegarde des données, sans garantie d’une disponibilité ininterrompue. Les opérations de maintenance peuvent entraîner des interruptions temporaires.',
      'Il est recommandé à l’utilisateur d’exporter régulièrement ses données comptables.',
    ],
  },
  {
    titre: '7. Responsabilité',
    paragraphes: [
      'L’utilisateur est seul responsable du contenu de sa comptabilité, de l’exactitude des écritures et des déclarations déposées auprès des administrations.',
      'Dans la limite permise par la loi, la responsabilité de l’éditeur est limitée aux dommages directs et ne saurait excéder les sommes payées par l’utilisateur au cours des douze derniers mois. L’éditeur n’est pas responsable des pénalités, redressements ou pertes indirectes résultant d’une saisie erronée ou d’un dépôt tardif.',
    ],
  },
  {
    titre: '8. Propriété intellectuelle',
    paragraphes: [
      'Le logiciel, sa marque, son interface et ses modèles restent la propriété de l’éditeur. Le droit d’usage concédé est personnel, non exclusif et non transférable, pour la durée de l’abonnement. Les modèles officiels de liasse restent la propriété de l’administration qui les publie.',
    ],
  },
  {
    titre: '9. Résiliation',
    paragraphes: [
      'L’utilisateur peut cesser d’utiliser le service à tout moment. L’éditeur peut suspendre un compte en cas d’usage frauduleux, de non-paiement ou de violation des présentes conditions, après notification sauf urgence.',
    ],
  },
  {
    titre: '10. Droit applicable et litiges',
    paragraphes: [
      'Les présentes conditions sont soumises au droit indiqué dans les mentions légales. Les parties recherchent une solution amiable avant toute action judiciaire.',
      'L’éditeur peut modifier ces conditions ; la version en vigueur est celle publiée dans le logiciel, et les modifications substantielles sont notifiées aux titulaires de compte.',
    ],
  },
];

export const CONFIDENTIALITE: SectionLegale[] = [
  {
    titre: 'Données traitées',
    paragraphes: [
      'Données de compte : nom, adresse e-mail, nom de la structure, mot de passe (conservé uniquement sous forme chiffrée irréversible).',
      'Données comptables : dossiers, plans comptables, écritures, pièces, tiers, états financiers et identité de l’entité, saisis par l’utilisateur.',
      'Données techniques : journaux de connexion et piste d’audit des écritures, nécessaires à la sécurité et à la traçabilité.',
    ],
  },
  {
    titre: 'Finalités et base du traitement',
    paragraphes: [
      'Les données sont traitées pour fournir le service (exécution du contrat), assurer la sécurité et la traçabilité comptable (intérêt légitime et obligations légales), et envoyer les messages liés au compte (confirmation, réinitialisation de mot de passe, invitations).',
      'Aucune donnée comptable n’est vendue, ni utilisée à des fins publicitaires, ni transmise à un tiers pour son propre usage.',
    ],
  },
  {
    titre: 'Cloisonnement et sécurité',
    paragraphes: [
      'Chaque dossier est isolé ; l’accès dépend du rôle attribué (Administration, Collaboration, Inspection). Les échanges sont chiffrés en transit, les mots de passe sont hachés, et les écritures validées sont consignées dans une piste d’audit.',
      'En cas d’incident affectant des données personnelles, l’éditeur en informe les titulaires de compte concernés et l’autorité compétente dans les délais légaux.',
    ],
  },
  {
    titre: 'Sous-traitants et hébergement',
    paragraphes: [
      'Les données sont hébergées chez des prestataires techniques (base de données et serveur applicatif) liés à l’éditeur par contrat. La liste à jour des sous-traitants et la localisation de l’hébergement sont communiquées sur demande.',
    ],
  },
  {
    titre: 'Durée de conservation',
    paragraphes: [
      'Les données du compte et des dossiers sont conservées pendant la durée de l’abonnement. À la fermeture du compte, elles sont supprimées sous 90 jours, sauf obligation légale de conservation. L’utilisateur reste tenu de conserver sa comptabilité pendant la durée légale applicable dans son pays.',
    ],
  },
  {
    titre: 'Vos droits',
    paragraphes: [
      'Vous disposez d’un droit d’accès, de rectification, d’effacement, d’opposition et de portabilité de vos données. Vous pouvez exporter vos données à tout moment depuis le logiciel (FEC, CSV, PDF, Excel) et exercer vos droits en écrivant au contact indiqué dans les mentions légales.',
      'Vous pouvez également saisir l’autorité de protection des données personnelles de votre pays.',
    ],
  },
];
