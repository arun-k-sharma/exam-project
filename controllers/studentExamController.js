const mongoose = require("mongoose");
const Exam = require("../models/Exam");
const Attempt = require("../models/Attempt");

// ==========================================
// 1. GET AVAILABLE EXAMS
// ==========================================

const getAvailableExams = async (req, res) => {
  try {
    const exams = await Exam.find({
      status: "published",
    })
      .select(
        "title subject description duration totalMarks questions._id publishedAt createdAt",
      )
      .sort({ publishedAt: -1 });

    return res.render("student/availableExams", {
      title: "Available Exams",
      user: req.session.user,
      exams,
    });
  } catch (error) {
    console.error("Available Exams Error:", error);
    return res.status(500).send("Unable to load available exams.");
  }
};

// ==========================================
// 2. GET EXAM INSTRUCTIONS
// ==========================================

const getExamInstructions = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).send("Invalid exam ID.");
    }

    const exam = await Exam.findOne({
      _id: req.params.id,
      status: "published",
    }).select("-questions.correctAnswer");

    if (!exam) {
      return res.status(404).send("Exam not found or unavailable.");
    }

    return res.render("student/examInstructions", {
      title: "Exam Instructions",
      user: req.session.user,
      exam,
    });
  } catch (error) {
    console.error("Exam Instructions Error:", error);
    return res.status(500).send("Unable to load exam instructions.");
  }
};

// ==========================================
// 3. START EXAM
// ==========================================

const startExam = async (req, res) => {
  try {
    const exam = await Exam.findOne({
      _id: req.params.id,
      status: "published",
    });

    if (!exam) {
      return res.status(404).send("Exam not found or unavailable.");
    }

    // Check for an existing unfinished attempt
    let attempt = await Attempt.findOne({
      student: req.session.user.id,
      exam: exam._id,
      status: "in-progress",
    });

    // Create a new attempt if one doesn't exist
    if (!attempt) {
      const startedAt = new Date();

      const expiresAt = new Date(
        startedAt.getTime() + exam.duration * 60 * 1000,
      );

      attempt = await Attempt.create({
        student: req.session.user.id,
        exam: exam._id,
        totalMarks: exam.totalMarks,
        startedAt,
        expiresAt,
        answers: exam.questions.map((question) => ({
          questionId: question._id,
          selectedAnswer: null,
        })),
      });
    }

    return res.redirect(`/student/attempts/${attempt._id}`);
  } catch (error) {
    console.error("Start Exam Error:", error);
    return res.status(500).send("Unable to start examination.");
  }
};

// ==========================================
// 4. GET EXAM ATTEMPT SCREEN
// ==========================================

const getAttemptScreen = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.attemptId)) {
      return res.status(404).send("Invalid attempt ID.");
    }

    const attempt = await Attempt.findOne({
      _id: req.params.attemptId,
      student: req.session.user.id,
      status: "in-progress",
    }).populate({
      path: "exam",
      select: [
        "title",
        "subject",
        "duration",
        "totalMarks",
        "questions._id",
        "questions.questionText",
        "questions.options",
      ].join(" "),
    });

    if (!attempt || !attempt.exam) {
      return res.status(404).send("Active examination not found.");
    }

    const questions = attempt.exam.questions;

    // Verify question IDs
    if (questions.some((question) => !question._id)) {
      return res.status(500).send("Question IDs are missing.");
    }

    // Preserve existing answers using question IDs
    const savedAnswers = new Map();

    attempt.answers.forEach((answer) => {
      if (answer.questionId) {
        savedAnswers.set(answer.questionId.toString(), answer.selectedAnswer);
      }
    });

    if (!attempt.expiresAt) {
      attempt.expiresAt = new Date(
        new Date(attempt.startedAt).getTime() +
          attempt.exam.duration * 60 * 1000,
      );

      await attempt.save();
    }

    // Rebuild answer records if old records are incomplete
    const correctedAnswers = questions.map((question) => ({
      questionId: question._id,
      selectedAnswer: savedAnswers.has(question._id.toString())
        ? savedAnswers.get(question._id.toString())
        : null,
    }));

    // Check whether answer records need repair
    const needsRepair =
      attempt.answers.length !== correctedAnswers.length ||
      attempt.answers.some(
        (answer, index) =>
          !answer.questionId ||
          answer.questionId.toString() !==
            correctedAnswers[index].questionId.toString(),
      );

    if (needsRepair) {
      attempt.answers = correctedAnswers;
      await attempt.save();

      console.log("Attempt answer records repaired.");
    }

    console.log(
      "Question IDs:",
      questions.map((question) => question._id.toString()),
    );

    return res.render("student/attemptExam", {
      title: "Attempt Examination",
      user: req.session.user,
      attempt,
      expiresAt: attempt.expiresAt,
    });
  } catch (error) {
    console.error("Attempt Screen Error:", error);
    return res.status(500).send("Unable to load examination.");
  }
};

// ==========================================
// 5. SAVE ANSWER
// ==========================================

