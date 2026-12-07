import cors from "cors";

const allowedOrigins = [
    "https://elevonifarms.vercel.app",
    "https://elevonifarms-git-main-elevoni.vercel.app",
    "https://elevoni-admin.vercel.app",
    "https://elevoni-vendors.vercel.app",
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:5175",
    "http://localhost:5176",
    "http://localhost:5177",
    "http://localhost:5000",
    "https://elevonifarms-3j01tqzop-elevoni.vercel.app",
    "https://elevonifarms-hw4ay5yvw-elevoni.vercel.app",
    "https://elevonifarms-enbwgtxb6-elevoni.vercel.app",
    "https://elevonifarms-n6e7yln4p-elevoni.vercel.app",
    "https://elevonifarms-ef4kp9lqr-elevoni.vercel.app",
    "https://localhost",
    "https://elevonifarms-1jtaw8fbc-elevoni.vercel.app",
    "https://elevonifarms-9u8c4flp9-elevoni.vercel.app",
    "https://elevonifarms-456btr99d-elevoni.vercel.app",
    ...(process.env.FRONTEND_URL ?
        process.env.FRONTEND_URL.split(",").map((origin) => origin.trim()).filter(Boolean) : []),
    ...(process.env.ADMIN_URL ?
        process.env.ADMIN_URL.split(",").map((origin) => origin.trim()).filter(Boolean) : []),
    ...(process.env.VENDOR_PORTAL_URL ?
        process.env.VENDOR_PORTAL_URL.split(",").map((origin) => origin.trim()).filter(Boolean) : [])
];

const corsOptions = {
    origin: function(origin, callback) {
        if (!origin) {
            return callback(null, true);
        }

        if (allowedOrigins.indexOf(origin) !== -1) {
            return callback(null, true);
        }

        console.error("CORS blocked origin:", origin);
        return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "token", "X-Elevoni-Visitor-ID", "Idempotency-Key"],
    exposedHeaders: ["X-Request-ID", "X-Elevoni-Voice", "X-Elevoni-Voice-Provider", "X-Elevoni-Voice-Note"]
};

const apiCors = cors(corsOptions);

const apiCorsGate = (req, res, next) => {
    const isGoogleRedirectPost =
        req.method === "POST" &&
        req.path === "/api/user/google" &&
        req.is("application/x-www-form-urlencoded");

    if (isGoogleRedirectPost) {
        return next();
    }

    apiCors(req, res, (err) => {
        if (err) {
            return res.status(403).json({
                success: false,
                message: "Origin not allowed by CORS"
            });
        }

        // Explicitly finish successful browser preflight requests.
        if (req.method === "OPTIONS") {
            return res.status(204).end();
        }

        return next();
    });
};

export default apiCorsGate;