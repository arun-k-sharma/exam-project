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
        const examId = req.params.id;

        // Validate exam ID
        if (!mongoose.Types.ObjectId.isValid(examId)) {
            return res.status(404).send("Invalid exam ID.");
        }

        // Find published examination
        const exam = await Exam.findOne({
            _id: examId,
            status: "published"
        });

        if (!exam) {
            return res.status(404).send(
                "Exam not found or unavailable."
            );
        }

        const studentId = req.session.user.id;

        // Respond differently for AJAX and normal requests
        const continueToAttempt = (attempt) => {

            const redirectUrl =
                `/student/attempts/${attempt._id}`;

            if (
                req.get("X-Requested-With") === "XMLHttpRequest"
            ) {
                return res.json({
                    success: true,
                    redirectUrl
                });
            }

            return res.redirect(redirectUrl);
        };

        // Check for an existing unfinished attempt
        let attempt = await Attempt.findOne({
            student: studentId,
            exam: exam._id,
            status: "in-progress"
        });

        // Resume existing attempt
        if (attempt) {
            return continueToAttempt(attempt);
        }

        // Create a new attempt
        const startedAt = new Date();

        const expiresAt = new Date(
            startedAt.getTime() + exam.duration * 60 * 1000
        );

        try {

            attempt = await Attempt.create({
                student: studentId,
                exam: exam._id,
                totalMarks: exam.totalMarks,
                startedAt,
                expiresAt,
                answers: exam.questions.map(question => ({
                    questionId: question._id,
                    selectedAnswer: null
                }))
            });

        } catch (error) {

            // Handle simultaneous attempt creation
            if (error.code === 11000) {

                attempt = await Attempt.findOne({
                    student: studentId,
                    exam: exam._id,
                    status: "in-progress"
                });

                if (!attempt) {
                    throw error;
                }

            } else {
                throw error;
            }
        }

        return continueToAttempt(attempt);

    } catch (error) {

        console.error("Start Exam Error:", error);

        return res.status(500).send(
            "Unable to start examination."
        );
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
        const { attemptId } = req.params;
        const { questionId, selectedAnswer } = req.body;

        // 1. Validate attempt ID
        if (!mongoose.isValidObjectId(attemptId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid attempt ID."
            });
        }

        // 2. Validate question ID
        if (!mongoose.isValidObjectId(questionId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid question ID."
            });
        }

        // 3. Validate selected answer
        if (
            (typeof selectedAnswer !== "string" &&
                typeof selectedAnswer !== "number") ||
            String(selectedAnswer).trim() === ""
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid answer."
            });
        }

        const answerIndex = Number(selectedAnswer);

        if (
            !Number.isInteger(answerIndex) ||
            answerIndex < 0 ||
            answerIndex > 3
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid answer option."
            });
        }

        // 4. Find this student's active attempt
        const attempt = await Attempt.findOne({
            _id: attemptId,
            student: req.session.user.id,
            status: "in-progress"
        }).select("exam");

        if (!attempt) {
            return res.status(404).json({
                success: false,
                message: "Active examination not found."
            });
        }

        // 5. Verify question belongs to this examination
        const exam = await Exam.findById(attempt.exam)
            .select("questions._id questions.options");

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Examination not found."
            });
        }

        const question = exam.questions.find(
            item => item._id.toString() === questionId
        );

        if (!question || answerIndex >= question.options.length) {
            return res.status(400).json({
                success: false,
                message: "Invalid question or option."
            });
        }

        // 6. Atomically save only if:
        // - Attempt belongs to this student
        // - Attempt is still in progress
        // - Submission lock has not been acquired
        // - Deadline has not passed
        // - Question belongs to the attempt

        const updatedAttempt = await Attempt.findOneAndUpdate(
            {
                _id: attemptId,
                student: req.session.user.id,
                status: "in-progress",
                submissionLockAt: null,
                expiresAt: { $gt: new Date() },
                answers: {
                    $elemMatch: {
                        questionId: new mongoose.Types.ObjectId(questionId)
                    }
                }
            },
            {
                $set: {
                    "answers.$.selectedAnswer": answerIndex
                }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!updatedAttempt) {
            return res.status(410).json({
                success: false,
                message: "Attempt expired, submission started, or question is unavailable."
            });
        }

        return res.json({
            success: true,
            message: "Answer saved successfully."
        });

    } catch (error) {
        console.error("Save Answer Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to save answer."
        });
    }
};





const submitExam = async (req, res) => {
    try {
        const { attemptId } = req.params;

        if (!mongoose.isValidObjectId(attemptId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid attempt ID."
            });
        }

        const studentId = req.session.user.id;
        const now = new Date();

        // Locks older than 5 minutes can be recovered
        const staleLockTime = new Date(now.getTime() - 5 * 60 * 1000);

        // 1. Atomically acquire the submission lock
        const lockedAttempt = await Attempt.findOneAndUpdate(
            {
                _id: attemptId,
                student: studentId,
                status: "in-progress",
                $or: [
                    { submissionLockAt: null },
                    { submissionLockAt: { $lte: staleLockTime } }
                ]
            },
            {
                $set: {
                    submissionLockAt: now
                }
            },
            {
                returnDocument: "after"
            }
        );

        if (!lockedAttempt) {
            return res.status(409).json({
                success: false,
                message: "Examination is already submitted or submission is being processed."
            });
        }

        // 2. Find the original examination
        const exam = await Exam.findById(lockedAttempt.exam)
            .select("questions._id questions.correctAnswer questions.marks totalMarks");

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Original examination not found. Submission lock will expire automatically."
            });
        }

        // 3. Calculate score from the locked answer snapshot
        let score = 0;

        for (const question of exam.questions) {
            const answer = lockedAttempt.answers.find(
                item =>
                    item.questionId &&
                    item.questionId.toString() === question._id.toString()
            );

            if (
                answer &&
                answer.selectedAnswer === question.correctAnswer
            ) {
                score += question.marks;
            }
        }

        // 4. Finalize only if we still own this lock
        const submittedAttempt = await Attempt.findOneAndUpdate(
            {
                _id: attemptId,
                student: studentId,
                status: "in-progress",
                submissionLockAt: now
            },
            {
                $set: {
                    score,
                    status: "submitted",
                    submittedAt: new Date(),
                    totalMarks: exam.totalMarks,
                    submissionLockAt: null
                }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!submittedAttempt) {
            return res.status(409).json({
                success: false,
                message: "Submission could not be finalized. Please try again."
            });
        }

        // return res.json({
        //     success: true,
        //     message: "Examination submitted successfully.",
        //     score: submittedAttempt.score,
        //     totalMarks: submittedAttempt.totalMarks
        // });
        return res.json({
            success: true,
            message: "Examination submitted successfully. Your responses have been recorded."
        });

    } catch (error) {
        console.error("Submit Exam Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to submit examination. Please retry after a few minutes if necessary."
        });
    }
};



