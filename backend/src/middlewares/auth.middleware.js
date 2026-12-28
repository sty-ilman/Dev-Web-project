import authService from "../services/auth.service.js"

export const verifyJWT = async (req, res, next) => {
    try {
        const accessToken = req.cookies.access;
        if (!accessToken)
            return res.sendStatus(401)
    
        let isValid = await authService.isRefreshTokenValid(req)
        if (!isValid)
            return res.redirect(303, "/login")
    

        let result = authService.decodeToken(accessToken, process.env.ACCESS_TOKEN_SECRET)
        if (!result.isValid) {
            let accessToken = authService.createAccessToken(result.decoded.userInfos)
            authService.setTokenCookies(res, null, accessToken)
        }
        req.userInfos = result.decoded.userInfos
    
        next()
    } catch (err) {
        console.log(err)
        res.sendStatus(500)
    }

}

export const roleCheck = (...roles) => {
    return (req, res, next) => {
        if (!req.userInfos) {
            return res.status(401).json({ message: 'Non authentifié' });
        }
        if (!roles.includes(req.userInfos.role)) {
            return res.status(403).json({ message: 'Accès refusé' });
        }
        next();
    };
}