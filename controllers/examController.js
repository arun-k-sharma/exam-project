const Attempt = require("../models/Attempt");
const User = require("../models/User");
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

// GET ALL RESULTS FOR ADMIN

const getAdminResults = async (req, res) => {
  try {
    const attempts = await Attempt.find({
      status: "submitted"
    })
      .populate("student", "name email rollNumber")
      .populate("exam", "title subject")
      .sort({ submittedAt: -1 });

    const exams = await Exam.find()
      .select("title subject")
      .sort({ createdAt: -1 });

    res.render("admin/results", {
      title: "Examination Results",
      attempts,
      exams
    });

  } catch (error) {
    console.error("Admin Results Error:", error);
    res.status(500).send("Unable to load examination results.");
  }
};



const getAdminAttemptReview = async (req, res) => {
  try {
    const attempt = await Attempt.findOne({
      _id: req.params.attemptId,
      status: "submitted"
    })
      .populate("student", "name email rollNumber")
      .populate("exam");

    if (!attempt) {
      return res.status(404).send("Examination attempt not found.");
    }

    if (!attempt.exam) {
      return res.status(404).send("Original examination not found.");
    }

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

    res.render("admin/attemptReview", {
      title: "Student Answer Review",
      attempt,
      exam: attempt.exam,
      questions
    });

  } catch (error) {
    console.error("Admin Attempt Review Error:", error);
    res.status(500).send("Unable to load answer review.");
  }
};






// EXPORT CONTROLLERS
module.exports = {
    createExam,
    getAdminExams,
    publishExam,
    unpublishExam,
    getAdminResults,
    getAdminAttemptReview
};
