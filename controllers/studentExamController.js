
const Exam = require("../models/Exam");

// GET AVAILABLE EXAMS
const getAvailableExams = async (req, res) => {
    try {
        const exams = await Exam.find({
            status: "published"
        })
        .select("title subject description duration totalMarks questions createdAt")
        .sort({ publishedAt: -1 });

        return res.render("student/availableExams", {
            title: "Available Exams",
            user: req.session.user,
            exams
        });

    } catch (error) {
        console.error("Available Exams Error:", error);
        return res.status(500).send("Unable to load available exams.");
    }
};


const getExamInstructions = async (req, res) => {
    try {
        const exam = await Exam.findOne({
            _id: req.params.id,
            status: "published"
        }).select("-questions.correctAnswer");

        if (!exam) {
            return res.status(404).send("Exam not found or unavailable.");
        }

        return res.render("student/examInstructions", {
            title: "Exam Instructions",
            user: req.session.user,
            exam
        });

    } catch (error) {
        console.error("Exam Instructions Error:", error);
        return res.status(500).send("Unable to load exam instructions.");
    }
};


const Attempt = require("../models/Attempt");

// START EXAM
const startExam = async (req, res) => {
    try {
        const exam = await Exam.findOne({
            _id: req.params.id,
            status: "published"
        });

        if (!exam) {
            return res.status(404).send("Exam not found or unavailable.");
        }

        // Check for an existing unfinished attempt
        let attempt = await Attempt.findOne({
            student: req.session.user.id,
            exam: exam._id,
            status: "in-progress"
        });

        // Resume existing attempt instead of creating duplicates
        if (!attempt) {
            attempt = await Attempt.create({
                student: req.session.user.id,
                exam: exam._id,
                totalMarks: exam.totalMarks,
                answers: exam.questions.map(question => ({
                    questionId: question._id,
                    selectedAnswer: null
                }))
            });
        }

        return res.redirect(`/student/attempts/${attempt._id}`);

    } catch (error) {
        console.error("Start Exam Error:", error);
        return res.status(500).send("Unable to start examination.");
    }
};


// GET EXAM ATTEMPT SCREEN
const getAttemptScreen = async (req, res) => {
    try {
        const attempt = await Attempt.findOne({
            _id: req.params.attemptId,
            student: req.session.user.id,
            status: "in-progress"
        }).populate({
            path: "exam",
            select: "title subject duration totalMarks questions.questionText questions.options"
        });

        if (!attempt) {
            return res.status(404).send("Active examination not found.");
        }

        return res.render("student/attemptExam", {
            title: "Attempt Examination",
            user: req.session.user,
            attempt
        });

    } catch (error) {
        console.error("Attempt Screen Error:", error);
        return res.status(500).send("Unable to load examination.");
    }
};



module.exports = {
    getAvailableExams,
    getExamInstructions,
    startExam,
    getAttemptScreen
};
