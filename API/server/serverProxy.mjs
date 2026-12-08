'use strict'
import dotenv from 'dotenv'

dotenv.config()

const {default: app} = await import('../app/appProxy.mjs')
const serverPort = process.env.PORT || 8080

app.listen(serverPort, '0.0.0.0', () =>
  console.log(`Gateway accessible sur http://172.21.180.254:${serverPort}`)
);