// load .env early
import 'dotenv/config';
import express from "express";
import bodyParser from "body-parser";
import cors from "cors";
import fs from 'fs';
import yaml from 'js-yaml';
import swaggerUi from 'swagger-ui-express';
import { connectMongoDB, disconnectMongoDB } from './services/mongoClient.js';
import userRouter from "./routes/userRoutes.js";
import authRouter from "./routes/authRoutes.js";
import tripRouter from "./routes/tripRoutes.js";
import photoRoutes from "./routes/photoRoutes.js";
import cotraveller from "./routes/cotravellerRoutes.js";
import contactus from "./routes/contactusRoutes.js";

const app = express();

connectMongoDB().catch(err => {
    console.error('Failed to connect to MongoDB:', err);
    process.exit(1);
});


//to read incoming data (req)
app.use(bodyParser.json())

//to support cors
// More specific CORS configuration
app.use(cors({
    origin: process.env.CORS_ORIGIN || '*', // Specify allowed origins
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
    maxAge: 86400 // Cache preflight for 24 hours
}));

// Handle preflight requests globally
// app.options('*', cors());

//routes
app.get("/", async (req, res) => {
    //res.json({"msg":"ok"})
    return res.status(200).json()
})

app.use('/auth', authRouter);
app.use('/Login', authRouter); // Google OAuth callback route
app.use('/user', userRouter);
app.use('/trip', tripRouter);
app.use('/photo', photoRoutes);
app.use('/cotraveller', cotraveller);
app.use("/contactus", contactus);

// Serve API docs (Swagger UI)
try {
    const openapiYaml = fs.readFileSync(new URL('./docs/openapi.yaml', import.meta.url), 'utf8');
    const openapiSpec = yaml.load(openapiYaml);
    app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapiSpec));
    console.log('Mounted Swagger UI at /docs');
} catch (err) {
    console.warn('Could not load docs/openapi.yaml for Swagger UI:', err && err.message);
}

// safe presence check for important env vars (does not print secrets)
console.log('ENV CHECK: SMTP_URL present?', !!process.env.SMTP_URL, '  REDIS_URL present?', !!process.env.REDIS_URL, '  SUPABASE_URL present?', !!process.env.SUPABASE_URL);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 Server is running on port ${PORT}`);
});

// Graceful Shutdown
const shutdown = async () => {
    console.log('🛑 SIGTERM/SIGINT received. Shutting down gracefully...');
    server.close(() => {
        console.log('🔌 HTTP server closed.');
    });
    await disconnectMongoDB();
    process.exit(0);
};


// process.on('SIGTERM', shutdown);
// process.on('SIGINT', shutdown);