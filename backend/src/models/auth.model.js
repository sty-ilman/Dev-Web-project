import { eq } from 'drizzle-orm';
import { db } from '../db/index.js'; // adapte le chemin si besoin
import { utilisateurs } from '../db/schema.js';
import { Roles } from '../configs/configs.js';

const findByEmail = async (email) => {
    const user = await db.select().from(utilisateurs).where(eq(utilisateurs.email, email));
    
    if (user.length > 0)
        return user
    
    return null
}

const findById = async (id) => {
    const [user] = await db.select().from(utilisateurs).where(eq(utilisateurs.id, id));
    
    if (user.length > 0)
        return user
    
    return null
}

const update = async (updates, id) => {
    const [updated] = await db
      .update(utilisateurs)
      .set(updates)
      .where(eq(utilisateurs.id, id))
      .returning();

    return updated
}

const create = async (userInfos) => {
    await db
        .insert(utilisateurs)
        .values(userInfos)
}

const setRefreshToken = async (id, refreshToken) => {
    try {
        const { rowCount } = await db
            .update(utilisateurs)
            .set({ token: refreshToken })
            .where(eq(utilisateurs.id, id));

        return rowCount > 0;
    } catch (error) {
        throw new Error(`Auth model, setRefreshToken: ${error.message}`, { cause: error });
    }
};


const userModel = {
    findByEmail,
    create,
    setRefreshToken,
    findById,
    update
}
export default userModel