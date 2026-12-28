import express from 'express';
import cors from 'cors';
import apiRoutes from './routes/api.js';
import cookieParser from "cookie-parser"

const app = express();

app.use(cors());
app.use(express.urlencoded({extended: false}))
app.use(express.json());
app.use(cookieParser())


app.use('/api', apiRoutes);

app.get('/health', (req, res) => {
  res.json({ message: 'API OK' });
});


app.use((req, res) => {
  res.status(404).json({ message: 'Route introuvable' });
});

export default app;