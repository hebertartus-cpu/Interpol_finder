import express from 'express';
import swaggerUi from 'swagger-ui-express'
import proxy from 'express-http-proxy';
import { createRequire } from 'module';

const require = createRequire(import.meta.url)
const swaggerJson = require('../swagger.json')

const app = express()
app.use(express.json())

// detail de chaque port
app.use('/api/trouve', proxy('http://localhost:8081', {
  // proxyReqPathResolver: (req) => '/api/trouve' + req.url
  proxyReqPathResolver: (req) => {
    const path = req.url;
    console.log('[proxy] Redirection vers :', path);
    return path;
  },
  proxyReqBodyDecorator: (bodyContent) => bodyContent,
}));

app.use('/api/signalement', proxy('http://localhost:8082', {
  proxyReqPathResolver: (req) => req.url
}));

app.use('/api/clefs', proxy('http://localhost:8083', {
  proxyReqPathResolver: (req) => req.url
}));

// Swagger
app.use('/doc', swaggerUi.serve, swaggerUi.setup(swaggerJson))

// pour tester
app.get('/ping', (req, res) => res.send("Proxy OK"));

// Middleware d'erreur global (si un microservice est éteint)
app.use((err, req, res, next) => {
    res.status(502).json({ 
        success: false, 
        message: "Le microservice de destination est indisponible." 
    });
});

export default app; 