# Tests multijoueurs

Chaque joueur est un navigateur qui exécute le vrai site, branché sur les
émulateurs Firebase locaux (aucune donnée de production touchée).

    npm install
    npm run emulators          # dans un premier terminal
    npm run scenarios          # départs, coupures, accusations, XP…
    npm run partie             # une partie complète dans chaque mode
    node monkey.js classic 4 1 300   # joueurs qui tapent au hasard (mode, joueurs, graine, secondes)
