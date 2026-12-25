
const mongoose = require("mongoose");

const Attempt = require("../models/Attempt");
const Exam = require("../models/Exam");

// Helper: Validate MongoDB ObjectId
const isValidId = (id) => mongoose.isValidObjectId(id);


// CREATE EXAM
const createExam = async (req, res) => {
    try {
        const {
            title,
            subject,
            description,
            duration,
            questions
        } = req.body;

        // 1. Validate basic fields
        if (
            typeof title !== "string" ||
            typeof subject !== "string" ||
            !title.trim() ||
            !subject.trim() ||
            !duration ||
            !questions
        ) {
            return res.status(400).render("admin/createExam", {
                title: "Create Exam",
                user: req.session.user,
                error: "Please fill all required fields.",
                formData: req.body
            });
        }

        // 2. Validate field lengths
        if (
            title.trim().length > 150 ||
            subject.trim().length > 100 ||
            (description !== undefined &&
                (typeof description !== "string" ||
                    description.length > 1000))
        ) {
            throw new Error("One or more fields exceed the allowed length.");
        }

        // 3. Validate duration
        const examDuration = Number(duration);

        if (!Number.isInteger(examDuration) || examDuration < 1) {
            throw new Error("Duration must be a valid positive integer.");
        }

        // 4. Parse questions
        let parsedQuestions = questions;

        if (typeof parsedQuestions === "string") {
            parsedQuestions = JSON.parse(parsedQuestions);
        }

        if (!Array.isArray(parsedQuestions)) {
            if (
                !parsedQuestions ||
                typeof parsedQuestions !== "object"
            ) {
                throw new Error("Invalid question data.");
            }

            parsedQuestions = Object.values(parsedQuestions);
        }

        // 5. Validate question count
        if (
            parsedQuestions.length < 1 ||
            parsedQuestions.length > 100
        ) {
            throw new Error("Exam must contain between 1 and 100 questions.");
        }

        // 6. Validate each question
        for (const question of parsedQuestions) {
            if (
                !question ||
                typeof question !== "object" ||
                typeof question.questionText !== "string" ||
                !question.questionText.trim() ||
                question.questionText.trim().length > 1000 ||
                !Array.isArray(question.options) ||
                question.options.length !== 4 ||
                question.options.some(
                    option =>
                        typeof option !== "string" ||
                        !option.trim()
                ) ||
                String(question.correctAnswer ?? "").trim() === "" ||
                !Number.isInteger(Number(question.correctAnswer)) ||
                Number(question.correctAnswer) < 0 ||
                Number(question.correctAnswer) > 3 ||
                String(question.marks ?? "").trim() === "" ||
                !Number.isInteger(Number(question.marks)) ||
                Number(question.marks) < 1
            ) {
                throw new Error("Please check your MCQ questions and answers.");
            }

            question.questionText = question.questionText.trim();
            question.options = question.options.map(option => option.trim());
            question.correctAnswer = Number(question.correctAnswer);
            question.marks = Number(question.marks);
        }

        // 7. Calculate total marks on the server
        const totalMarks = parsedQuestions.reduce(
            (total, question) => total + question.marks,
            0
        );

        // 8. Save exam as draft
        await Exam.create({
            title: title.trim(),
            subject: subject.trim(),
            description: description?.trim() || "",
            duration: examDuration,
            questions: parsedQuestions,
            totalMarks,
            createdBy: req.session.user.id,
            status: "draft"
        });

        return res.redirect("/admin/exams");

    } catch (error) {
        console.error("Create Exam Error:", error);

        const isValidationError =
            error instanceof SyntaxError ||
            error.name === "ValidationError" ||
            error.name === "CastError";

        return res.status(isValidationError ? 400 : 500).render(
            "admin/createExam",
            {
                title: "Create Exam",
                user: req.session.user,
                error: isValidationError
                    ? error.message || "Please check your exam details."
                    : "Unable to create exam. Please try again.",
                formData: req.body
            }
        );
    }
};


// GET ALL ADMIN EXAMS
const getAdminExams = async (req, res) => {
    try {
        const exams = await Exam.find({
            createdBy: req.session.user.id
        }).sort({ createdAt: -1 });

        return res.render("admin/manageExams", {
            title: "Manage Exams",
            user: req.session.user,
            exams
        });

    } catch (error) {
        console.error("Fetch Exams Error:", error);
        return res.status(500).send("Unable to load exams.");
    }
};


// PUBLISH EXAM
const publishExam = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).send("Invalid exam ID.");
        }

        const exam = await Exam.findOne({
            _id: req.params.id,
            createdBy: req.session.user.id
        });

        if (!exam) {
            return res.status(404).send("Exam not found.");
        }

        exam.status = "published";
        exam.publishedAt = new Date();

        await exam.save();

        return res.redirect("/admin/exams");

    } catch (error) {
        console.error("Publish Exam Error:", error);
        return res.status(500).send("Unable to publish exam.");
    }
};


