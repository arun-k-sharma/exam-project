
const express = require("express");
const router = express.Router();

const {
    isAuthenticated,
    isAdmin
} = require("../middleware/authMiddleware");

const {
    createExam,
    getAdminExams,
    publishExam,
    unpublishExam,
    getAdminResults,
    getAdminAttemptReview
} = require("../controllers/examController");


// Route to get all results for admin
router.get(
  "/results",
  isAuthenticated,
  isAdmin,
  getAdminResults
);

// Route to get a specific attempt review for admin
router.get(
  "/results/:attemptId",
  isAuthenticated,
  isAdmin,
  getAdminAttemptReview
);


// Display all exams
router.get("/", isAuthenticated, isAdmin, getAdminExams);

// Display create exam page
router.get("/create", isAuthenticated, isAdmin, (req, res) => {
    res.render("admin/createExam", {
        title: "Create Exam",
        user: req.session.user
    });
});

// Save new exam
router.post("/create", isAuthenticated, isAdmin, createExam);

router.post("/:id/publish", isAuthenticated, isAdmin, publishExam);

router.post("/:id/unpublish", isAuthenticated, isAdmin, unpublishExam);

module.exports = router;