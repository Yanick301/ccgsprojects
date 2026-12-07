import type { RouteKey } from '../components/Shell';

export interface TourStep {
  /** Sélecteur CSS de l'élément à mettre en valeur (absent : carte centrée). */
  selector?: string;
  title: string;
  body: string;
  /** Points détaillés affichés sous le texte. */
  points?: string[];
}

export type TourId = 'connexion' | 'inscription' | 'logiciel';

export const TOURS: Record<TourId, { titre: string; steps: TourStep[] }> = {
  connexion: {
    titre: 'Visite de la connexion',
    steps: [
      {
        title: 'Bienvenue dans COMPTA+',
        body: 'COMPTA+ est un logiciel de comptabilité SYSCOHADA et SYSCEBNL, avec le cabinet CCGS Conseils et Expertises. Vous choisissez votre type de comptabilité, vous vous connectez, puis vous ouvrez un dossier. Cette visite couvre la connexion.',
        points: ['Échap quitte la visite.', 'Le bouton « Visite guidée » la relance.'],
      },
      {
        selector: '[data-tour="auth-type"]',
        title: 'Type de comptabilité',
        body: 'Ce choix fixe le plan comptable et les états financiers chargés.',
        points: [
          'SYSCEBNL Associations : associations, ONG, fondations et ordres.',
          'SYSCEBNL Projets : projets de développement, fonds dédiés et bailleurs.',
          'SYSCOHADA Révisé : sociétés commerciales, PME et cabinets.',
        ],
      },
      {
        selector: '[data-tour="auth-tabs"]',
        title: 'Votre profil',
        body: 'Choisissez l’onglet qui correspond à votre accès.',
        points: [
          'Administration : crée les dossiers, clôture les exercices et gère les sous-comptes.',
          'Collaboration : sous-compte avec le rôle Saisie ou Valideur.',
          'Inspection : sous-compte en lecture seule, avec une date d’expiration.',
          'Inscription : crée un compte d’administration.',
        ],
      },
      {
        selector: '#login-email',
        title: 'Adresse e-mail',
        body: 'Saisissez l’adresse utilisée à l’inscription.',
      },
      {
        selector: '#login-pass',
        title: 'Mot de passe',
        body: 'Cliquez sur l’œil pour afficher ou masquer le mot de passe.',
        points: ['Mot de passe oublié : un code à 6 chiffres vous permet d’en définir un nouveau.'],
      },
      {
        selector: 'form button[type="submit"]',
        title: 'Se connecter',
        body: 'Ce bouton ouvre la page Accueil, qui liste vos dossiers. En cas d’erreur, le message indique quoi corriger.',
      },
    ],
  },
  inscription: {
    titre: 'Visite de l’inscription',
    steps: [
      {
        title: 'Créer un compte d’administration',
        body: 'L’inscription crée le compte d’administration et votre première comptabilité.',
        points: ['Les champs marqués d’une étoile sont obligatoires.', 'Vous ajouterez d’autres dossiers et des sous-comptes ensuite.'],
      },
      {
        selector: '#reg-nom',
        title: 'Votre nom',
        body: 'Votre nom apparaît dans le journal d’audit, à côté de chacune de vos actions.',
      },
      {
        selector: '#reg-structure',
        title: 'Nom de l’entité',
        body: 'Saisissez le nom de votre société, de votre association ou de votre projet. Il devient le nom du premier dossier.',
      },
      {
        selector: '#reg-type',
        title: 'Type de comptabilité',
        body: 'Choisissez SYSCEBNL Associations, SYSCEBNL Projets ou SYSCOHADA Révisé. Le plan comptable correspondant est chargé.',
      },
      {
        selector: '#reg-regime',
        title: 'Système',
        body: 'Normal (SN) : liasse complète. Allégé (SMT) : états simplifiés pour les très petites entités.',
      },
      {
        selector: '#reg-pays',
        title: 'Pays OHADA',
        body: 'Le pays fixe la devise, les taux de TVA et les mentions des états financiers.',
      },
      {
        selector: '#reg-email',
        title: 'E-mail',
        body: 'Cette adresse sert à vous connecter et à récupérer un mot de passe oublié. Utilisez une adresse que vous lisez.',
      },
      {
        selector: '#reg-pass',
        title: 'Mot de passe',
        body: 'Saisissez au moins 6 caractères, puis confirmez-les dans le champ suivant.',
        points: ['Ne partagez pas ce mot de passe.', 'Créez un sous-compte pour chaque collaborateur.'],
      },
      {
        selector: 'form button[type="submit"]',
        title: 'Créer le compte',
        body: 'Le logiciel crée le compte, charge le plan comptable et ouvre l’exercice. Vous arrivez sur la page Accueil.',
      },
    ],
  },
  logiciel: {
    titre: 'Visite du logiciel',
    steps: [
      {
        title: 'Votre espace de travail',
        body: 'Les menus se trouvent dans la barre du haut. Cette visite présente chaque zone.',
        points: ['Le bouton « ? » ouvre l’aide.', 'Échap quitte la visite.'],
      },
      {
        selector: 'nav[aria-label="Menus du logiciel"]',
        title: 'Les 5 menus',
        body: 'Cliquez sur un menu pour voir ses pages.',
        points: [
          'Fichier : Accueil, Tableau de bord, Guide, Abonnement, Sauvegarde, Restauration, Paramètres.',
          'Définitions : comptes, budget, analytique, consolidation, immobilisations, équipe et accès.',
          'Saisies : écritures, pièces, imports, report N-1, clôture, lettrage, contrôle interne.',
          'Journaux : un journal par code (achats, ventes, banque, caisse, opérations diverses).',
          'Éditions : journaux, grand livre, états généraux, états financiers, FEC, états d’audit.',
        ],
      },
      {
        selector: '[data-tour="dossier"]',
        title: 'Dossier actif',
        body: 'Un dossier correspond à une entité : société, association ou projet. Changez de dossier ici, sans vous déconnecter.',
      },
      {
        selector: '[aria-label="Exercice actif"], [data-tour="exercice"]',
        title: 'Exercice',
        body: 'C’est la période comptable en cours. Un exercice clos passe en lecture seule.',
      },
      {
        selector: '[title^="Recherche rapide"]',
        title: 'Recherche rapide',
        body: 'Tapez Ctrl+K (ou Cmd+K) puis quelques lettres pour trouver une page, un compte ou une écriture.',
      },
      {
        selector: '[aria-label="Notifications"]',
        title: 'Alertes',
        body: 'Le logiciel signale les brouillons à valider, les écritures déséquilibrées, les exercices à clôturer et les accès qui expirent.',
      },
      {
        selector: '[data-tour="cta"]',
        title: 'Saisir une écriture',
        body: 'Ce bouton ouvre la saisie depuis n’importe quelle page. Le total des débits doit égaler le total des crédits.',
        points: [
          'Brouillon : modifiable, absent de la balance et des états.',
          'Validée : verrouillée. Pour corriger, extournez la pièce.',
          'En lecture seule, le bouton est inactif.',
        ],
      },
      {
        selector: '[data-tour="aide"]',
        title: 'Aide',
        body: 'Ce bouton ouvre une fiche par page : à quoi elle sert et comment l’utiliser. Vous pouvez aussi y relancer cette visite.',
      },
    ],
  },
};