// UNPUBLISH EXAM
const unpublishExam = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).send("Invalid exam ID.");
        }

        const exam = await Exam.findOne({
            _id: req.params.id,
            createdBy: req.session.user.id
        });

        if (!exam) {
            return res.status(404).send("Exam not found.");
        }

        exam.status = "draft";
        exam.publishedAt = null;

        await exam.save();

        return res.redirect("/admin/exams");

    } catch (error) {
        console.error("Unpublish Exam Error:", error);
        return res.status(500).send("Unable to unpublish exam.");
    }
};

// RELEASE RESULTS TO STUDENTS
const releaseExamResults = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).send("Invalid exam ID.");
        }

        const exam = await Exam.findOne({
            _id: req.params.id,
            createdBy: req.session.user.id
        });

        if (!exam) {
            return res.status(404).send("Exam not found.");
        }

        exam.resultsReleased = true;
        await exam.save();

        return res.redirect("/admin/exams");

    } catch (error) {
        console.error("Release Results Error:", error);
        return res.status(500).send("Unable to release results.");
    }
};


// HIDE RELEASED RESULTS FROM STUDENTS
const hideExamResults = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).send("Invalid exam ID.");
        }

        const exam = await Exam.findOne({
            _id: req.params.id,
            createdBy: req.session.user.id
        });

        if (!exam) {
            return res.status(404).send("Exam not found.");
        }

        exam.resultsReleased = false;
        await exam.save();

        return res.redirect("/admin/exams");

    } catch (error) {
        console.error("Hide Results Error:", error);
        return res.status(500).send("Unable to hide results.");
    }
};


// GET RESULTS FOR THIS ADMIN'S EXAMS
const getAdminResults = async (req, res) => {
    try {
        const adminId = req.session.user.id;

        // Find exams created by this admin
        const exams = await Exam.find({
            createdBy: adminId
        })
            .select("title subject")
            .sort({ createdAt: -1 });

        const examIds = exams.map(exam => exam._id);

        // Find submitted attempts only for these exams
        const attempts = await Attempt.find({
            status: "submitted",
            exam: { $in: examIds }
        })
            .populate("student", "name email rollNumber")
            .populate("exam", "title subject")
            .sort({ submittedAt: -1 });

        return res.render("admin/results", {
            title: "Examination Results",
            user: req.session.user,
            attempts,
            exams
        });

    } catch (error) {
        console.error("Admin Results Error:", error);
        return res.status(500).send("Unable to load examination results.");
    }
};


// REVIEW A STUDENT'S SUBMITTED ATTEMPT
const getAdminAttemptReview = async (req, res) => {
    try {
        if (!isValidId(req.params.attemptId)) {
            return res.status(400).send("Invalid attempt ID.");
        }

        // Only allow access to attempts belonging to this admin's exams
        const attempt = await Attempt.findOne({
            _id: req.params.attemptId,
            status: "submitted"
        })
            .populate("student", "name email rollNumber")
            .populate({
                path: "exam",
                match: {
                    createdBy: req.session.user.id
                }
            });

        if (!attempt || !attempt.exam) {
            return res.status(404).send("Examination attempt not found.");
        }

        // Prepare question-wise result
        const questions = attempt.exam.questions.map((question, index) => {

            const answer = attempt.answers.find(
                item =>
                    item.questionId &&
                    item.questionId.toString() === question._id.toString()
            );

            const selectedAnswer = answer
                ? answer.selectedAnswer
                : null;

            const isCorrect = selectedAnswer === question.correctAnswer;

            return {
                number: index + 1,
                questionText: question.questionText,
                options: question.options,
                selectedAnswer,
                correctAnswer: question.correctAnswer,
                marks: question.marks,
                awardedMarks: isCorrect ? question.marks : 0,
                status: selectedAnswer === null
                    ? "unanswered"
                    : isCorrect
                        ? "correct"
                        : "incorrect"
            };
        });

        return res.render("admin/attemptReview", {
            title: "Student Answer Review",
            user: req.session.user,
            attempt,
            exam: attempt.exam,
            questions
        });

    } catch (error) {
        console.error("Admin Attempt Review Error:", error);
        return res.status(500).send("Unable to load answer review.");
    }
};


// EXPORT CONTROLLERS
module.exports = {
    createExam,
    getAdminExams,
    publishExam,
    unpublishExam,
    getAdminResults,
    getAdminAttemptReview,
    releaseExamResults,
    hideExamResults
};
