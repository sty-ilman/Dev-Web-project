import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.js'; // adapte le chemin si besoin
import { utilisateurs } from '../db/schema.js';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret';
const ACCESS_EXPIRES = '15m';
const REFRESH_EXPIRES = '7d';

function signAccess(user) {
  return jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: ACCESS_EXPIRES });
}

function signRefresh(user) {
  return jwt.sign({ id: user.id, role: user.role }, JWT_REFRESH_SECRET, { expiresIn: REFRESH_EXPIRES });
}

// POST /api/auth/signup
export async function signup(req, res) {
  try {
    const { nom, prenom, email, tel, birthDate, password } = req.body;

    if (!nom || !prenom || !email || !password) {
      return res.status(400).json({ message: 'Champs obligatoires manquants' });
    }

    const existing = await db.select().from(utilisateurs).where(eq(utilisateurs.email, email));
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
        role: 'adherent',
      })
      .returning();

    return res.status(201).json({
      message: 'Compte créé',
      user: {
        id: created.id,
        nom: created.nom,
        prenom: created.prenom,
        email: created.email,
        role: created.role,
      },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur' });
  }
}

// POST /api/auth/login
export async function login(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email et mot de passe requis' });
    }

    const [user] = await db.select().from(utilisateurs).where(eq(utilisateurs.email, email));
    if (!user) {
      return res.status(401).json({ message: 'Identifiants invalides' });
    }

    const ok = await bcrypt.compare(password, user.pwdHash);
    if (!ok) {
      return res.status(401).json({ message: 'Identifiants invalides' });
    }

    const token = signAccess(user);
    const refreshToken = signRefresh(user);

    return res.status(200).json({ token, refreshToken });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur' });
  }
}

// POST /api/auth/refresh
export async function refresh(req, res) {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ message: 'Refresh token requis' });
    }

    let payload;
    try {
      payload = jwt.verify(refreshToken, JWT_REFRESH_SECRET);
    } catch {
      return res.status(401).json({ message: 'Refresh token invalide' });
    }

    const [user] = await db.select().from(utilisateurs).where(eq(utilisateurs.id, payload.id));
    if (!user) {
      return res.status(401).json({ message: 'Utilisateur introuvable' });
    }

    const token = signAccess(user);
    return res.status(200).json({ token });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur' });
  }
}

// POST /api/auth/logout
export async function logout(req, res) {
  return res.status(200).json({ message: 'Déconnecté' });
}

// GET /api/auth/moi
export async function moi(req, res) {
  try {
    const [user] = await db.select().from(utilisateurs).where(eq(utilisateurs.id, req.user.id));
    if (!user) {
      return res.status(404).json({ message: 'Utilisateur introuvable' });
    }

    return res.status(200).json({
      id: user.id,
      nom: user.nom,
      prenom: user.prenom,
      email: user.email,
      tel: user.tel,
      birthDate: user.birthDate,
      role: user.role,
      bloqueJusquAu: user.bloqueJusquAu,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur' });
  }
}

// PATCH /api/auth/moi
export async function patchMoi(req, res) {
  try {
    const { nom, prenom, email, tel, birthDate, password } = req.body;
    const updates = {};

    if (nom !== undefined) updates.nom = nom;
    if (prenom !== undefined) updates.prenom = prenom;
    if (tel !== undefined) updates.tel = tel;
    if (birthDate !== undefined) updates.birthDate = birthDate;

    if (email !== undefined) {
      const [existing] = await db.select().from(utilisateurs).where(eq(utilisateurs.email, email));
      if (existing && existing.id !== req.user.id) {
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
      .where(eq(utilisateurs.id, req.user.id))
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