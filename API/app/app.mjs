"use strict"
import express from "express";
import swaggerUi from 'swagger-ui-express'
import dotenv from 'dotenv';
import fs from 'fs';

//configuration des variables d'environnement
dotenv.config()

const app = express()
const APIPATH = process.env.API_PATH || '/api'

//chargement de la doc Swagger
//utilisation du fichier générer par swagger-autogen
let swaggerJson
try {
    swaggerJson = JSON.parse(fs.readFileSync('./swagger.json', 'utf-8'));
} catch (err) {
    console.warn("Fichier swagger.json non trouvé. Pensez à lancer 'npm run start-gendoc'.");
}

//chargement des middleware
//Pour le CORS
app.use((req,res,next)=>{
    res.setHeader("Access-Control-Allow-Origin",'*');
    res.setHeader("Access-Control-Allow-Methods",'OPTIONS, GET, POST, PUT, PATCH, DELETE');
    res.setHeader("Access-Control-Allow-Headers",'Content-Type,Authorization');
    next();
})
//pour traiter les body en json
app.use(express.json())

//route pour swagger
if (swaggerJson) {
    app.use('/doc', swaggerUi.serve, swaggerUi.setup(swaggerJson))
}

//chargement des routes
//ce fichier route.mjs redirigera vers les fichier route de chaque microservices
const {default: routes}  = await import ('../api/route.mjs')
app.use(APIPATH,routes)

//message par defaut
app.use((error,req,res,next)=>{
    console.error("Erreur détecté :", error.message)
    const status = error.statusCode || 500
    const message = error.message || "Une erreur est survenue"
    res.status(status).json({
        success: false,
        message:message
    })
})

export default app;