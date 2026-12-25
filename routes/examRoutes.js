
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
    getAdminAttemptReview,
    releaseExamResults,
    hideExamResults
} = require("../controllers/examController");

const uploadQuestionPaper = require("../middleware/pdfUpload");


// Release results
router.post(
    "/:id/release-results",
    isAuthenticated,
    isAdmin,
    releaseExamResults
);

// Hide released results
router.post(
    "/:id/hide-results",
    isAuthenticated,
    isAdmin,
    hideExamResults
);

// Import the exportExamResults function from the excelExportController
const {
    exportExamResults
} = require("../controllers/excelExportController");


// Export detailed exam results to Excel
router.get(
    "/results/export/:examId",
    isAuthenticated,
    isAdmin,
    exportExamResults
);


// Route to preview PDF text before saving the exam
const {
    previewPdfText,
    saveImportedExam
} = require("../controllers/pdfImportController");



// Save reviewed PDF questions as exam draft
router.post(
    "/import/save",
    isAuthenticated,
    isAdmin,
    saveImportedExam
);

// Display PDF question importer
router.get(
    "/import",
    isAuthenticated,
    isAdmin,
    (req, res) => {
        res.render("admin/importQuestions", {
            title: "Import Questions from PDF",
            user: req.session.user
        });
    }
);

// Upload PDF and extract text
router.post(
    "/import/preview",
    isAuthenticated,
    isAdmin,
    uploadQuestionPaper,
    previewPdfText
);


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