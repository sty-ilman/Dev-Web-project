import { db } from '../db/index.js'; // adapte le chemin
import { disciplines, formulesDisciplines } from '../db/schema.js';
import { eq } from 'drizzle-orm';

// GET /api/disciplines
export async function getDisciplines(req, res) {
  try {
    const list = await db.select().from(disciplines);
    return res.status(200).json(list);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur' });
  }
}

// POST /api/disciplines (gestionnaire)
export async function createDiscipline(req, res) {
  try {
    const { nom } = req.body;
    if (!nom) return res.status(400).json({ message: 'nom requis' });

    const existing = await db
      .select()
      .from(disciplines)
      .where(eq(disciplines.nom, nom));

    if (existing.length > 0) {
      return res.status(409).json({ message: 'Discipline déjà existante' });
    }

    const [created] = await db
      .insert(disciplines)
      .values({ nom })
      .returning();

    return res.status(201).json(created);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur' });
  }
}

// PATCH /api/disciplines/:id (gestionnaire)
export async function updateDiscipline(req, res) {
  try {
    const id = Number(req.params.id);
    const { nom } = req.body;
    if (!nom) return res.status(400).json({ message: 'nom requis' });

    const existing = await db
      .select()
      .from(disciplines)
      .where(eq(disciplines.id, id));

    if (existing.length === 0) {
      return res.status(404).json({ message: 'Discipline introuvable' });
    }

    const sameName = await db
      .select()
      .from(disciplines)
      .where(eq(disciplines.nom, nom));

    if (sameName.length > 0 && sameName[0].id !== id) {
      return res.status(409).json({ message: 'Nom déjà utilisé' });
    }

    const [updated] = await db
      .update(disciplines)
      .set({ nom }) // updatedAt est géré par $onUpdate
      .where(eq(disciplines.id, id))
      .returning();

    return res.status(200).json(updated);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur' });
  }
}

// DELETE /api/disciplines/:id (gestionnaire)
export async function deleteDiscipline(req, res) {
  try {
    const id = Number(req.params.id);

    // 409 si encore proposée dans une formule
    const linked = await db
      .select()
      .from(formulesDisciplines)
      .where(eq(formulesDisciplines.disciplineId, id));

    if (linked.length > 0) {
      return res.status(409).json({
        message: 'Discipline encore proposée dans une formule',
      });
    }

    const deleted = await db
      .delete(disciplines)
      .where(eq(disciplines.id, id))
      .returning();

    if (deleted.length === 0) {
      return res.status(404).json({ message: 'Discipline introuvable' });
    }

    return res.status(200).json({ message: 'Discipline supprimée' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur' });
  }
}