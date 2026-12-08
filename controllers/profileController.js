
const bcrypt = require("bcryptjs");
const User = require("../models/User");

// ==========================================
// DISPLAY STUDENT PROFILE
// ==========================================

const getStudentProfile = async (req, res) => {
    try {
        const user = await User.findById(req.session.user.id)
            .select("-password");

        if (!user) {
            return res.status(404).send("Student profile not found.");
        }

        return res.render("student/profile", {
            title: "My Profile",
            user
        });

    } catch (error) {
        console.error("Get Profile Error:", error);
        return res.status(500).send("Unable to load student profile.");
    }
};


// ==========================================
// DISPLAY EDIT PROFILE PAGE
// ==========================================

const getEditProfile = async (req, res) => {
    try {
        const user = await User.findById(req.session.user.id)
            .select("-password");

        if (!user) {
            return res.status(404).send("Student not found.");
        }

        return res.render("student/editProfile", {
            title: "Edit Profile",
            user
        });

    } catch (error) {
        console.error("Edit Profile Error:", error);
        return res.status(500).send("Unable to open edit profile.");
    }
};


// ==========================================
// UPDATE STUDENT PROFILE
// ==========================================

const updateStudentProfile = async (req, res) => {
    try {
        let { name, rollNumber } = req.body;

        // Validate name
        if (!name || typeof name !== "string" || !name.trim()) {
            return res.status(400).send("Name is required.");
        }

        name = name.trim();

        if (name.length < 2) {
            return res.status(400).send(
                "Name must contain at least 2 characters."
            );
        }

        if (name.length > 60) {
            return res.status(400).send(
                "Name cannot exceed 60 characters."
            );
        }

        // Validate roll number
        if (rollNumber !== undefined && typeof rollNumber !== "string") {
            return res.status(400).send("Invalid roll number.");
        }

        rollNumber = rollNumber?.trim() || null;

        const user = await User.findById(req.session.user.id);

        if (!user) {
            return res.status(404).send("Student not found.");
        }

        user.name = name;
        user.rollNumber = rollNumber;

        await user.save();

        // Update session information
        req.session.user.name = user.name;

        return res.redirect("/student/profile");

    } catch (error) {
        console.error("Update Profile Error:", error);
        return res.status(500).send("Unable to update profile.");
    }
};


// ==========================================
// DISPLAY CHANGE PASSWORD PAGE
// ==========================================

const getChangePassword = (req, res) => {
    return res.render("student/changePassword", {
        title: "Change Password"
    });
};


// ==========================================
// UPDATE STUDENT PASSWORD
// ==========================================

const updatePassword = async (req, res) => {
    try {
        const {
            currentPassword,
            newPassword,
            confirmPassword
        } = req.body;

        // Validate required fields
        if (
            !currentPassword ||
            !newPassword ||
            !confirmPassword
        ) {
            return res.status(400).send(
                "All fields are required."
            );
        }

        // Validate password types
        if (
            typeof currentPassword !== "string" ||
            typeof newPassword !== "string" ||
            typeof confirmPassword !== "string"
        ) {
            return res.status(400).send(
                "Invalid password input."
            );
        }

        // Validate new password length
        if (newPassword.length < 8) {
            return res.status(400).send(
                "New password must contain at least 8 characters."
            );
        }

        // Validate confirmation
        if (newPassword !== confirmPassword) {
            return res.status(400).send(
                "New passwords do not match."
            );
        }

        // Prevent reusing current password
        if (currentPassword === newPassword) {
            return res.status(400).send(
                "New password must be different."
            );
        }

        // Explicitly retrieve password hash
        // Required when User schema uses select: false
        const user = await User.findById(req.session.user.id)
            .select("+password");

        if (!user) {
            return res.status(404).send("Student not found.");
        }

        // Verify current password
        const isMatch = await bcrypt.compare(
            currentPassword,
            user.password
        );

        if (!isMatch) {
            return res.status(400).send(
                "Current password is incorrect."
            );
        }

        // Hash new password
        user.password = await bcrypt.hash(newPassword, 12);

        await user.save();

        // Destroy current session after password change
        req.session.destroy((error) => {
            if (error) {
                console.error("Session Destroy Error:", error);

                return res.status(500).send(
                    "Password changed, but logout failed. Please log in again."
                );
            }

            res.clearCookie("exam.sid", {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "lax"
            });

            return res.redirect("/login");
        });

    } catch (error) {
        console.error("Change Password Error:", error);

        return res.status(500).send(
            "Unable to change password."
        );
    }
};


// ==========================================
// EXPORT CONTROLLERS
// ==========================================

module.exports = {
    getStudentProfile,
    getEditProfile,
    updateStudentProfile,
    getChangePassword,
    updatePassword
};
