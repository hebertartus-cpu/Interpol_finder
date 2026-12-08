import express from 'express';
import rechercheRoute from '../api/interpol/route/interpolRoute.mjs';

const app = express();
app.use(express.json());

app.use('/', rechercheRoute);

app.use((err, req, res, next) => {
  const status = err.statusCode || 500;
  const message = err.message || 'Une erreur est survenue';
  res.status(status).json({ success: false, status, message });
});

export default app;