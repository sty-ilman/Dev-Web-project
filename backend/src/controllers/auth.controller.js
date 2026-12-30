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

        authService.setTokenCookies(res, result.tokens.refreshToken, result.tokens.accessToken)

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

export const logout = async (req, res) => {
    let id = req.userInfos.id;

    if (id === null || id === undefined)
        return res.sendStatus(400)

    try {
        await authService.logout(res, id)
        return res.sendStatus(204)

    } catch (err) {
        console.log(err)
        return res.sendStatus(500)
    }
}

export const getProfile = async (req, res) => {
    try {
        const user = await authService.getProfile(req.userInfos.id);
        if (user === null) {
            return res.status(404).json({ message: 'Utilisateur introuvable' });
        }

        return res.status(200).json(user);
    } catch (err) {
        return res.status(500).json({ message: 'Erreur serveur' });
    }
}

export const updateProfile = async (req, res) => {
    try {
        const { nom, prenom, email, tel, birthDate, password } = req.body;
        const updates = {};

        if (nom !== undefined) updates.nom = nom;
        if (prenom !== undefined) updates.prenom = prenom;
        if (tel !== undefined) updates.tel = tel;
        if (birthDate !== undefined) updates.birthDate = birthDate;

        if (email !== undefined) {
            const user = await authService.getProfile();
            if (user && user.id !== req.userInfos.id) {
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

        const user = await authService.updateProfile(updates, req.userInfos.id)

        return res.status(200).json(user);
    } catch (err) {
        return res.status(500).json({ message: 'Erreur serveur' });
    }
}