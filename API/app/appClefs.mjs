import express from 'express';
import clefsRoute from '../api/clefs/route/clefsRoute.mjs';

const app = express();
app.use(express.json());

// Routes de gestion des clés (ex: POST /creer)
app.use('/', clefsRoute);

app.use((err, req, res, next) => {
  const status = err.statusCode || 500;
  const message = err.message || 'Une erreur est survenue';
  res.status(status).json({ success: false, status, message });
});

export default app;