const saveAnswer = async (req, res) => {
  try {
    const { questionId, selectedAnswer } = req.body;

    // Validate question ID
    if (!questionId || !mongoose.Types.ObjectId.isValid(questionId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid question ID.",
      });
    }

    // Validate selected option
    const answerIndex = Number(selectedAnswer);

    if (
      selectedAnswer === null ||
      selectedAnswer === undefined ||
      String(selectedAnswer).trim() === "" ||
      !Number.isInteger(answerIndex) ||
      answerIndex < 0 ||
      answerIndex > 3
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid answer.",
      });
    }

    // Find active student attempt
    const attempt = await Attempt.findOne({
      _id: req.params.attemptId,
      student: req.session.user.id,
      status: "in-progress",
    });

    if (!attempt) {
      return res.status(404).json({
        success: false,
        message: "Active examination not found.",
      });
    }

    // Reject answers after the deadline
    if (
      !attempt.expiresAt ||
      Date.now() >= new Date(attempt.expiresAt).getTime()
    ) {
      return res.status(410).json({
        success: false,
        message: "Time is over. Your examination must be submitted.",
      });
    }

    // Find the exam question
    const exam = await Exam.findById(attempt.exam).select(
      "questions._id questions.options",
    );

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: "Examination not found.",
      });
    }

    const question = exam.questions.find(
      (q) => q._id.toString() === questionId,
    );

    if (!question || answerIndex >= question.options.length) {
      return res.status(400).json({
        success: false,
        message: "Invalid question or option.",
      });
    }

    // Find corresponding answer record
    const answer = attempt.answers.find(
      (item) => item.questionId && item.questionId.toString() === questionId,
    );

    if (!answer) {
      return res.status(400).json({
        success: false,
        message: "Question does not belong to this attempt.",
      });
    }

    // Save answer
    answer.selectedAnswer = answerIndex;

    await attempt.save();

    return res.json({
      success: true,
      message: "Answer saved successfully.",
    });
  } catch (error) {
    console.error("Save Answer Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to save answer.",
    });
  }
};

const submitExam = async (req, res) => {
  try {
    const attempt = await Attempt.findOne({
      _id: req.params.attemptId,
      student: req.session.user.id,
      status: "in-progress",
    });

    if (!attempt) {
      return res.status(404).json({
        success: false,
        message: "Active examination not found.",
      });
    }

    const exam = await Exam.findById(attempt.exam);

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: "Examination not found.",
      });
    }

    // Calculate score on the server
    let score = 0;

    for (const question of exam.questions) {
      const answer = attempt.answers.find(
        (item) =>
          item.questionId &&
          item.questionId.toString() === question._id.toString(),
      );

      if (answer && answer.selectedAnswer === question.correctAnswer) {
        score += question.marks;
      }
    }

    // Mark attempt as submitted
    attempt.score = score;
    attempt.status = "submitted";
    attempt.submittedAt = new Date();

    await attempt.save();

    return res.json({
      success: true,
      message: "Examination submitted successfully.",
      score,
      totalMarks: exam.totalMarks,
    });
  } catch (error) {
    console.error("Submit Exam Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to submit examination.",
    });
  }
};

const getExamHistory = async (req, res) => {
  try {
    const attempts = await Attempt.find({
      student: req.session.user.id,
      status: "submitted",
    })
      .populate("exam", "title subject totalMarks duration")
      .sort({ submittedAt: -1 });

    res.render("student/examHistory", {
      title: "My Exam History",
      attempts,
    });
  } catch (error) {
    console.error("Exam history error:", error);
    res.status(500).send("Unable to load exam history.");
  }
};


const getExamResult = async (req, res) => {
  try {
    const attempt = await Attempt.findOne({
      _id: req.params.attemptId,
      student: req.session.user.id,
      status: "submitted"
    }).populate("exam");

    if (!attempt) {
      return res.status(404).send("Result not found.");
    }

    if (!attempt.exam) {
      return res.status(404).send("Original examination not found.");
    }

    const exam = attempt.exam;

    let correctAnswers = 0;
    let incorrectAnswers = 0;
    let unanswered = 0;

    for (const question of exam.questions) {
      const answer = attempt.answers.find(
        item =>
          item.questionId &&
          item.questionId.toString() === question._id.toString()
      );

      if (!answer || answer.selectedAnswer === null) {
        unanswered++;
      } else if (answer.selectedAnswer === question.correctAnswer) {
        correctAnswers++;
      } else {
        incorrectAnswers++;
      }
    }

    const percentage = attempt.totalMarks > 0
      ? ((attempt.score / attempt.totalMarks) * 100).toFixed(2)
      : "0.00";

    res.render("student/examResult", {
      title: "Examination Result",
      attempt,
      exam,
      correctAnswers,
      incorrectAnswers,
      unanswered,
      percentage
    });

  } catch (error) {
    console.error("Get Exam Result Error:", error);
    res.status(500).send("Unable to load examination result.");
  }
};


// ==========================================
// EXPORT CONTROLLERS
// ==========================================

module.exports = {
  getAvailableExams,
  getExamInstructions,
  startExam,
  getAttemptScreen,
  saveAnswer,
  submitExam,
  getExamHistory,
  getExamResult
};
