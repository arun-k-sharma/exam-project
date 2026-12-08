const {
    loginUser,
    registerUser,
    logoutUser
} = require("../controllers/authController");

const {
    getStudentProfile,
    getEditProfile,
    updateStudentProfile,
    getChangePassword,
    updatePassword
} = require("../controllers/profileController");

const {
    getAdminDashboard
} = require("../controllers/adminDashboardController");


const {
    getAvailableExams,
    getExamInstructions,
    startExam,
    getAttemptScreen,
    saveAnswer,
    submitExam,
    getExamHistory,
    getExamResult
} = require("../controllers/studentExamController");

const {
    getAllStudents,
    getStudentDetails,
    toggleStudentStatus
} = require("../controllers/studentController");

const express = require("express");

const router = express.Router();

const { isAuthenticated, isStudent } =
require("../middleware/authMiddleware");

const { isAdmin } =
    require("../middleware/authMiddleware");



// Route to get exam instructions for a specific exam
router.get(
    "/student/exams/:id",
    isAuthenticated,
    isStudent,
    getExamInstructions
);

// Route to get exam result for a specific attempt
router.get(
  "/student/results/:attemptId",
  isAuthenticated,
  isStudent,
  getExamResult
);

// Route to get exam history for a student
router.get(
  "/student/exam-history",
  isAuthenticated,
  isStudent,
  getExamHistory
);

// Start examination
router.post(
    "/student/exams/:id/start",
    isAuthenticated,
    isStudent,
    startExam
);

// Save answer for a specific question in an attempt
router.post(
    "/student/attempts/:attemptId/answer",
    isAuthenticated,
    isStudent,
    saveAnswer
);

router.post(
    "/student/attempts/:attemptId/submit",
    isAuthenticated,
    isStudent,
    submitExam
);

// Display examination screen
router.get(
    "/student/attempts/:attemptId",
    isAuthenticated,
    isStudent,
    getAttemptScreen
);

// Route to get available exams for students
router.get(
    "/student/exams",
    isAuthenticated,
    isStudent,
    getAvailableExams
);



// Login page
router.get("/login", (req, res) => {
    res.render("auth/login", { title: "Login" });
});

// Registration page
router.get("/register", (req, res) => {
    res.render("auth/register", { title: "Register" });
});

// Form submissions
router.post("/login", loginUser);
router.post("/register", registerUser);
router.post(
    "/logout", 
    isAuthenticated,
    logoutUser
);


// Student dashboard route
router.get(
    "/student/dashboard",
    isAuthenticated,
    isStudent,
    (req, res) => {
        res.render("student/dashboard", {
            title: "Student Dashboard",
            user: req.session.user
        });
    }
);


// Admin route to toggle student status (active/inactive)
router.post(
    "/admin/students/:id/toggle-status",
    isAuthenticated,
    isAdmin,
    toggleStudentStatus
);


// Admin routes for managing students
router.get(
    "/admin/students",
    isAuthenticated,
    isAdmin,
    getAllStudents
);

// Display individual student details and examination history
router.get(
    "/admin/students/:id",
    isAuthenticated,
    isAdmin,
    getStudentDetails
);

// Admin dashboard
router.get(
    "/admin/dashboard",
    isAuthenticated,
    isAdmin,
    getAdminDashboard
);


// Student profile
router.get(
  "/student/profile",
  isAuthenticated,
  isStudent,
  getStudentProfile
);

// Edit student profile
router.get(
  "/student/profile/edit",
  isAuthenticated,
  isStudent,
  getEditProfile
);


// Update student profile
router.post(
  "/student/profile/edit",
  isAuthenticated,
  isStudent,
  updateStudentProfile
);


// Change student password
router.get(
  "/student/profile/change-password",
  isAuthenticated,
  isStudent,
  getChangePassword
);

// Update student password
router.post(
  "/student/profile/change-password",
  isAuthenticated,
  isStudent,
  updatePassword
);


module.exports = router;