export interface HelpEntry {
  route: RouteKey;
  menu: 'Fichier' | 'Définitions' | 'Saisies' | 'Journaux' | 'Éditions';
  titre: string;
  but: string;
  etapes: string[];
  astuces: string[];
}

export const HELP: HelpEntry[] = [
  {
    route: 'dossiers', menu: 'Fichier', titre: 'Accueil et dossiers',
    but: 'Liste vos comptabilités. Vous pouvez en ouvrir ou en créer une.',
    etapes: ['Choisissez un type : SYSCEBNL Associations, SYSCEBNL Projets ou SYSCOHADA Révisé.', 'Cliquez sur « Démarrer » pour créer une comptabilité, ou sur une carte pour ouvrir un dossier.', 'Filtrez par nom ou par sigle avec la recherche. Les boutons Tableau et Cartes changent l’affichage.', 'Pour créer un dossier, saisissez le nom, le référentiel, le système (Normal ou Allégé), le pays et les dates de l’exercice.'],
    astuces: ['Seule l’administration crée un dossier.', 'Chaque dossier a son plan comptable et ses exercices.'],
  },
  {
    route: 'dashboard', menu: 'Fichier', titre: 'Tableau de bord',
    but: 'Résume l’état de la comptabilité.',
    etapes: ['Lisez les 4 indicateurs : résultat provisoire, trésorerie, créances clients, dettes fournisseurs.', 'Survolez le graphique pour voir les produits et charges de chaque mois. Vue tableau affiche les chiffres.', 'Dans « À traiter », cliquez sur une ligne pour ouvrir la page concernée.', 'Les boutons Balance et États financiers ouvrent ces états.'],
    astuces: ['Les brouillons ne sont pas comptés.', 'Cliquez sur un indicateur pour voir son détail.'],
  },
  {
    route: 'guide', menu: 'Fichier', titre: 'Guide d’utilisation',
    but: 'Apprendre la comptabilité par la pratique.',
    etapes: ['Le simulateur montre l’effet d’une écriture sur les comptes.', 'L’onglet Classes présente les classes 1 à 9 du plan comptable.', 'Le quiz vérifie vos acquis.'],
    astuces: ['Rien de ce que vous faites ici ne modifie votre dossier.'],
  },
  {
    route: 'abonnement', menu: 'Fichier', titre: 'Abonnement',
    but: 'Affiche la formule en cours et ses limites.',
    etapes: ['Consultez la formule active et ses fonctions.', 'Comparez les formules avant de changer.'],
    astuces: ['Seule l’administration modifie l’abonnement.'],
  },
  {
    route: 'imports', menu: 'Fichier', titre: 'Sauvegarde, restauration et passerelles',
    but: 'Importe et exporte vos données : écritures, balance, plan comptable, FEC.',
    etapes: ['Choisissez l’onglet : Écritures, Balance, Plan comptable ou Exports.', 'Importez un fichier Excel (.xlsx), CSV ou TSV. Pour un classeur Excel, le logiciel lit la première feuille, titres de colonnes en ligne 1. Un aperçu s’affiche avant l’import.', 'Corrigez les lignes signalées, puis confirmez.', 'Dans Exports, téléchargez le classeur Excel, la sauvegarde complète en JSON, les fichiers Hypersoft, Perfecto et Sage, ou le FEC à 18 colonnes.'],
    astuces: ['Les formats Hypersoft, Perfecto et Sage sont des modèles de colonnes. Testez avec un petit fichier réel avant un import complet.', 'Faites une sauvegarde avant toute restauration.', 'Un import ne valide jamais les écritures : elles arrivent en brouillon.'],
  },
  {
    route: 'parametres', menu: 'Fichier', titre: 'Paramètres',
    but: 'Règle le dossier, l’apparence et la sécurité.',
    etapes: ['Modifiez les informations de l’entité : nom, NIF, adresse.', 'Choisissez le thème clair ou sombre.', 'Changez votre mot de passe et vos préférences.'],
    astuces: ['Les changements sont notés dans le journal d’audit.'],
  },
  {
    route: 'plan', menu: 'Définitions', titre: 'Liste des comptes',
    but: 'Consulter et compléter le plan comptable.',
    etapes: ['Recherchez un compte par numéro ou par libellé.', 'Filtrez par classe (1 à 9).', 'Cliquez sur « Nouveau compte » pour ajouter un compte auxiliaire ou un sous-compte.', 'Désactivez un compte inutilisé au lieu de le supprimer.'],
    astuces: ['Un compte utilisé dans une écriture ne peut pas être supprimé.', 'Les comptes officiels du référentiel sont protégés.'],
  },
  {
    route: 'budget', menu: 'Définitions', titre: 'Gestion budgétaire',
    but: 'Fixer des budgets par compte et suivre les écarts avec le réalisé.',
    etapes: ['Saisissez le prévu mensuel ou annuel de chaque compte.', 'Comparez-le au réalisé, calculé depuis les écritures validées.', 'Repérez les écarts en rouge.'],
    astuces: ['Seules les écritures validées entrent dans le réalisé.'],
  },
  {
    route: 'analytique', menu: 'Définitions', titre: 'Imputation analytique',
    but: 'Répartir charges et produits par projet, bailleur ou activité.',
    etapes: ['Créez les axes et les sections analytiques.', 'À la saisie, imputez chaque ligne à une section.', 'Consultez les résultats par section.'],
    astuces: ['En SYSCEBNL Projets, elle sert à suivre chaque financement.'],
  },
  {
    route: 'consolidation', menu: 'Définitions', titre: 'Consolidation',
    but: 'Regrouper les comptes de plusieurs entités.',
    etapes: ['Sélectionnez les dossiers à regrouper.', 'Vérifiez les éliminations entre entités.', 'Éditez les états consolidés.'],
    astuces: ['Les dossiers doivent avoir le même référentiel et la même devise.'],
  },
  {
    route: 'immobilisations', menu: 'Définitions', titre: 'Immobilisations',
    but: 'Suivre les biens durables et leurs amortissements.',
    etapes: ['Ajoutez un bien avec sa date d’acquisition, sa valeur et sa durée.', 'Choisissez la méthode : linéaire ou dégressif.', 'Générez les écritures de dotation de l’exercice.', 'Enregistrez une cession quand le bien sort de l’actif.'],
    astuces: ['Les dotations arrivent en brouillon. Relisez-les avant de valider.'],
  },
  {
    route: 'equipe', menu: 'Définitions', titre: 'Équipe et accès',
    but: 'Créer des sous-comptes et fixer leurs droits.',
    etapes: ['Cliquez sur « Nouveau sous-compte ».', 'Choisissez le rôle : Saisie, Valideur ou Inspection.', 'Pour Inspection, fixez une date d’expiration.', 'Attribuez les dossiers que la personne peut ouvrir.'],
    astuces: ['Créez un compte par personne : le journal d’audit indique ainsi qui a fait quoi.', 'L’accès Inspection se coupe à la date d’expiration.'],
  },
  {
    route: 'saisie', menu: 'Saisies', titre: 'Écritures',
    but: 'Enregistrer les opérations en partie double.',
    etapes: ['Choisissez le journal et la date de la pièce.', 'Saisissez la référence de la pièce et un libellé général.', 'Sur chaque ligne, choisissez le compte, le tiers si besoin, puis le montant au débit ou au crédit.', 'Surveillez la jauge : vous ne pouvez valider que si le débit égale le crédit.', 'Cliquez sur « Enregistrer brouillon » pour continuer plus tard, ou sur « Valider l’écriture » pour la verrouiller.', 'Le registre en dessous liste les écritures. Vous pouvez les soumettre, valider, dupliquer ou extourner.'],
    astuces: ['« Proposer un compte » propose une imputation d’après vos écritures. Rien n’est appliqué sans votre accord.', 'Tab passe au champ suivant. « Mémo Débit / Crédit » rappelle le sens des comptes.', 'Une écriture validée ne se modifie plus. Utilisez « Extourner ».'],
  },
  {
    route: 'pieces', menu: 'Saisies', titre: 'Pièces comptables',
    but: 'Rattacher les justificatifs (factures, relevés, reçus) aux écritures.',
    etapes: ['Ajoutez une pièce avec sa date, sa référence et son montant.', 'Liez-la à une écriture.', 'Filtrez pour retrouver les pièces sans écriture.'],
    astuces: ['Reprenez le numéro du document papier.'],
  },
  {
    route: 'cloture', menu: 'Saisies', titre: 'Report N-1 et clôture',
    but: 'Reporter les soldes et clôturer l’exercice.',
    etapes: ['Vérifiez qu’il ne reste aucun brouillon.', 'Contrôlez l’équilibre de la balance.', 'Lancez la clôture. Le résultat est calculé et l’exercice passe en lecture seule.', 'Ouvrez le nouvel exercice et reportez les soldes (à-nouveaux).'],
    astuces: ['La clôture est définitive. Faites une sauvegarde avant.', 'Seule l’administration peut clôturer.'],
  },
  {
    route: 'lettrage', menu: 'Saisies', titre: 'Lettrage et rapprochement',
    but: 'Associer les factures à leurs règlements et le relevé bancaire à la comptabilité.',
    etapes: ['Onglet Lettrage : choisissez un compte tiers (411 clients ou 401 fournisseurs).', 'Cochez les lignes qui se compensent, par exemple une facture et son règlement.', 'Cliquez sur « Lettrer la sélection ». La somme des débits doit égaler celle des crédits.', 'Onglet Rapprochement bancaire : pointez les lignes du relevé avec le compte 521.', 'Onglet Tiers : consultez les soldes par client ou fournisseur.'],
    astuces: ['Chaque ligne lettrée reçoit une lettre (AA, AB…).', 'Vous pouvez délettrer une ligne en cas d’erreur.'],
  },
  {
    route: 'controle', menu: 'Saisies', titre: 'Contrôle interne',
    but: 'Repérer les anomalies avant la clôture.',
    etapes: ['Lancez les contrôles : écritures déséquilibrées, comptes inconnus, dates hors exercice.', 'Ouvrez chaque anomalie pour la corriger.', 'Relancez jusqu’à zéro anomalie.'],
    astuces: ['Lancez ce contrôle à chaque fin de mois.'],
  },
  {
    route: 'journaux', menu: 'Journaux', titre: 'Journaux',
    but: 'Consulter les écritures d’un journal : achats, ventes, banque, caisse, opérations diverses.',
    etapes: ['Choisissez le journal dans le menu Journaux.', 'Parcourez les écritures par date et par numéro.', 'Exportez le journal en PDF.'],
    astuces: ['Le code du journal figure dans le numéro de la pièce.'],
  },
  {
    route: 'grand-livre', menu: 'Éditions', titre: 'Grand livre',
    but: 'Voir les mouvements d’un ou plusieurs comptes.',
    etapes: ['Choisissez la période et la plage de comptes.', 'Activez les options : comptes à solde nul, lettrage, tiers.', 'Éditez à l’écran, ou exportez en PDF ou CSV.'],
    astuces: ['Le solde progressif se lit ligne par ligne.'],
  },
  {
    route: 'balance', menu: 'Éditions', titre: 'États généraux et balance',
    but: 'Contrôler les soldes de tous les comptes.',
    etapes: ['Choisissez la balance générale ou auxiliaire.', 'Vérifiez que le total des débits égale celui des crédits.', 'Ouvrez un compte pour voir ses écritures.'],
    astuces: ['Une balance déséquilibrée indique une erreur. Corrigez-la avant la clôture.'],
  },
  {
    route: 'etats', menu: 'Éditions', titre: 'États financiers',
    but: 'Produire les états SYSCOHADA ou SYSCEBNL.',
    etapes: ['Choisissez le référentiel du dossier.', 'SYSCOHADA : Bilan, Compte de résultat, SIG, Tableau des flux de trésorerie, Notes annexes.', 'SYSCEBNL : Bilan, Compte de résultat (emplois et ressources), Notes.', 'Vérifiez que l’actif égale le passif, puis exportez.'],
    astuces: ['Seules les écritures validées sont prises en compte.'],
  },
  {
    route: 'audit', menu: 'Éditions', titre: 'États d’audit',
    but: 'Consulter la trace de toutes les actions.',
    etapes: ['Filtrez par utilisateur, par date ou par type d’action.', 'Ouvrez une ligne pour voir l’avant et l’après.', 'Exportez le journal pour votre commissaire aux comptes.'],
    astuces: ['Le journal ne peut pas être modifié.'],
  },
];
