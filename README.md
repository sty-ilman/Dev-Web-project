# project dev-web

Le projet Web avec deux applications dans un seul dépôt.

- `backend/` : API construite avec Node.js, Express, Drizzle ORM et PostgreSQL (Neon)
- `frontend/` : pas encore commencé (framework à choisir)

## Prérequis

- [Git](https://git-scm.com/)
- [Node.js](https://nodejs.org/) v24 (nous utilisons la v24.13.0)
- La chaîne de connexion à la base de données (à demander à l'équipe, ne jamais la commiter)

## Installation

1. Cloner le dépôt :

```bash
git clone https://github.com/sty-ilman/Dev-Web-project.git
cd Dev-Web-project
```

2. Installer les dépendances du backend :

```bash
cd backend
npm install
```

3. Démarrer le serveur :

```bash
npm run dev
```

## Comment développer une fonctionnalité

Ne travaillez jamais directement sur `main` : chaque fonctionnalité a sa propre branche.

1. Partir d'un `main` à jour :
   `git switch main` puis `git pull`
2. Créer une nouvelle branche et basculer dessus :
   `git switch -c feature/ma-fonctionnalite`
3. Développer votre partie, puis l'enregistrer :
   `git add .` puis `git commit -m "Description du changement"`
4. Envoyer la branche sur GitHub :
   `git push -u origin feature/ma-fonctionnalite`
5. Ouvrir une Pull Request vers `main`.
6. Un autre membre de l'équipe la vérifie et la fusionne (merge).
7. Une fois la fusion faite, revenir sur `main` et récupérer les changements :
   `git switch main` puis `git pull`