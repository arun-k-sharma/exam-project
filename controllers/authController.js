const User = require("../models/User");
const bcrypt = require("bcryptjs");

// ==========================================
// REGISTER USER
// ==========================================

const registerUser = async (req, res) => {
  try {
    let { name, email, password, rollNumber } = req.body;

    // Validate required fields
    if (!name || !email || !password) {
      return res.status(400).render("auth/register", {
        title: "Register",
        error: "Please fill all required fields.",
      });
    }

    // Normalize input
    name = name.trim();
    email = email.trim().toLowerCase();
    rollNumber = rollNumber?.trim() || null;

    // Validate name
    if (name.length < 2) {
      return res.status(400).render("auth/register", {
        title: "Register",
        error: "Name must contain at least 2 characters.",
      });
    }

    // Validate password
    if (password.length < 8) {
      return res.status(400).render("auth/register", {
        title: "Register",
        error: "Password must be at least 8 characters.",
      });
    }

    // Check existing email
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(409).render("auth/register", {
        title: "Register",
        error: "This email is already registered.",
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create student
    await User.create({
      name,
      email,
      password: hashedPassword,
      rollNumber,
      role: "student",
    });

    return res.redirect("/login");
  } catch (error) {
    console.error("Registration Error:", error);

    // Handle duplicate email race condition
    if (error.code === 11000) {
      return res.status(409).render("auth/register", {
        title: "Register",
        error: "This email is already registered.",
      });
    }

    return res.status(500).render("auth/register", {
      title: "Register",
      error: "Something went wrong. Please try again.",
    });
  }
};

// ==========================================
// LOGIN USER
// ==========================================

const loginUser = async (req, res) => {
  try {
    let { email, password } = req.body;

    // 1. Validate input
    if (!email || !password) {
      return res.status(400).render("auth/login", {
        title: "Login",
        error: "Email and password are required.",
      });
    }

    email = email.trim().toLowerCase();

    // 2. Find user
    const user = await User.findOne({ email }).select("+password");

    if (!user) {
      return res.status(401).render("auth/login", {
        title: "Login",
        error: "Invalid email or password.",
      });
    }

    // 3. Verify password
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).render("auth/login", {
        title: "Login",
        error: "Invalid email or password.",
      });
    }

    // 4. Check account status
    // Missing isActive means active (for older accounts).
    if (user.role === "student" && user.isActive === false) {
      return res.status(403).render("auth/login", {
        title: "Login",
        error:
          "Your account has been deactivated. Please contact the administrator.",
      });
    }

    // 5. Regenerate session for security
    req.session.regenerate((error) => {
      if (error) {
        console.error("Session Regeneration Error:", error);
        return res.status(500).send("Unable to create session.");
      }

      // 6. Store user information
      req.session.user = {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
      };

      // 7. Save session before redirect
      req.session.save((error) => {
        if (error) {
          console.error("Session Save Error:", error);
          return res.status(500).send("Unable to save session.");
        }

        // 8. Redirect based on role
        if (user.role === "admin") {
          return res.redirect("/admin/dashboard");
        }

        return res.redirect("/student/dashboard");
      });
    });
  } catch (error) {
    console.error("Login Error:", error);

    return res.status(500).render("auth/login", {
      title: "Login",
      error: "Something went wrong. Please try again.",
    });
  }
};

// ==========================================
// LOGOUT USER
// ==========================================

const logoutUser = (req, res) => {
  req.session.destroy((error) => {
    if (error) {
      console.error("Logout Error:", error);
      return res.status(500).send("Unable to logout.");
    }

    res.clearCookie("exam.sid", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    });

    return res.redirect("/login");
  });
};

module.exports = {
  registerUser,
  loginUser,
  logoutUser,
};
