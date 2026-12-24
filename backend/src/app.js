import express from 'express';
import cors from 'cors';
import apiRoutes from './routes/api.js';

const app = express();

app.use(cors());
app.use(express.json());

// Toutes les routes sous /api
app.use('/api', apiRoutes);

// Route de santé pour vérifier que le serveur répond
app.get('/', (req, res) => {
  res.json({ message: 'API OK' });
});

// Gestion des routes inconnues
app.use((req, res) => {
  res.status(404).json({ message: 'Route introuvable' });
});

export default app;