const getExamHistory = async (req, res) => {
    try {
        const attempts = await Attempt.find({
            student: req.session.user.id,
            status: "submitted"
        })
        .populate("exam", "title subject totalMarks duration resultsReleased")
        .sort({ submittedAt: -1 });

        return res.render("student/examHistory", {
            title: "My Exam History",
            attempts,
            user: req.session.user
        });

    } catch (error) {
        console.error("Exam history error:", error);
        return res.status(500).send(
            "Unable to load exam history."
        );
    }
};


const getExamResult = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.attemptId)) {
            return res.status(400).send("Invalid attempt ID.");
        }

        const attempt = await Attempt.findOne({
            _id: req.params.attemptId,
            student: req.session.user.id,
            status: "submitted"
        }).populate("exam");

        if (!attempt) {
            return res.status(404).send("Result not found.");
        }

        if (!attempt.exam) {
            return res.status(404).send(
                "Original examination not found."
            );
        }

        const exam = attempt.exam;
        if (exam.resultsReleased !== true) {
            return res.status(403).send(
                "Your examination result has not been released yet."
            );
        }

        // Prevent students from viewing unreleased results.
        if (exam.resultsReleased !== true) {
            return res.status(403).send(
                "Your examination result has not been released yet."
            );
        }

        let correctAnswers = 0;
        let incorrectAnswers = 0;
        let unanswered = 0;

        for (const question of exam.questions) {
            const answer = attempt.answers.find(
                item =>
                    item.questionId &&
                    item.questionId.toString() ===
                    question._id.toString()
            );

            if (!answer || answer.selectedAnswer === null) {
                unanswered++;
            } else if (
                answer.selectedAnswer === question.correctAnswer
            ) {
                correctAnswers++;
            } else {
                incorrectAnswers++;
            }
        }

        const percentage = attempt.totalMarks > 0
            ? (
                (attempt.score / attempt.totalMarks) * 100
            ).toFixed(2)
            : "0.00";

        return res.render("student/examResult", {
            title: "Examination Result",
            user: req.session.user,
            attempt,
            exam,
            correctAnswers,
            incorrectAnswers,
            unanswered,
            percentage
        });

    } catch (error) {
        console.error("Get Exam Result Error:", error);

        return res.status(500).send(
            "Unable to load examination result."
        );
    }
};



// ==========================================
// AUTOMATICALLY FINALIZE EXPIRED ATTEMPTS
// ==========================================


const finalizeExpiredAttempts = async () => {
    try {
        const now = new Date();

        // Locks older than 5 minutes are considered stale
        const staleLockTime = new Date(
            now.getTime() - 5 * 60 * 1000
        );

        // Only process expired attempts without a fresh lock
        const eligibleAttempts = {
            status: "in-progress",
            expiresAt: { $lte: now },
            $or: [
                { submissionLockAt: null },
                { submissionLockAt: { $exists: false } },
                { submissionLockAt: { $lte: staleLockTime } }
            ]
        };

        const expiredAttempts = await Attempt.find(
            eligibleAttempts
        ).populate({
            path: "exam",
            select: "questions._id questions.correctAnswer questions.marks totalMarks"
        });

        let finalizedCount = 0;

        for (const attempt of expiredAttempts) {

            let score = 0;

            if (attempt.exam) {
                for (const question of attempt.exam.questions) {

                    const answer = attempt.answers.find(
                        item =>
                            item.questionId &&
                            item.questionId.toString() ===
                            question._id.toString()
                    );

                    if (
                        answer &&
                        answer.selectedAnswer === question.correctAnswer
                    ) {
                        score += question.marks;
                    }
                }
            }

            // Atomically finalize only if the attempt
            // is still eligible and no fresh lock exists.
            const result = await Attempt.findOneAndUpdate(
                {
                    _id: attempt._id,
                    ...eligibleAttempts
                },
                {
                    $set: {
                        score,
                        status: "submitted",
                        submittedAt: now,
                        submissionLockAt: null,
                        ...(attempt.exam
                            ? { totalMarks: attempt.exam.totalMarks }
                            : {})
                    }
                },
                {
                    returnDocument: "after",
                    runValidators: true
                }
            );

            if (result) {
                finalizedCount++;
            }
        }

        if (finalizedCount > 0) {
            // console.log(
            //     `${finalizedCount} expired examination(s) finalized.`
            // );
        }

        return finalizedCount;

    } catch (error) {
        console.error("Automatic Exam Expiry Error:", error);
        throw error;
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
  getExamResult,
  finalizeExpiredAttempts
};
