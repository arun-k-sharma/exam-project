
require("dotenv").config();

const mongoose = require("mongoose");
const helmet = require("helmet");
const express = require("express");
const session = require("express-session");
const MongoStore = require("connect-mongo").default;
const path = require("path");

const { csrfSync } = require("csrf-sync");
const expressLayouts = require("express-ejs-layouts");

const connectDB = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const examRoutes = require("./routes/examRoutes");
const pageRoutes = require("./routes/pageRoutes");

const {
    finalizeExpiredAttempts
} = require("./controllers/studentExamController");

const app = express();

// ==========================================
// ENVIRONMENT VALIDATION
// ==========================================

const requiredEnvVariables = [
    "MONGODB_URI",
    "SESSION_SECRET"
];

for (const variable of requiredEnvVariables) {
    if (!process.env[variable]) {
        console.error(`Missing environment variable: ${variable}`);
        process.exit(1);
    }
}

if (process.env.SESSION_SECRET.length < 32) {
    console.error("SESSION_SECRET must contain at least 32 characters.");
    process.exit(1);
}

// ==========================================
// GENERAL CONFIGURATION
// ==========================================

app.disable("x-powered-by");

app.use(helmet({
    contentSecurityPolicy: false
}));

if (process.env.NODE_ENV === "production") {
    // Use only when deployed behind one trusted proxy.
    app.set("trust proxy", 1);
}

// ==========================================
// BODY PARSERS
// ==========================================

app.use(express.json({
    limit: "100kb"
}));

app.use(express.urlencoded({
    extended: true,
    limit: "100kb",
    parameterLimit: 1000
}));

// ==========================================
// STATIC FILES
// ==========================================

app.use(express.static(
    path.join(__dirname, "public")
));

// ==========================================
// EJS CONFIGURATION
// ==========================================

app.set("view engine", "ejs");

app.set(
    "views",
    path.join(__dirname, "views")
);

app.use(expressLayouts);

app.set("layout", "layouts/main");


app.use((req, res, next) => {
    res.locals.currentPath = req.path;
    next();
});

// ==========================================
// SESSION CONFIGURATION
// ==========================================

app.use(
    session({
        name: "exam.sid",

        secret: process.env.SESSION_SECRET,

        resave: false,

        saveUninitialized: false,

        store: MongoStore.create({
            mongoUrl: process.env.MONGODB_URI,
            collectionName: "sessions",
            ttl: 60 * 60 * 24
        }),

        cookie: {
            httpOnly: true,

            secure: process.env.NODE_ENV === "production",

            sameSite: "lax",

            maxAge: 1000 * 60 * 60 * 24
        }
    })
);

// ==========================================
// CSRF PROTECTION
// ==========================================

const {
    csrfSynchronisedProtection
} = csrfSync({
    getTokenFromRequest: (req) => {

        // HTML form requests
        if (req.is("application/x-www-form-urlencoded")) {
            return req.body?._csrf;
        }

        // JavaScript fetch requests
        return req.get("X-CSRF-Token");
    }
});

app.use(csrfSynchronisedProtection);

// Make CSRF token available in EJS
app.use((req, res, next) => {
    res.locals.csrfToken = req.csrfToken();
    next();
});

// ==========================================
// APPLICATION ROUTES
// ==========================================

app.use("/api", dashboardRoutes);

app.use("/api/auth", authRoutes);

app.use("/", pageRoutes);

app.use("/admin/exams", examRoutes);

// ==========================================
// HOME ROUTE
// ==========================================

app.get("/", (req, res) => {
    return res.redirect("/login");
});

// ==========================================
// 404 HANDLER
// ==========================================

app.use((req, res) => {
    if (req.originalUrl.startsWith("/api/")) {
        return res.status(404).json({
            success: false,
            message: "API route not found."
        });
    }

    return res.status(404).send("Page not found.");
});

// ==========================================
// GLOBAL ERROR HANDLER
// ==========================================

app.use((error, req, res, next) => {

    console.error("Application Error:", error);

    // CSRF errors
    if (error.code === "EBADCSRFTOKEN") {
        const message =
            "Invalid or missing CSRF token. Please refresh the page and try again.";

        if (
            req.is("application/json") ||
            req.get("X-CSRF-Token")
        ) {
            return res.status(403).json({
                success: false,
                message
            });
        }

        return res.status(403).send(message);
    }

    // Request body too large
    if (error.type === "entity.too.large") {
        return res.status(413).json({
            success: false,
            message: "Request data is too large."
        });
    }

    // Invalid JSON
    if (
        error instanceof SyntaxError &&
        error.status === 400 &&
        "body" in error
    ) {
        return res.status(400).json({
            success: false,
            message: "Invalid JSON request."
        });
    }

    // Other application errors
    const statusCode =
        Number.isInteger(error.status) &&
        error.status >= 400 &&
        error.status < 500
            ? error.status
            : 500;

    const message =
        statusCode === 500
            ? "Something went wrong. Please try again."
            : "Invalid request.";

    if (
        req.is("application/json") ||
        req.get("X-CSRF-Token")
    ) {
        return res.status(statusCode).json({
            success: false,
            message
        });
    }

    return res.status(statusCode).send(message);
});

// ==========================================
// AUTOMATIC EXAM EXPIRY SCHEDULER
// ==========================================

let isFinalizing = false;

const runExpiryJob = async () => {

    // Prevent overlapping scheduler executions
    if (isFinalizing) {
        return;
    }

    isFinalizing = true;

    try {
        await finalizeExpiredAttempts();
    } catch (error) {
        console.error("Exam Expiry Job Error:", error);
    } finally {
        isFinalizing = false;
    }
};

// ==========================================
// START SERVER
// ==========================================

const startServer = async () => {

    try {

        // Connect to MongoDB first
        await connectDB();

        const PORT = process.env.PORT || 5000;

        // Run expiry check once during startup
        await runExpiryJob();

        // Run expiry check every 60 seconds
        const expiryInterval = setInterval(
            runExpiryJob,
            60 * 1000
        );

        const server = app.listen(PORT,"0.0.0.0", () => {
            console.log(`Server running on port ${PORT}`);
            console.log("MongoDB connected successfully.");
            console.log("Automatic exam expiry service started.");
        });

        // ======================================
        // GRACEFUL SHUTDOWN
        // ======================================

        let isShuttingDown = false;

        const shutdown = (signal) => {

            if (isShuttingDown) {
                return;
            }

            isShuttingDown = true;

            console.log(`${signal} received. Shutting down...`);

            clearInterval(expiryInterval);

            server.close(async (error) => {

                if (error) {
                    console.error("Server shutdown error:", error);
                    process.exitCode = 1;
                }

                try {
                    await mongoose.connection.close();
                    console.log("MongoDB connection closed.");
                } catch (dbError) {
                    console.error("Database shutdown error:", dbError);
                    process.exitCode = 1;
                }

                process.exit();
            });
        };

        process.on("SIGINT", () => shutdown("SIGINT"));

        process.on("SIGTERM", () => shutdown("SIGTERM"));

    } catch (error) {

        console.error("Server Startup Error:", error);

        process.exit(1);
    }
};

startServer();
