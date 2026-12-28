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

const logout = async (id) => {
    let isTokenSet = await userModel.setRefreshToken(id, null)
    if (!isTokenSet)
        return false
    res.clearCookie(
        "refresh",
        jwtCookiesOptions
    )
}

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
    return new Promise((resolve, reject) => {
        jwt.verify(
            token,
            secretKey,
            (err, decoded) => {
                if (err)
                    return resolve({"isValid": false, "decoded": jwt.decode(token)})
                
                return resolve({"isValid": true, "decoded": decoded})
            }
        )
    })
}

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
    logout
}