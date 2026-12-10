import cors from 'cors';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import swaggerJsdoc from 'swagger-jsdoc';
import { authenticateToken } from './middleware/authMiddleware';
import { login, refresh } from './controllers/authController';
import { clearConversationForMe, deleteConversation, getConversation, getMessages, sendMessage, startConversation } from "./controllers/chatController";
import multer from "multer";
import { createPost, deletePost, getFeed, getUserPosts, updatePost } from "./controllers/feedController";
import { addComment, getCommentsByPost, toggleLike } from "./controllers/interactionController";
import { getProfile, getUserByUserName, searchUsers, updateProfile, toggleFollow, getFollowers, getFollowing, updateSettings } from "./controllers/userController";
import { createStory, getStoriesFeed, viewStory, getStoryViewers, deleteStory } from './controllers/storyController';
import { authSchemas } from "./schemas/auth.schema";
import { userSchemas } from "./schemas/user.schema";
import { chatSchemas } from "./schemas/chat.schema";
import { feedSchemas } from "./schemas/feed.schema";
import { interactionSchemas } from "./schemas/interaction.schema";
import { storySchemas } from './schemas/story.schema';
import path from "path";
import fs from 'fs';
import cookieParser from "cookie-parser";
import http from 'http';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { handleSockets } from './sockets/socketHandler';
import { subscribePush, unsubscribePush } from "./controllers/notificationController";
import { assertAuthConfig, getJwtSecret } from './config/auth';
import { startStoryCleanup } from "./helper/storyCleanup";

assertAuthConfig();

const corsOptions = {
    origin: [
        "http://localhost:4173",
        'http://localhost:3000', // Local development
        process.env.FRONTEND_URL as string // Production Vercel URL
    ].filter(Boolean),
    credentials: true, // Useful if you ever switch to cookies for Auth
};

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: ["http://localhost:4173", "http://localhost:3000", process.env.FRONTEND_URL as string],
        methods: ["GET", "POST"],
        credentials: true
    }
});

app.use(cookieParser());
// --- CONFIGURACIÓN DE ARCHIVOS ESTÁTICOS PARA DESARROLLO ---
const useLocalStorage = process.env.USE_LOCAL_STORAGE === 'true';

if (useLocalStorage) {
    const uploadsPath = path.join(__dirname, '../uploads');

    // Crear la carpeta si no existe para evitar errores de Express
    if (!fs.existsSync(uploadsPath)) {
        fs.mkdirSync(uploadsPath);
    }

    // Servir la carpeta 'uploads' en la ruta /uploads
    app.use('/uploads', express.static(uploadsPath));
    console.log(`[Storage] 📂 Serving local files from: ${uploadsPath}`);
} else {
    console.log(`[Storage] ☁️ Using Cloud Storage (Supabase/External)`);
}

app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ limit: '100mb', extended: true }));

// --- MULTER CONFIGURATION START ---
// Aumentamos el límite de Multer a 100MB para videos
const storage = multer.memoryStorage();
const upload = multer({
    storage: storage,
    limits: { fileSize: 100 * 1024 * 1024 } // 100 MB
});
// --- MULTER CONFIGURATION END ---

app.use(cors(corsOptions));

// 1. Swagger Definition
const swaggerOptions = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Chelinstagram API',
            version: '1.0.0',
            description: 'Private API for Abraham and Graciela',
        },
        servers: [
            {
                url: 'http://localhost:3001',
            },
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                },
            },
            schemas: {
                ...userSchemas,
                ...authSchemas,
                ...chatSchemas,
                ...feedSchemas,
                ...interactionSchemas,
                ...storySchemas
            }
        },
    },
    // Path to the API docs (where your JSDoc comments are)
    apis: ['./src/controllers/*.ts'],
};

// No registramos el body: puede contener contraseñas, tokens o suscripciones push.
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
});

const swaggerSpec = swaggerJsdoc(swaggerOptions);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get('/api-docs-json', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
});

