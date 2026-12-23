// Quitter une partie en cours, proprement.
// Le serveur garde en réserve « passer online à false » pour le jour où le
// téléphone se déconnecte. Sans l'annuler avant de partir, cet ordre recréait
// le joueur qu'on venait de supprimer : un fantôme sans nom restait à table.
import { db } from '/js/firebase-config.js';
import { ref, remove, onDisconnect } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js';

export async function forgetPresence(gameId, playerId) {
  try { await onDisconnect(ref(db, `games/${gameId}/players/${playerId}/online`)).cancel(); } catch (e) {}
}

export async function leaveGame(gameId, playerId) {
  await forgetPresence(gameId, playerId);
  await remove(ref(db, `games/${gameId}/players/${playerId}`));
}
