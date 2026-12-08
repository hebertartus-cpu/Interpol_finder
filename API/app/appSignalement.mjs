import express from 'express';
import signalementRoute from '../api/signalement/route/signalementRoute.mjs';

const app = express();
app.use(express.json());

// Routes de signalement (ex: POST /ajouter/:id)
app.use('/', signalementRoute);

app.use((err, req, res, next) => {
	const status = err.statusCode || 500;
	const message = err.message || 'Une erreur est survenue';
	res.status(status).json({ success: false, status, message });
});

export default app;