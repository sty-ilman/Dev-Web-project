import authService from '../services/auth.service.js';
import { db } from '../db/index.js';



export const signup = async (req, res) => {
    try {
        const { nom, prenom, email, tel, birthDate, password } = req.body;

        if (!nom || !prenom || !email || !password) {
            return res.status(400).json({ message: 'Champs obligatoires manquants' });
        }

        const success = await authService.signup(nom, prenom, email, tel, birthDate, password);
        if (!success){
            return res.status(409).json({ message: 'Email déjà utilisé' })
        }

        return res.status(201).json({
            message: 'Compte créé',
        });

    } catch (err) {
        return res.status(500).json({ message: 'Erreur serveur' });
    }
}

export const login = async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ message: 'Email et mot de passe requis' });
        }


        let result = await authService.login(email, password);
        if (!result.success){
            return res.status(401).json({ message: 'Identifiants invalides' });
        }

        console.log("here")
        authService.setTokenCookies(res, result.tokens.refreshToken, result.tokens.accessToken)
        console.log("there")

        return res.sendStatus(200);

    } catch (err) {
        return res.status(500).json({ message: 'Erreur serveur' });
    }
}

export const refresh = async (req, res) => {
    try {
        const accessTokenCookie = req.cookies.access
        if (!accessTokenCookie)
            return res.sendStatus(400)

        let isValid = await authService.isRefreshTokenValid(req)
        if (!isValid)
            return res.sendStatus(401)

        let result = await authService.decodeToken(accessTokenCookie, process.env.ACCESS_TOKEN_SECRET)
        if (result.decoded === null)
            return res.sendStatus(401)


        let accessToken = authService.createAccessToken(result.decoded.userInfos)
        authService.setTokenCookies(res, null, accessToken)

        return res.sendStatus(200)
    } catch (err) {
        console.log(err)
        return res.sendStatus(500)
    }
}

export async function logout(req, res) {
    let id = req.body.id

    if (id === null || id === undefined)
        return sendStatus(400)

    try {
        authService.logout(id)
        return res.sendStatus(204)

    } catch (error) {
        return res.status(500)
    }
}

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