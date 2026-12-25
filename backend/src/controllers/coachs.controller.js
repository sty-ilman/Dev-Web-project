import { db } from '../db/index.js';
import { utilisateurs } from '../db/schema.js';
import { eq, and } from 'drizzle-orm';
import bcrypt from 'bcryptjs';

// GET /api/coachs
export async function getCoachs(req, res) {
  try {
    const list = await db
      .select({
        id: utilisateurs.id,
        nom: utilisateurs.nom,
        prenom: utilisateurs.prenom,
        email: utilisateurs.email,
        tel: utilisateurs.tel,
        birthDate: utilisateurs.birthDate,
        role: utilisateurs.role,
        createdAt: utilisateurs.createdAt,
      })
      .from(utilisateurs)
      .where(eq(utilisateurs.role, 'coach'));

    return res.status(200).json(list);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur' });
  }
}

// POST /api/coachs (gestionnaire)
export async function createCoach(req, res) {
  try {
    const { nom, prenom, email, tel, birthDate, password } = req.body;

    if (!nom || !prenom || !email || !password) {
      return res.status(400).json({ message: 'Champs obligatoires manquants' });
    }

    const existing = await db
      .select()
      .from(utilisateurs)
      .where(eq(utilisateurs.email, email));

    if (existing.length > 0) {
      return res.status(409).json({ message: 'Email déjà utilisé' });
    }

    const pwdHash = await bcrypt.hash(password, 10);

    const [created] = await db
      .insert(utilisateurs)
      .values({
        nom,
        prenom,
        email,
        tel: tel ?? null,
        birthDate: birthDate ?? null,
        pwdHash,
        role: 'coach',
      })
      .returning();

    return res.status(201).json({
      id: created.id,
      nom: created.nom,
      prenom: created.prenom,
      email: created.email,
      tel: created.tel,
      birthDate: created.birthDate,
      role: created.role,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur' });
  }
}

// PATCH /api/coachs/:id (gestionnaire)
export async function updateCoach(req, res) {
  try {
    const { id } = req.params;
    const { nom, prenom, email, tel, birthDate, password } = req.body;

    const [existing] = await db
      .select()
      .from(utilisateurs)
      .where(and(eq(utilisateurs.id, id), eq(utilisateurs.role, 'coach')));

    if (!existing) {
      return res.status(404).json({ message: 'Coach introuvable' });
    }

    const updates = {};
    if (nom !== undefined) updates.nom = nom;
    if (prenom !== undefined) updates.prenom = prenom;
    if (tel !== undefined) updates.tel = tel;
    if (birthDate !== undefined) updates.birthDate = birthDate;

    if (email !== undefined) {
      const [sameEmail] = await db
        .select()
        .from(utilisateurs)
        .where(eq(utilisateurs.email, email));
      if (sameEmail && sameEmail.id !== id) {
        return res.status(409).json({ message: 'Email déjà utilisé' });
      }
      updates.email = email;
    }

    if (password) {
      updates.pwdHash = await bcrypt.hash(password, 10);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'Aucune modification' });
    }

    const [updated] = await db
      .update(utilisateurs)
      .set(updates)
      .where(eq(utilisateurs.id, id))
      .returning();

    return res.status(200).json({
      id: updated.id,
      nom: updated.nom,
      prenom: updated.prenom,
      email: updated.email,
      tel: updated.tel,
      birthDate: updated.birthDate,
      role: updated.role,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur' });
  }
}