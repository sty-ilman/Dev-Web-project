import { db } from '../db/index.js';
import { salles, seances } from '../db/schema.js';
import { eq, and } from 'drizzle-orm';

// GET /api/salles
export async function getSalles(req, res) {
  try {
    const list = await db.select().from(salles);
    return res.status(200).json(list);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur' });
  }
}

// POST /api/salles (gestionnaire)
export async function createSalle(req, res) {
  try {
    const { nom, capacite } = req.body;
    if (!nom || capacite === undefined || capacite === null) {
      return res.status(400).json({ message: 'nom et capacite requis' });
    }
    if (!Number.isInteger(capacite) || capacite <= 0) {
      return res.status(400).json({ message: 'capacite doit être un entier > 0' });
    }

    const existing = await db
      .select()
      .from(salles)
      .where(eq(salles.nom, nom));

    if (existing.length > 0) {
      return res.status(409).json({ message: 'Salle déjà existante' });
    }

    const [created] = await db
      .insert(salles)
      .values({ nom, capacite })
      .returning();

    return res.status(201).json(created);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur' });
  }
}

// PATCH /api/salles/:id (gestionnaire)
export async function updateSalle(req, res) {
  try {
    const id = Number(req.params.id);
    const { nom, capacite } = req.body;

    const existing = await db
      .select()
      .from(salles)
      .where(eq(salles.id, id));

    if (existing.length === 0) {
      return res.status(404).json({ message: 'Salle introuvable' });
    }

    const updates = {};
    if (nom !== undefined) updates.nom = nom;
    if (capacite !== undefined) {
      if (!Number.isInteger(capacite) || capacite <= 0) {
        return res.status(400).json({ message: 'capacite doit être un entier > 0' });
      }
      updates.capacite = capacite;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'Aucune modification' });
    }

    if (nom !== undefined) {
      const sameName = await db
        .select()
        .from(salles)
        .where(eq(salles.nom, nom));
      if (sameName.length > 0 && sameName[0].id !== id) {
        return res.status(409).json({ message: 'Nom déjà utilisé' });
      }
    }

    const [updated] = await db
      .update(salles)
      .set(updates)
      .where(eq(salles.id, id))
      .returning();

    return res.status(200).json(updated);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur' });
  }
}

// DELETE /api/salles/:id (gestionnaire)
export async function deleteSalle(req, res) {
  try {
    const id = Number(req.params.id);

    // 409 si la salle est utilisée par une séance programmée
    const used = await db
      .select()
      .from(seances)
      .where(and(eq(seances.salleId, id), eq(seances.statut, 'programmee')));

    if (used.length > 0) {
      return res.status(409).json({
        message: 'Salle utilisée par une séance programmée',
      });
    }

    const deleted = await db
      .delete(salles)
      .where(eq(salles.id, id))
      .returning();

    if (deleted.length === 0) {
      return res.status(404).json({ message: 'Salle introuvable' });
    }

    return res.status(200).json({ message: 'Salle supprimée' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur' });
  }
}