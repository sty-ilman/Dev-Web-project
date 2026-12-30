import userModel from "../models/auth.model.js"
import { jwtCookiesOptions } from "../configs/configs.js"
import bcrypt from 'bcryptjs';
import { Roles } from "../configs/configs.js";
import jwt from "jsonwebtoken";

const login = async (email, password) => {
        const [userData] =  await userModel.findByEmail(email)
        if (!userData) {
            return {success: false}
        }

        const ok = await bcrypt.compare(password, userData.pwdHash);
        if (!ok) {
           return {success: false}
        }


    let userInfos = {
        "userName": `${userData.prenom} ${userData.nom}`,
        "id": userData.id,
        "role": userData.role
    }

    return {success: true, tokens: createTokens(userInfos)}
}

const signup = async (nom, prenom, email, tel, birthDate, password) => {
    const user = await userModel.findByEmail(email)
    if (user !== null) {
        return false
    }

    const pwdHash = await bcrypt.hash(password, 10);

    const userInfos = {
        nom,
        prenom,
        email,
        tel: tel ?? null,
        birthDate: birthDate ?? null,
        pwdHash,
        role: Roles.adherent,
    }
    await userModel.create(userInfos)

    return true
}

const logout = async (res, id) => {
    let isTokenSet = await userModel.setRefreshToken(id, null)
    if (!isTokenSet)
        return false
    res.clearCookie(
        "refresh",
        jwtCookiesOptions
    )
    res.clearCookie(
        "access",
        jwtCookiesOptions
    )
}

const getProfile = async (id) => {
    const user = await userModel.findById(id);
    const userPofile = {
        id: user.id,
        nom: user.nom,
        prenom: user.prenom,
        email: user.email,
        tel: user.tel,
        birthDate: user.birthDate,
        role: user.role,
        bloqueJusquAu: user.bloqueJusquAu,
    }

    return userPofile
}

const updateProfile = async (updates, id) => {
    const updated = await userModel.update(updates, id)
    const userProfile = {
        id: updated.id,
        nom: updated.nom,
        prenom: updated.prenom,
        email: updated.email,
        tel: updated.tel,
        birthDate: updated.birthDate,
        role: updated.role,
    }

    return userProfile
}


// -------------------------------------------------------------------------

const createAccessToken = (userInfos) => {
    let accessToken = jwt.sign(
        {"userInfos": userInfos},
        process.env.ACCESS_TOKEN_SECRET,
        {expiresIn: "1h"}
    )
    return accessToken
}

const createRefreshToken = (userInfos) => {
    let refreshToken = jwt.sign(
        {"userInfos": userInfos},
        process.env.REFRESH_TOKEN_SECRET,
        {expiresIn: "7d"}
    )
    return refreshToken
}

const createTokens = (userInfos) => {
    let accessToken = createAccessToken(userInfos)
    let refreshToken = createRefreshToken(userInfos)

    return {refreshToken, accessToken}
} 

const decodeToken = (token, secretKey) => {
    try {
        const decoded = jwt.verify(token, secretKey);
        return { isValid: true, expired: false, decoded };
    } catch (err) {
        return { isValid: false, expired: err.name === "TokenExpiredError", decoded: null };
    }
};

const verifyToken = (token, secretKey) => {
    return new Promise((resolve, reject) => {
        jwt.verify(
            token,
            secretKey,
            (err, decoded) => {
                if (err)
                    return resolve(false)
                
                return resolve(true)
            }
        )
    })
}

const setTokenCookies = (res, refreshToken=null, accessToken=null) => {
    if (refreshToken !== null) {
        res.cookie(
            "refresh", refreshToken,
            {
                ...jwtCookiesOptions,
                maxAge: 7 * 24 * 60 * 60 * 1000
            }
        )
    }

    if (accessToken !== null) {
        res.cookie(
            "access", accessToken,
            {
                ...jwtCookiesOptions,
                maxAge: 15 * 60 * 1000
            }
        )
    }
}

const isRefreshTokenValid = async (req) => {
    let cookies = req.cookies
    if (!cookies?.refresh)
        return false

    let refreshToken = cookies.refresh

    let isValid = await verifyToken(refreshToken, process.env.REFRESH_TOKEN_SECRET)
    if (!isValid)
        return false
 
    return true
}

export default {
    createAccessToken,
    createRefreshToken,
    createTokens,
    decodeToken,
    verifyToken,
    isRefreshTokenValid,
    setTokenCookies,
    signup,
    login,
    logout,
    getProfile,
    updateProfile
}