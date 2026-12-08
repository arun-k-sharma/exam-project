
const User = require("../models/User");

// Check login and student account status
const isAuthenticated = async (req, res, next) => {
    try {
        if (!req.session.user) {
            return res.status(401).json({
                success: false,
                message: "Please login first."
            });
        }

        if (req.session.user.role === "student") {
            const user = await User.findById(req.session.user.id)
                .select("isActive");

            if (!user || user.isActive === false) {
                return req.session.destroy((error) => {
                    if (error) {
                        console.error("Session Destroy Error:", error);
                    }

                    return res.status(403).json({
                        success: false,
                        message: "Your account is deactivated. Please contact the administrator."
                    });
                });
            }
        }

        next();

    } catch (error) {
        console.error("Authentication Middleware Error:", error);

        return res.status(500).json({
            success: false,
            message: "Authentication error."
        });
    }
};


// Admin authorization with database verification
const isAdmin = async (req, res, next) => {
    try {
        if (!req.session.user) {
            return res.status(401).json({
                success: false,
                message: "Please login first."
            });
        }

        if (req.session.user.role !== "admin") {
            return res.status(403).json({
                success: false,
                message: "Access denied. Admin only."
            });
        }

        const user = await User.findById(req.session.user.id)
            .select("role isActive");

        if (!user || user.role !== "admin" || user.isActive === false) {
            return req.session.destroy((error) => {
                if (error) {
                    console.error("Session Destroy Error:", error);
                }

                return res.status(403).json({
                    success: false,
                    message: "Admin account is no longer active."
                });
            });
        }

        next();

    } catch (error) {
        console.error("Admin Middleware Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to verify admin access."
        });
    }
};


// Student role authorization
const isStudent = (req, res, next) => {
    if (!req.session.user) {
        return res.status(401).json({
            success: false,
            message: "Please login first."
        });
    }

    if (req.session.user.role !== "student") {
        return res.status(403).json({
            success: false,
            message: "Student access only."
        });
    }

    next();
};


module.exports = {
    isAuthenticated,
    isAdmin,
    isStudent
};