// 3. MIDDLEWARE DE AUTENTICACIÓN (El guardia del WebSocket)
io.use((socket, next) => {
    // Extraemos el token que el frontend envió en la propiedad "auth"
    const token = socket.handshake.auth.token;

    if (!token) {
        return next(new Error("Acceso denegado: No hay token"));
    }

    try {
        // Verificamos el JWT usando tu secreto
        const decoded = jwt.verify(token, getJwtSecret());

        // Guardamos los datos del usuario dentro del socket para saber quién es
        socket.data.user = decoded;
        next(); // Lo dejamos pasar
    } catch (error) {
        return next(new Error("Acceso denegado: Token inválido o expirado"));
    }
});

// -------------------- API ROUTES -----------------------------------
handleSockets(io);
// Health check (Render y el workflow de deploy lo consultan tras cada despliegue)
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        version: process.env.npm_package_version ?? 'unknown',
        commit: process.env.RENDER_GIT_COMMIT ?? null // Render lo define en cada deploy
    });
});

// Auth Route
app.post('/api/auth/login', login);
app.post('/api/auth/refresh', refresh);

// Chat Routes
app.get('/api/chat/conversations/:conversationId', authenticateToken, getMessages);
app.get('/api/chat/conversations', authenticateToken, getConversation);
app.post('/api/chat/messages', authenticateToken, sendMessage);
app.post('/api/chat/start', authenticateToken, startConversation);
app.delete('/api/chat/conversations/:conversationId', authenticateToken, deleteConversation);
app.post('/api/chat/conversations/:conversationId/clear', authenticateToken, clearConversationForMe);

// Post Routes
app.post('/api/posts', authenticateToken, upload.single('media'), createPost);
app.get('/api/posts', authenticateToken, getFeed);
app.patch('/api/posts/:postId', authenticateToken, updatePost);
app.delete('/api/posts/:postId', authenticateToken, deletePost);
app.get('/api/posts/user/:username', authenticateToken, getUserPosts);

// Protected Interaction Routes
app.post('/api/interactions/like', authenticateToken, toggleLike);
app.post('/api/interactions/comment', authenticateToken, addComment);
app.get('/api/interactions/comments/:postId', authenticateToken, getCommentsByPost);

// Profile Routes
app.get('/api/users/profile', authenticateToken, getProfile);
app.patch('/api/users/profile', authenticateToken, upload.single('avatar'), updateProfile);
app.patch('/api/users/settings', authenticateToken, updateSettings);
app.post('/api/users/follow', authenticateToken, toggleFollow);

// User Search Route
app.get('/api/users/search', authenticateToken, searchUsers);
app.get('/api/users/:username', authenticateToken, getUserByUserName);
app.get('/api/users/:username/followers', authenticateToken, getFollowers);
app.get('/api/users/:username/following', authenticateToken, getFollowing);

// Notification Routes
app.post("/api/notifications/subscribe", authenticateToken, subscribePush);
app.delete("/api/notifications/unsubscribe", authenticateToken, unsubscribePush);

// Story Routes
app.post('/api/stories', authenticateToken, upload.single('media'), createStory);
app.get('/api/stories', authenticateToken, getStoriesFeed);
app.post('/api/stories/:storyId/view', authenticateToken, viewStory);
app.get('/api/stories/:storyId/viewers', authenticateToken, getStoryViewers);
app.delete('/api/stories/:storyId', authenticateToken, deleteStory);

// 4. ESCUCHAR CONEXIONES
io.on('connection', (socket) => {
    // Si llegó aquí, el token es válido
    const user = socket.data.user;
    console.log(`🟢 Usuario conectado: ${user.username} (Socket ID: ${socket.id})`);

    // Cuando el usuario cierre la app
    socket.on('disconnect', () => {
        console.log(`🔴 Usuario desconectado: ${user.username}`);
    });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
    console.log(`🚀 API: http://localhost:${PORT}`);
    console.log(`📖 Docs: http://localhost:${PORT}/api-docs`);
    console.log(`🔧 Mode: ${process.env.NODE_ENV || 'development'}`);
    startStoryCleanup();
});