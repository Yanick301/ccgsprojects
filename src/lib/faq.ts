export interface FaqItem { q: string; r: string }
export interface FaqGroup { id: string; titre: string; items: FaqItem[] }

export const FAQ: FaqGroup[] = [
  {
    id: 'demarrer', titre: 'Démarrer',
    items: [
      { q: 'À qui s’adresse COMPTA+ ?', r: 'Aux cabinets, sociétés commerciales, PME, associations, ONG, fondations et projets de développement qui tiennent leur comptabilité en SYSCOHADA révisé ou en SYSCEBNL.' },
      { q: 'Quelle différence entre les trois logiciels proposés ?', r: 'SYSCOHADA Révisé : sociétés commerciales, système normal ou allégé. SYSCEBNL Associations : associations, ONG, fondations et ordres. SYSCEBNL Projets : même base, avec suivi par projet et par bailleur, conventions de financement et ventilation analytique.' },
      { q: 'Comment commencer ?', r: 'Cliquez sur « Se connecter au logiciel » et choisissez votre type de comptabilité. Puis créez un compte d’administration. Le logiciel charge le plan comptable et ouvre la liste de vos entités.' },
      { q: 'Comment créer mon premier dossier ?', r: 'L’inscription crée votre premier dossier avec son plan comptable. Pour en ajouter, cliquez sur « Démarrer » sur la page Accueil.' },
      { q: 'Faut-il installer quelque chose ?', r: 'Non. COMPTA+ fonctionne dans le navigateur. Vous pouvez aussi l’installer comme une application depuis la page Installation.' },
    ],
  },
  {
    id: 'comptes', titre: 'Comptes et accès',
    items: [
      { q: 'Quels profils existent ?', r: 'Administration : accès à toutes les fonctions. Collaboration : sous-compte Saisie (brouillons et soumission) ou Valideur (validation des écritures). Inspection : sous-compte en lecture seule, avec une date d’expiration.' },
      { q: 'Que voit un collaborateur ?', r: 'Les entités qui lui sont attribuées, et les menus utiles à son rôle. L’équipe, l’abonnement et la clôture sont réservés à l’administration.' },
      { q: 'Que voit un inspecteur ?', r: 'Les états, journaux, grand livre, balance, tableau de bord et journal d’audit, en lecture seule. Aucun bouton de saisie, d’import ou de clôture n’apparaît, et le serveur refuse ces actions.' },
      { q: 'Comment créer un sous-compte ?', r: 'Ouvrez Définitions > Équipe et accès, puis cliquez sur « Nouveau sous-compte ». Choisissez le rôle et les dossiers. Pour Inspection, fixez la date d’expiration.' },
      { q: 'J’ai oublié mon mot de passe.', r: 'Sur la page de connexion, cliquez sur « Mot de passe oublié » et saisissez votre e-mail. Utilisez le code à 6 chiffres reçu pour définir un nouveau mot de passe.' },
    ],
  },
  {
    id: 'saisie', titre: 'Saisie et validation',
    items: [
      { q: 'Quelle différence entre brouillon et écriture validée ?', r: 'Un brouillon se modifie et n’entre ni dans la balance ni dans les états. Une écriture validée est verrouillée et comptabilisée. Pour la corriger, extournez-la.' },
      { q: 'Pourquoi ne puis-je pas valider une écriture ?', r: 'Trois conditions : le total des débits égale celui des crédits, l’exercice est ouvert, et votre rôle est Valideur ou Administration.' },
      { q: 'Le logiciel peut-il proposer un compte ?', r: 'Oui. Cliquez sur « Proposer un compte » : le logiciel propose une imputation d’après vos écritures précédentes. Elle ne s’applique qu’avec votre accord.' },
      { q: 'Comment joindre une facture ?', r: 'Ouvrez Saisies > Pièces comptables, ajoutez la pièce, puis liez-la à une écriture.' },
      { q: 'Comment lettrer les comptes clients ou fournisseurs ?', r: 'Ouvrez Saisies > Audit, rapprochement, lettrage. Choisissez le compte tiers, cochez les lignes qui se compensent, puis cliquez sur « Lettrer la sélection ».' },
    ],
  },
  {
    id: 'etats', titre: 'États et clôture',
    items: [
      { q: 'Quels états financiers sont produits ?', r: 'SYSCOHADA : bilan, compte de résultat, soldes intermédiaires de gestion, tableau des flux de trésorerie, notes annexes. SYSCEBNL : bilan, compte de résultat (emplois et ressources), notes.' },
      { q: 'Comment clôturer un exercice ?', r: 'Ouvrez Saisies > Clôture des comptes. Il ne doit rester aucun brouillon, et la balance doit être équilibrée. La clôture calcule le résultat et passe l’exercice en lecture seule. Seule l’administration peut la lancer.' },
      { q: 'Peut-on rouvrir un exercice clos ?', r: 'Non, la clôture est définitive. Faites une sauvegarde avant de clôturer. Corrigez ensuite par des écritures dans l’exercice suivant.' },
      { q: 'Qu’est-ce que le FEC ?', r: 'Le fichier des écritures comptables : un export à 18 colonnes, pour l’échange entre cabinets et les contrôles.' },
    ],
  },
  {
    id: 'compat', titre: 'Compatibilité et exports',
    items: [
      { q: 'COMPTA+ est-il compatible avec Hypersoft, Perfecto et Sage ?', r: 'Le logiciel importe et exporte écritures, balances et plans comptables en CSV, selon des modèles de colonnes Hypersoft, Perfecto et Sage 100. Ces modèles restent à valider avec de vrais fichiers. Testez d’abord avec un petit fichier.' },
      { q: 'Peut-on exporter vers Excel ?', r: 'Oui. Ouvrez Fichier > Sauvegarde. Vous pouvez exporter le classeur complet, les écritures, la balance ou le plan comptable en .xlsx. L’import accepte aussi un classeur .xlsx.' },
      { q: 'Comment sauvegarder mes données ?', r: 'Ouvrez Fichier > Sauvegarde. La sauvegarde complète du dossier se télécharge en JSON.' },
    ],
  },
  {
    id: 'securite', titre: 'Sécurité et données',
    items: [
      { q: 'Mes données sont-elles protégées ?', r: 'Chaque utilisateur s’identifie. Le serveur vérifie les droits. Chaque action est notée dans le journal d’audit, qui ne peut pas être modifié.' },
      { q: 'Qui peut voir mon dossier ?', r: 'Seuls les comptes que vous avez ajoutés. L’accès Inspection se coupe à sa date d’expiration.' },
      { q: 'Qui accompagne le logiciel ?', r: 'Le cabinet CCGS Conseils et Expertises.' },
    ],
  },
];
