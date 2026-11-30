
const Exam = require("../models/Exam");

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
        if (!title?.trim() || !subject?.trim() || !duration || !questions) {
            return res.status(400).render("admin/createExam", {
                title: "Create Exam",
                user: req.session.user,
                error: "Please fill all required fields.",
                formData: req.body
            });
        }

        // 2. Validate duration
        const examDuration = Number(duration);

        if (!Number.isInteger(examDuration) || examDuration < 1) {
            throw new Error("Duration must be a valid positive number.");
        }

        // 3. Parse questions
        let parsedQuestions = questions;

        if (typeof parsedQuestions === "string") {
            parsedQuestions = JSON.parse(parsedQuestions);
        }

        if (!Array.isArray(parsedQuestions)) {
            parsedQuestions = Object.values(parsedQuestions || {});
        }

        // 4. Validate question count
        if (
            parsedQuestions.length === 0 ||
            parsedQuestions.length > 100
        ) {
            throw new Error("Exam must contain between 1 and 100 questions.");
        }

        // 5. Validate each question
        for (const question of parsedQuestions) {
            if (
                !question.questionText?.trim() ||
                !Array.isArray(question.options) ||
                question.options.length !== 4 ||
                question.options.some(
                    option => typeof option !== "string" || !option.trim()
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

            question.correctAnswer = Number(question.correctAnswer);
            question.marks = Number(question.marks);
        }

        // 6. Calculate total marks
        const totalMarks = parsedQuestions.reduce(
            (total, question) => total + question.marks,
            0
        );

        // 7. Save exam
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

        return res.status(400).render("admin/createExam", {
            title: "Create Exam",
            user: req.session.user,
            error: error.message || "Unable to create exam.",
            formData: req.body
        });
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


// EXPORT CONTROLLERS
module.exports = {
    createExam,
    getAdminExams,
    publishExam,
    unpublishExam
};
