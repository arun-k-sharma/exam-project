const mongoose = require("mongoose");
const ExcelJS = require("exceljs");

const Exam = require("../models/Exam");
const Attempt = require("../models/Attempt");

// EXPORT DETAILED EXAM RESULTS
const exportExamResults = async (req, res) => {
  try {
    const { examId } = req.params;
    const adminId = req.session.user.id;

    // 1. Validate exam ID
    if (!mongoose.isValidObjectId(examId)) {
      return res.status(400).send("Invalid exam ID.");
    }

    // 2. Find exam owned by this admin
    const exam = await Exam.findOne({
      _id: examId,
      createdBy: adminId,
    });

    if (!exam) {
      return res.status(404).send("Exam not found.");
    }

    // 3. Find submitted attempts for this exam
    const attempts = await Attempt.find({
      exam: exam._id,
      status: "submitted",
    })
      .populate("student", "name email rollNumber")
      .sort({ submittedAt: 1 });

    if (attempts.length === 0) {
      return res.status(404).send("No submitted results found for this exam.");
    }

    // 4. Create workbook
    const workbook = new ExcelJS.Workbook();

    workbook.creator = "GIIT Computer Education";
    workbook.created = new Date();

    // =====================================
    // SHEET 1: STUDENT RESULT
    // =====================================

    const summarySheet = workbook.addWorksheet("Student_Result");

    const questionColumns = exam.questions.map((question, index) => ({
      header: `Q${index + 1}`,
      key: `q${index + 1}`,
      width: 12,
    }));

    summarySheet.columns = [
      { header: "Roll No.", key: "rollNumber", width: 15 },
      { header: "Student Name", key: "studentName", width: 25 },
      { header: "Email", key: "email", width: 30 },
      ...questionColumns,
      { header: "Obtained Marks", key: "score", width: 18 },
      { header: "Total Marks", key: "totalMarks", width: 15 },
      { header: "Percentage", key: "percentage", width: 15 },
      { header: "Submitted At", key: "submittedAt", width: 22 },
    ];

    // Header formatting
    summarySheet.getRow(1).font = {
      bold: true,
      color: { argb: "FFFFFFFF" },
    };

    summarySheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF800020" },
    };

    // =====================================
    // SHEET 2: QUESTION DETAILS
    // =====================================

    const detailSheet = workbook.addWorksheet("Question_Details");

    detailSheet.columns = [
      { header: "Roll No.", key: "rollNumber", width: 15 },
      { header: "Student Name", key: "studentName", width: 25 },
      { header: "Question No.", key: "questionNo", width: 15 },
      { header: "Question", key: "questionText", width: 50 },
      { header: "Option A", key: "optionA", width: 25 },
      { header: "Option B", key: "optionB", width: 25 },
      { header: "Option C", key: "optionC", width: 25 },
      { header: "Option D", key: "optionD", width: 25 },
      { header: "Selected Answer", key: "selectedAnswer", width: 20 },
      { header: "Correct Answer", key: "correctAnswer", width: 20 },
      { header: "Result", key: "result", width: 15 },
      { header: "Marks Obtained", key: "awardedMarks", width: 17 },
      { header: "Maximum Marks", key: "maximumMarks", width: 17 },
    ];

    detailSheet.getRow(1).font = {
      bold: true,
      color: { argb: "FFFFFFFF" },
    };

    detailSheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF800020" },
    };

    // =====================================
    // PROCESS EACH STUDENT ATTEMPT
    // =====================================

    for (const attempt of attempts) {
      if (!attempt.student) {
        continue;
      }

      const student = attempt.student;

      const questionMarks = [];
      let calculatedScore = 0;

      // Match saved answers with exam questions
      for (let index = 0; index < exam.questions.length; index++) {
        const question = exam.questions[index];

        const answer = attempt.answers.find(
          (item) =>
            item.questionId &&
            item.questionId.toString() === question._id.toString(),
        );

        const selectedAnswer = answer?.selectedAnswer ?? null;

        const isCorrect =
          selectedAnswer !== null && selectedAnswer === question.correctAnswer;

        const awardedMarks = isCorrect ? question.marks : 0;

        calculatedScore += awardedMarks;

        questionMarks.push({
          value: `${awardedMarks}/${question.marks}`,
        });

        const answerLabel =
          selectedAnswer === null
            ? "Not Answered"
            : `Option ${String.fromCharCode(65 + selectedAnswer)}`;

        const correctLabel = `Option ${String.fromCharCode(65 + question.correctAnswer)}`;

        // Add detailed question row
        detailSheet.addRow({
          rollNumber: student.rollNumber || "N/A",
          studentName: student.name,
          questionNo: `Q${index + 1}`,
          questionText: question.questionText,
          optionA: question.options[0],
          optionB: question.options[1],
          optionC: question.options[2],
          optionD: question.options[3],
          selectedAnswer: answerLabel,
          correctAnswer: correctLabel,
          result:
            selectedAnswer === null
              ? "Unanswered"
              : isCorrect
                ? "Correct"
                : "Incorrect",
          awardedMarks,
          maximumMarks: question.marks,
        });
      }

      // Add student summary row
      const percentage =
        attempt.totalMarks > 0
          ? Number(((attempt.score / attempt.totalMarks) * 100).toFixed(2))
          : 0;

      summarySheet.addRow({
        rollNumber: student.rollNumber || "N/A",
        studentName: student.name,
        email: student.email,
        q1: questionMarks[0]?.value || "0/0",
        ...Object.fromEntries(
          questionMarks.map((item, index) => [`q${index + 1}`, item.value]),
        ),
        score: attempt.score,
        totalMarks: attempt.totalMarks,
        percentage: `${percentage}%`,
        submittedAt: attempt.submittedAt || null,
      });
    }

    // 5. Add filters and formatting
    summarySheet.autoFilter = {
      from: {
        row: 1,
        column: 1,
      },
      to: {
        row: 1,
        column: summarySheet.columnCount,
      },
    };

    detailSheet.autoFilter = {
      from: {
        row: 1,
        column: 1,
      },
      to: {
        row: 1,
        column: detailSheet.columnCount,
      },
    };

    summarySheet.views = [{ state: "frozen", ySplit: 1 }];

    detailSheet.views = [{ state: "frozen", ySplit: 1 }];

    // 6. Prepare Excel download
    const safeTitle = exam.title.replace(/[^a-z0-9_-]/gi, "_").substring(0, 80);

    const filename = `${safeTitle}_Results.xlsx`;

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );

    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);

    await workbook.xlsx.write(res);

    return res.end();
  } catch (error) {
    console.error("Excel Export Error:", error);

    if (!res.headersSent) {
      return res.status(500).send("Unable to export examination results.");
    }
  }
};

module.exports = {
  exportExamResults,
};
